const api = '/api/carnet';
const noCache = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const photoLimit = 8 * 1024 * 1024;
const uploadLimit = 24 * 1024 * 1024;
const kinds = ['journal', 'albums', 'escapades'];
const countriesWithoutIsoCode = new Set(['Kosovo', 'N. Cyprus', 'Somaliland']);
const matchOptions = new Map([
  ['week-end-train', 'Partir un week-end en train'],
  ['soir-sans-ecran', 'Passer une soirée sans écran'],
  ['balade-au-lever', 'Voir le soleil se lever en balade'],
  ['atelier-cuisine', 'Prendre un cours de cuisine à deux'],
  ['nuit-cabane', 'Dormir une nuit dans une cabane'],
  ['album-imprime', 'Imprimer un album de nos voyages'],
]);

class CarnetError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(data, status = 200) {
  return Response.json(data, { status, headers: noCache });
}

function notFound() {
  return new CarnetError(404, 'Cet élément est introuvable.');
}

function identifier(value) {
  if (typeof value !== 'string' || !uuid.test(value)) {
    throw new CarnetError(400, 'Identifiant invalide.');
  }
  return value.toLowerCase();
}

function field(value, maxLength, label) {
  if (value == null) return '';
  if (typeof value !== 'string' || value.includes('\0') || value.length > maxLength) {
    throw new CarnetError(400, `Le champ « ${label} » est invalide ou trop long.`);
  }
  return value.trim();
}

function normalizedEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

async function decodeBody(request, maximum, decode, errorMessage) {
  const tooLarge = () => new CarnetError(413, 'Les données envoyées dépassent la taille autorisée.');
  const length = request.headers.get('Content-Length');
  if (length !== null && Number(length) > maximum) throw tooLarge();
  const reader = request.body?.getReader();
  let bytes = 0;
  let exceeded = false;
  const body = reader ? new ReadableStream({
    async pull(controller) {
      const { value, done } = await reader.read();
      if (done) {
        controller.close();
        return;
      }
      bytes += value.byteLength;
      if (bytes > maximum) {
        exceeded = true;
        controller.error(tooLarge());
        await reader.cancel().catch(() => {});
        return;
      }
      controller.enqueue(value);
    },
    cancel(reason) { return reader.cancel(reason); },
  }) : null;
  try {
    return await decode(new Response(body, { headers: { 'Content-Type': request.headers.get('Content-Type') } }));
  } catch {
    if (exceeded) throw tooLarge();
    throw new CarnetError(400, errorMessage);
  }
}

async function readJson(request) {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new CarnetError(415, 'Format de données invalide.');
  }
  const errorMessage = 'Les données envoyées sont invalides.';
  const data = await decodeBody(request, 96 * 1024, (response) => response.json(), errorMessage);
  if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  throw new CarnetError(400, errorMessage);
}

async function readForm(request) {
  const type = request.headers.get('Content-Type');
  if (!type?.toLowerCase().startsWith('multipart/form-data;')) {
    throw new CarnetError(415, 'Format de formulaire invalide.');
  }
  return decodeBody(request, uploadLimit + 128 * 1024, (response) => response.formData(), 'Le formulaire est invalide.');
}

async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function memberFor(db, userId) {
  return db.prepare(`SELECT workspace_id, role FROM carnet_members WHERE user_id = ?`).bind(userId).first();
}

async function start(db, identity) {
  const workspaceId = crypto.randomUUID();
  await db.batch([
    db.prepare(`INSERT INTO carnet_workspaces (id, created_at)
      SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM carnet_members WHERE user_id = ?)`)
      .bind(workspaceId, Date.now(), identity.id),
    db.prepare(`INSERT INTO carnet_members (user_id, workspace_id, role)
      SELECT ?, id, 'owner' FROM carnet_workspaces WHERE id = ?`)
      .bind(identity.id, workspaceId),
  ]);
  return json({ ok: true });
}

