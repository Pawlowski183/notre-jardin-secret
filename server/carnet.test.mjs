import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { handleCarnet } from './carnet.mjs';

const migration = readFileSync(new URL('../drizzle/0000_carnet.sql', import.meta.url), 'utf8');
const owner = ['owner', 'owner@example.test'];
const partner = ['partner', 'partner@example.test'];
const visitor = ['visitor', 'visitor@example.test'];

function fixture() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON');
  sqlite.exec(migration);
  const files = new Map();
  const DB = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {
        bind(...args) {
          return {
            async first() { return statement.get(...args) ?? null; },
            async all() { return { results: statement.all(...args), meta: {} }; },
            async run() { return { results: [], meta: { changes: statement.run(...args).changes } }; },
            execute() {
              if (statement.columns().length) return { results: statement.all(...args), meta: {} };
              return { results: [], meta: { changes: statement.run(...args).changes } };
            },
          };
        },
      };
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map((statement) => statement.execute());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const BUCKET = {
    async put(key, blob) { files.set(key, blob); },
    async get(key) {
      const blob = files.get(key);
      return blob ? { size: blob.size, body: blob.stream() } : null;
    },
    async delete(keys) { keys.forEach((key) => files.delete(key)); },
  };

  function fetch(identity, path = '', body, additionalHeaders = {}) {
    const headers = new Headers(additionalHeaders);
    if (identity) {
      headers.set('oai-authenticated-user-id', identity[0]);
      headers.set('oai-authenticated-user-email', identity[1]);
    }
    if (body && !(body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(body);
    }
    return handleCarnet(new Request(`https://carnet.example.test/api/carnet${path}`, {
      headers, method: body === undefined ? 'GET' : 'POST', body,
    }), { DB, BUCKET });
  }

  async function acceptPartner() {
    assert.equal((await fetch(owner, '/start', {})).status, 200);
    const invitation = await fetch(owner, '/invite', { email: '  PARTNER@example.test  ' });
    assert.equal(invitation.status, 200);
    const { token } = await invitation.json();
    assert.equal((await fetch(partner, '/join', { token })).status, 200);
  }

  return { sqlite, files, fetch, acceptPartner };
}

function formMemory(id = crypto.randomUUID(), file) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ id, title: 'Annecy', kind: 'escapades', countryCode: 'fr' })) {
    form.set(key, value);
  }
  if (file) form.append('photos', file);
  return { id, form };
}

test('carnets indépendants et invitation liée au compte, atomique et à usage unique', async () => {
  const { fetch, sqlite } = fixture();
  const anonymous = await fetch(null);
  assert.equal(anonymous.status, 401);
  assert.equal(anonymous.headers.get('Cache-Control'), 'private, no-store');
  assert.deepEqual(await (await fetch(owner)).json(), { member: null, memories: [], wishes: [] });
  assert.equal((await fetch(owner, '/start', {}, { Origin: 'https://other.example.test' })).status, 403);
  const starts = await Promise.all([fetch(owner, '/start', {}), fetch(owner, '/start', {})]);
  assert.deepEqual(starts.map((response) => response.status), [200, 200]);
  assert.equal(sqlite.prepare('SELECT count(*) AS total FROM carnet_workspaces').get().total, 1);

  const first = await (await fetch(owner, '/invite', { email: partner[1] })).json();
  const invitation = await (await fetch(owner, '/invite', { email: partner[1] })).json();
  assert.equal((await fetch(partner, '/join', first)).status, 403);
  assert.equal((await fetch(visitor, '/join', invitation)).status, 403);
  assert.equal((await fetch(visitor, '/start', {})).status, 200);
  assert.equal((await fetch(visitor, '/join', invitation)).status, 409);
  const attempts = await Promise.all([fetch(partner, '/join', invitation), fetch(partner, '/join', invitation)]);
  assert.deepEqual(attempts.map((response) => response.status).sort(), [200, 409]);
  assert.equal((await fetch(owner, '/invite', { email: visitor[1] })).status, 409);
  assert.equal((await fetch(owner, '/invite', { email: 'x'.repeat(100 * 1024) })).status, 413);
  assert.equal((await fetch(partner, '/invite', { email: visitor[1] })).status, 403);
  assert.deepEqual((await (await fetch(owner)).json()).member, { role: 'owner', partnerJoined: true });
  assert.deepEqual((await (await fetch(partner)).json()).member, { role: 'partner', partnerJoined: true });
  assert.deepEqual((await (await fetch(visitor)).json()).member, { role: 'owner', partnerJoined: false });
});