async function invite(db, identity, member, request) {
  if (member.role !== 'owner') throw new CarnetError(403, 'Seule la personne qui a créé le carnet peut inviter.');
  const email = normalizedEmail((await readJson(request)).email);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new CarnetError(400, 'Saisissez une adresse e-mail valide.');
  }
  if (identity.email && email === identity.email) {
    throw new CarnetError(400, 'Saisissez l’adresse e-mail de votre partenaire.');
  }
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const result = await db.prepare(`INSERT INTO carnet_invites (token_hash, workspace_id, email, expires_at)
    SELECT ?, ?, ?, ? WHERE NOT EXISTS (
      SELECT 1 FROM carnet_members WHERE workspace_id = ? AND role = 'partner'
    ) ON CONFLICT (workspace_id) DO UPDATE SET
      token_hash = excluded.token_hash, email = excluded.email, expires_at = excluded.expires_at`)
    .bind(await sha256(token), member.workspace_id, email, Date.now() + 7 * 86400000, member.workspace_id).run();
  if (!result.meta.changes) throw new CarnetError(409, 'Votre partenaire a déjà rejoint ce carnet.');
  return json({ token });
}

async function join(db, identity, request, member) {
  if (member) throw new CarnetError(409, 'Votre compte possède déjà un carnet. Il est conservé tel quel.');
  if (!identity.email) throw new CarnetError(403, 'Connectez-vous avec le compte ChatGPT correspondant à l’adresse invitée.');

  const { token } = await readJson(request);
  const invalidInvite = () => new CarnetError(403, 'Cette invitation est invalide, expirée ou destinée à une autre adresse.');
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw invalidInvite();
  const tokenHash = await sha256(token);

  const [insert] = await db.batch([
    db.prepare(`INSERT INTO carnet_members (user_id, workspace_id, role)
      SELECT ?, workspace_id, 'partner' FROM carnet_invites
      WHERE token_hash = ? AND email = ? AND expires_at > ?
      ON CONFLICT DO NOTHING`).bind(identity.id, tokenHash, identity.email, Date.now()),
    db.prepare(`DELETE FROM carnet_invites WHERE token_hash = ? AND email = ? AND EXISTS (
      SELECT 1 FROM carnet_members WHERE user_id = ? AND workspace_id = carnet_invites.workspace_id AND role = 'partner'
    )`).bind(tokenHash, identity.email, identity.id),
  ]);

  if (!insert.meta.changes) {
    if (await memberFor(db, identity.id)) throw new CarnetError(409, 'Votre compte possède déjà un carnet.');
    throw invalidInvite();
  }
  return json({ ok: true });
}

function groupByMemory(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.memory_id)) groups.set(row.memory_id, []);
    groups.get(row.memory_id).push(row);
  }
  return groups;
}