test('photos privées, modification et effacement réservés à l’auteur, révélation à deux', async () => {
  const { fetch, acceptPartner, files } = fixture();
  await acceptPartner();
  await fetch(visitor, '/start', {});

  const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'fake.jpg', { type: 'image/jpeg' });
  assert.equal((await fetch(owner, '/memories', formMemory(undefined, svg).form)).status, 415);
  assert.equal(files.size, 0);

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0uUAAAAASUVORK5CYII=', 'base64');
  const { id, form } = formMemory(undefined, new File([png], 'lac.png', { type: 'image/png' }));
  assert.equal((await fetch(owner, '/memories', form)).status, 200);
  assert.equal((await fetch(owner, '/memories', form)).status, 200);
  assert.equal(files.size, 1);

  const initial = (await (await fetch(partner)).json()).memories[0];
  assert.equal(initial.countryCode, 'FR');
  assert.equal(initial.mine, false);
  assert.equal((await (await fetch(visitor)).json()).memories.length, 0);
  const photo = initial.photos[0].url.replace('/api/carnet', '');
  assert.equal((await fetch(visitor, photo)).status, 404);
  assert.equal((await fetch(null, photo)).status, 401);
  const response = await fetch(partner, photo);
  assert.equal(response.headers.get('Content-Type'), 'image/png');
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);

  const edit = { title: 'Week-end au lac', body: 'Le coucher de soleil.', countryCode: '250' };
  assert.equal((await fetch(partner, `/memories/${id}/edit`, edit)).status, 404);
  assert.equal((await fetch(owner, `/memories/${id}/edit`, edit)).status, 200);
  const changed = (await (await fetch(owner)).json()).memories[0];
  assert.equal(changed.title, edit.title);
  assert.equal(changed.kind, 'escapades');
  assert.equal(changed.countryCode, '250');
  assert.equal(changed.photos[0].id, initial.photos[0].id);
  for (const countryCode of ['Kosovo', 'N. Cyprus', 'Somaliland']) {
    assert.equal((await fetch(owner, `/memories/${id}/edit`, { ...edit, countryCode })).status, 200);
    assert.equal((await (await fetch(owner)).json()).memories[0].countryCode, countryCode);
  }
  assert.equal((await fetch(owner, `/memories/${id}/edit`, { ...edit, countryCode: 'Another' })).status, 400);

  assert.equal((await fetch(owner, '/voices', { memoryId: id, body: 'La marche du matin', revealTogether: true })).status, 200);
  assert.equal((await (await fetch(owner)).json()).memories[0].partnerVoicePending, true);
  assert.deepEqual((await (await fetch(partner)).json()).memories[0].voices, []);
  assert.equal((await fetch(partner, '/voices', { memoryId: id, body: 'Le chocolat', revealTogether: false })).status, 403);
  assert.equal((await fetch(partner, '/voices', { memoryId: id, body: 'Le chocolat' })).status, 200);
  const revealed = (await (await fetch(partner)).json()).memories[0];
  assert.equal(revealed.voices.length, 2);
  assert.equal(revealed.voices.find((voice) => !voice.mine).body, 'La marche du matin');
  assert.equal(revealed.partnerVoicePending, false);

  assert.equal((await fetch(partner, `/memories/${id}/delete`, {})).status, 404);
  assert.equal((await fetch(owner, `/memories/${id}/delete`, {})).status, 200);
  assert.equal((await fetch(partner, photo)).status, 404);
  assert.equal(files.size, 0);
  assert.equal((await (await fetch(partner)).json()).memories.length, 0);
});

test('envies personnelles isolées et propositions révélées seulement si réciproques', async () => {
  const { fetch, acceptPartner } = fixture();
  await acceptPartner();
  function wish(visibility, title, option) {
    return { id: crypto.randomUUID(), visibility, title, option };
  }
  const personal = wish('private', 'Mon secret');
  const shared = wish('shared', 'Faire un pique-nique');
  const proposal = wish('match', 'Le serveur ignore cette valeur', 'nuit-cabane');
  for (const choice of [personal, shared, proposal]) assert.equal((await fetch(owner, '/wishes', choice)).status, 200);
  assert.deepEqual((await (await fetch(partner)).json()).wishes.map((item) => item.title), [shared.title]);
  assert.equal((await fetch(partner, `/wishes/${personal.id}/toggle`, {})).status, 404);
  assert.equal((await fetch(partner, `/wishes/${shared.id}/delete`, {})).status, 404);

  assert.equal((await fetch(partner, '/wishes', wish('match', 'Autre', 'invented-option'))).status, 400);
  assert.equal((await fetch(partner, '/wishes', wish('match', '', 'nuit-cabane'))).status, 200);
  const mutual = (await (await fetch(partner)).json()).wishes.filter((item) => item.visibility === 'match');
  assert.equal(mutual.length, 2);
  assert(mutual.every((item) => item.matched && item.title === 'Dormir une nuit dans une cabane'));
  assert.equal((await fetch(owner, `/wishes/${proposal.id}/delete`, {})).status, 200);
  const remaining = (await (await fetch(partner)).json()).wishes.filter((item) => item.visibility === 'match');
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].matched, false);
  assert.equal((await fetch(owner, `/wishes/${shared.id}/toggle`, {})).status, 200);
  assert((await (await fetch(partner)).json()).wishes.some((item) => item.id === shared.id && item.done));
  assert.equal((await fetch(owner, `/wishes/${shared.id}/toggle`, { done: false })).status, 200);
  assert.equal((await fetch(owner, `/wishes/${shared.id}/toggle`, { done: false })).status, 200);
  assert((await (await fetch(partner)).json()).wishes.some((item) => item.id === shared.id && !item.done));
});