async function loadCarnet(db, userId, member) {
  if (!member) return json({ member: null, memories: [], wishes: [] });
  const workspaceId = member.workspace_id;
  const [partner, memories, photos, voices, wishes] = await db.batch([
    db.prepare(`SELECT 1 FROM carnet_members WHERE workspace_id = ? AND role = 'partner'`).bind(workspaceId),
    db.prepare(`SELECT * FROM carnet_memories WHERE workspace_id = ? ORDER BY created_at DESC, id`).bind(workspaceId),
    db.prepare(`SELECT id, memory_id FROM carnet_photos WHERE workspace_id = ? ORDER BY position`).bind(workspaceId),
    db.prepare(`SELECT v.memory_id, v.author_id, v.body FROM carnet_voices v JOIN carnet_memories m
      ON m.workspace_id = v.workspace_id AND m.id = v.memory_id
      WHERE v.workspace_id = ? AND (v.author_id = ? OR m.reveal_together = 0 OR EXISTS (
        SELECT 1 FROM carnet_voices mine WHERE mine.workspace_id = v.workspace_id
          AND mine.memory_id = v.memory_id AND mine.author_id = ?
      ))`).bind(workspaceId, userId, userId),
    db.prepare(`WITH available AS (
      SELECT w.*, (w.visibility = 'match' AND EXISTS (
        SELECT 1 FROM carnet_wishes other WHERE other.workspace_id = w.workspace_id
          AND other.author_id <> w.author_id AND other.visibility = 'match' AND other.match_option = w.match_option
      )) AS matched FROM carnet_wishes w WHERE w.workspace_id = ?
    ) SELECT id, author_id, title, visibility, match_option, done, matched
      FROM available WHERE author_id = ? OR visibility = 'shared' OR matched
      ORDER BY created_at DESC, id`).bind(workspaceId, userId),
  ]);

  const photosByMemory = groupByMemory(photos.results);
  const voicesByMemory = groupByMemory(voices.results);
  return json({
    member: { role: member.role, partnerJoined: partner.results.length > 0 },
    memories: memories.results.map((memory) => {
      const pairedVoices = (voicesByMemory.get(memory.id) ?? []).map((voice) => ({
        mine: voice.author_id === userId, body: voice.body,
      }));
      return {
        id: memory.id, kind: memory.kind, title: memory.title, body: memory.body,
        location: memory.location, countryCode: memory.country_code, date: memory.display_date,
        photos: (photosByMemory.get(memory.id) ?? []).map((photo) => ({
          id: photo.id, url: `${api}/photos/${photo.id}`, alt: memory.title,
        })),
        voices: pairedVoices, revealTogether: Boolean(memory.reveal_together),
        partnerVoicePending: Boolean(memory.reveal_together && pairedVoices.length === 1 && pairedVoices[0].mine),
        mine: memory.author_id === userId,
      };
    }),
    wishes: wishes.results.map((wish) => ({
      id: wish.id, title: wish.title, mine: wish.author_id === userId,
      visibility: wish.visibility, done: Boolean(wish.done),
      ...(wish.match_option && { option: wish.match_option, matched: Boolean(wish.matched) }),
    })),
  });
}

function readMemoryFields(get) {
  const title = field(get('title'), 140, 'titre') || 'Nouveau souvenir';
  const body = field(get('body'), 12000, 'texte');
  const location = field(get('location'), 160, 'lieu');
  const date = field(get('date'), 100, 'date');
  const country = field(get('countryCode'), 12, 'pays');
  const countryCode = countriesWithoutIsoCode.has(country) ? country : country.toUpperCase();
  if (countryCode && !countriesWithoutIsoCode.has(countryCode) && !/^(?:[A-Z]{2,3}|[0-9]{3})$/.test(countryCode)) {
    throw new CarnetError(400, 'Code pays invalide.');
  }
  return [title, body, location, countryCode, date];
}

async function imageType(file) {
  const bytes = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const signature = (a, b) => String.fromCharCode(...bytes.slice(a, b));
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value)) return 'image/png';
  if (['GIF87a', 'GIF89a'].includes(signature(0, 6))) return 'image/gif';
  if (signature(0, 4) === 'RIFF' && signature(8, 12) === 'WEBP') return 'image/webp';
  if (signature(4, 8) === 'ftyp') {
    const end = Math.min(bytes.length, new DataView(bytes.buffer).getUint32(0));
    const brands = [signature(8, 12)];
    for (let offset = 16; offset + 4 <= end; offset += 4) brands.push(signature(offset, offset + 4));
    if (brands.some((brand) => ['avif', 'avis'].includes(brand))) return 'image/avif';
    if (brands.some((brand) => ['heic', 'heix', 'hevc', 'hevx', 'heis', 'hevs'].includes(brand))) return 'image/heic';
    if (brands.some((brand) => ['mif1', 'msf1'].includes(brand))) return 'image/heif';
  }
  throw new CarnetError(415, 'Ajoutez une image JPEG, PNG, GIF, WebP, AVIF ou HEIC.');
}

async function removeObjects(bucket, keys) {
  if (keys.length && bucket) {
    try { await bucket.delete(keys); }
    catch { console.warn('Private photo cleanup failed.'); }
  }
}

async function addMemory(db, bucket, userId, workspaceId, request) {
  const form = await readForm(request);
  const id = identifier(form.get('id'));
  const kind = form.get('kind');
  if (!kinds.includes(kind)) throw new CarnetError(400, 'Type de souvenir invalide.');

  const findMemory = () => db.prepare(`SELECT author_id FROM carnet_memories WHERE workspace_id = ? AND id = ?`)
    .bind(workspaceId, id).first();
  const existing = await findMemory();
  if (existing?.author_id === userId) return json({ ok: true });
  if (existing) throw new CarnetError(409, 'Ce souvenir existe déjà.');

  const files = form.getAll('photos');
  if (files.length > 6) throw new CarnetError(413, 'Ajoutez jusqu’à six photos par souvenir.');
  if (files.some((file) => typeof file === 'string' || file.size === 0)) {
    throw new CarnetError(400, 'L’une des photos est vide ou invalide.');
  }
  if (files.some((file) => file.size > photoLimit) || files.reduce((total, file) => total + file.size, 0) > uploadLimit) {
    throw new CarnetError(413, 'Les photos peuvent peser jusqu’à 8 Mo chacune et 24 Mo au total.');
  }
  if (files.length && !bucket) throw new CarnetError(503, 'Le stockage des photos est momentanément indisponible.');

  const memoryFields = readMemoryFields((name) => form.get(name));
  const photos = await Promise.all(files.map(async (file, position) => {
    const photoId = crypto.randomUUID();
    return { file, position, id: photoId, key: `carnet/${workspaceId}/${id}/${photoId}`, type: await imageType(file) };
  }));
  const memory = db.prepare(`INSERT INTO carnet_memories
    (workspace_id, id, author_id, kind, title, body, location, country_code, display_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(workspaceId, id, userId, kind, ...memoryFields, Date.now());
  const photoInserts = photos.map((photo) => db.prepare(`INSERT INTO carnet_photos
    (id, workspace_id, memory_id, object_key, content_type, position) VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(photo.id, workspaceId, id, photo.key, photo.type, photo.position));

  try {
    for (const photo of photos) {
      await bucket.put(photo.key, photo.file, { httpMetadata: { contentType: photo.type } });
    }
  } catch {
    await removeObjects(bucket, photos.map((photo) => photo.key));
    throw new CarnetError(503, 'Les photos n’ont pas pu être enregistrées. Réessayez.');
  }

  try {
    await db.batch([memory, ...photoInserts]);
  } catch (error) {
    // A replay can win the insert, or a committed response can be lost. Keep referenced objects.
    const found = await findMemory();
    if (photos.length) {
      const saved = await db.prepare(`SELECT id FROM carnet_photos WHERE workspace_id = ? AND memory_id = ?`)
        .bind(workspaceId, id).all();
      const savedIds = new Set(saved.results.map((photo) => photo.id));
      await removeObjects(bucket, photos.filter((photo) => !savedIds.has(photo.id)).map((photo) => photo.key));
    }
    if (found?.author_id === userId) return json({ ok: true });
    if (found) throw new CarnetError(409, 'Ce souvenir existe déjà.');
    throw error;
  }
  return json({ ok: true });
}

async function editMemory(db, userId, workspaceId, id, request) {
  const data = await readJson(request);
  const fields = readMemoryFields((name) => data[name]);
  const result = await db.prepare(`UPDATE carnet_memories SET title = ?, body = ?, location = ?, country_code = ?, display_date = ?
    WHERE workspace_id = ? AND id = ? AND author_id = ?`).bind(...fields, workspaceId, id, userId).run();
  if (!result.meta.changes) throw notFound();
  return json({ ok: true });
}

async function deleteMemory(db, bucket, userId, workspaceId, id) {
  const [photos, result] = await db.batch([
    db.prepare(`SELECT object_key FROM carnet_photos WHERE workspace_id = ? AND memory_id = ? AND EXISTS (
      SELECT 1 FROM carnet_memories WHERE workspace_id = ? AND id = ? AND author_id = ?
    )`).bind(workspaceId, id, workspaceId, id, userId),
    db.prepare(`DELETE FROM carnet_memories WHERE workspace_id = ? AND id = ? AND author_id = ?`)
      .bind(workspaceId, id, userId),
  ]);
  if (!result.meta.changes) throw notFound();
  await removeObjects(bucket, photos.results.map((photo) => photo.object_key));
  return json({ ok: true });
}

async function getPhoto(db, bucket, workspaceId, id) {
  const reference = await db.prepare(`SELECT p.object_key, p.content_type FROM carnet_photos p
    JOIN carnet_memories m ON m.workspace_id = p.workspace_id AND m.id = p.memory_id
    WHERE p.workspace_id = ? AND p.id = ?`).bind(workspaceId, id).first();
  if (!reference) throw notFound();
  if (!bucket) throw new CarnetError(503, 'Le stockage des photos est momentanément indisponible.');
  const object = await bucket.get(reference.object_key);
  if (!object) throw notFound();
  return new Response(object.body, {
    headers: {
      ...noCache, 'Content-Type': reference.content_type, 'Content-Length': String(object.size),
      'Content-Disposition': 'inline', 'Cross-Origin-Resource-Policy': 'same-origin',
    },
  });
}

async function saveVoice(db, userId, workspaceId, request) {
  const data = await readJson(request);
  const id = identifier(data.memoryId);
  const body = field(data.body, 6000, 'votre version');
  if (!body) throw new CarnetError(400, 'Écrivez votre version du souvenir.');
  if (data.revealTogether !== undefined && typeof data.revealTogether !== 'boolean') {
    throw new CarnetError(400, 'Mode de révélation invalide.');
  }

  const memory = await db.prepare(`SELECT author_id FROM carnet_memories WHERE workspace_id = ? AND id = ?`)
    .bind(workspaceId, id).first();
  if (!memory) throw notFound();
  const statements = [db.prepare(`INSERT INTO carnet_voices (workspace_id, memory_id, author_id, body)
    SELECT workspace_id, id, ?, ? FROM carnet_memories WHERE workspace_id = ? AND id = ?
    ON CONFLICT (workspace_id, memory_id, author_id) DO UPDATE SET body = excluded.body`)
    .bind(userId, body, workspaceId, id)];
  if (data.revealTogether !== undefined) {
    if (memory.author_id !== userId) throw new CarnetError(403, 'La personne qui a créé le souvenir choisit le mode de révélation.');
    statements.push(db.prepare(`UPDATE carnet_memories SET reveal_together = ?
      WHERE workspace_id = ? AND id = ? AND author_id = ?`)
      .bind(Number(data.revealTogether), workspaceId, id, userId));
  }
  const [result] = await db.batch(statements);
  if (!result.meta.changes) throw notFound();
  return json({ ok: true });
}

async function addWish(db, userId, workspaceId, request) {
  const data = await readJson(request);
  const id = identifier(data.id);
  const { visibility } = data;
  if (!['private', 'shared', 'match'].includes(visibility)) throw new CarnetError(400, 'Visibilité invalide.');
  const option = visibility === 'match' ? data.option : null;
  const title = visibility === 'match' ? matchOptions.get(option) : field(data.title, 180, 'envie');
  if (!title) throw new CarnetError(400, 'Ajoutez une envie ou choisissez une proposition dans la liste.');

  const result = await db.prepare(`INSERT INTO carnet_wishes
    (workspace_id, id, author_id, title, visibility, match_option, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT DO NOTHING`).bind(workspaceId, id, userId, title, visibility, option, Date.now()).run();
  if (!result.meta.changes) {
    const own = await db.prepare(`SELECT 1 FROM carnet_wishes WHERE workspace_id = ? AND author_id = ?
      AND (id = ? OR (visibility = 'match' AND match_option = ?))`)
      .bind(workspaceId, userId, id, option).first();
    if (!own) throw new CarnetError(409, 'Cette envie existe déjà.');
  }
  return json({ ok: true });
}

async function updateWish(db, userId, workspaceId, id, action, request) {
  const where = `WHERE workspace_id = ? AND id = ? AND author_id = ?`;
  const scope = [workspaceId, id, userId];
  let statement;
  if (action === 'toggle') {
    const { done } = await readJson(request);
    if (done !== undefined && typeof done !== 'boolean') throw new CarnetError(400, 'Statut de l’envie invalide.');
    statement = db.prepare(`UPDATE carnet_wishes SET done = COALESCE(?, 1 - done) ${where}`)
      .bind(done === undefined ? null : Number(done), ...scope);
  } else {
    statement = db.prepare(`DELETE FROM carnet_wishes ${where}`).bind(...scope);
  }
  const result = await statement.run();
  if (!result.meta.changes) throw notFound();
  return json({ ok: true });
}

export async function handleCarnet(request, env) {
  try {
    const url = new URL(request.url);
    const identity = {
      id: request.headers.get('oai-authenticated-user-id'),
      email: normalizedEmail(request.headers.get('oai-authenticated-user-email')),
    };
    if (!identity.id) throw new CarnetError(401, 'Connectez-vous avec ChatGPT pour ouvrir votre carnet.');
    const db = env.DB;
    if (!db) throw new CarnetError(503, 'Le carnet est momentanément indisponible.');
    if (!['POST', 'GET'].includes(request.method)) throw new CarnetError(405, 'Méthode non autorisée.');
    if (request.method === 'POST') {
      const origin = request.headers.get('Origin');
      if ((origin && origin !== url.origin) || ['cross-site', 'same-site'].includes(request.headers.get('Sec-Fetch-Site'))) {
        throw new CarnetError(403, 'Cette action doit être effectuée depuis le carnet.');
      }
    }

    const member = await memberFor(db, identity.id);
    const path = url.pathname;
    if (request.method === 'GET') {
      if (path === api) return await loadCarnet(db, identity.id, member);
      const [, photoId] = path.match(/^\/api\/carnet\/photos\/([^/]+)$/) ?? [];
      if (!photoId || !member) throw notFound();
      return await getPhoto(db, env.BUCKET, member.workspace_id, identifier(photoId));
    }

    if (path === `${api}/start`) return await start(db, identity);
    if (path === `${api}/join`) return await join(db, identity, request, member);
    if (!member) throw new CarnetError(403, 'Créez ou rejoignez votre carnet pour continuer.');
    if (path === `${api}/invite`) return await invite(db, identity, member, request);
    const workspaceId = member.workspace_id;
    if (path === `${api}/memories`) return await addMemory(db, env.BUCKET, identity.id, workspaceId, request);
    if (path === `${api}/voices`) return await saveVoice(db, identity.id, workspaceId, request);
    if (path === `${api}/wishes`) return await addWish(db, identity.id, workspaceId, request);

    const [, memoryId, memoryAction] = path.match(/^\/api\/carnet\/memories\/([^/]+)\/(edit|delete)$/) ?? [];
    if (memoryAction === 'edit') return await editMemory(db, identity.id, workspaceId, identifier(memoryId), request);
    if (memoryAction === 'delete') return await deleteMemory(db, env.BUCKET, identity.id, workspaceId, identifier(memoryId));
    const [, wishId, wishAction] = path.match(/^\/api\/carnet\/wishes\/([^/]+)\/(toggle|delete)$/) ?? [];
    if (wishAction) return await updateWish(db, identity.id, workspaceId, identifier(wishId), wishAction, request);
    throw notFound();
  } catch (error) {
    if (error instanceof CarnetError) return json({ error: error.message }, error.status);
    console.error('Carnet request failed.');
    return json({ error: 'Le carnet est momentanément indisponible. Réessayez.' }, 503);
  }
}
