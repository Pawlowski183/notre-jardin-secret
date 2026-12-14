import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import worker from "../dist/server/index.js";
import { localBindings } from "./local-storage.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.argv[2] ?? "8787");
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("Port local invalide");
const stateDirectory = process.argv[3] ? resolve(process.argv[3]) : join(root, ".local");
const {DB, BUCKET, close} = await localBindings(stateDirectory, join(root, "drizzle"));

const identities = {
  alice: {id: "local-alice", email: "alice@example.test", name: "Alice"},
  sam: {id: "local-sam", email: "sam@example.test", name: "Sam"},
  visitor: {id: "local-visitor", email: "visitor@example.test", name: "Visiteur"},
};
const cookieName = "__jardin_local_session";
const sessions = new Map();
const login = "/signin-with-chatgpt";
const logout = "/signout-with-chatgpt";

const server = createServer(async (incoming, outgoing) => {
  try {
    const url = loopbackUrl(incoming);
    if (!url) {
      outgoing.writeHead(403, {"Cache-Control": "no-store"}).end();
      return;
    }
    const headers = new Headers(incoming.headers);
    for (const name of [...headers.keys()]) {
      if (name.startsWith("oai-authenticated-user-")) headers.delete(name);
    }

    const cookies = (headers.get("cookie") ?? "").split(";").map(value => value.trim());
    const localCookies = cookies.filter(value => value.startsWith(cookieName + "="));
    const key = localCookies.length === 1 ? localCookies[0].slice(cookieName.length + 1) : null;
    const currentIdentity = key && sessions.get(key);
    headers.delete("cookie");
    const appCookies = cookies.filter(value => value && !value.startsWith(cookieName + "="));
    if (appCookies.length) headers.set("cookie", appCookies.join("; "));

    if (url.pathname === login || url.pathname === logout) {
      localSignIn(incoming, outgoing, url, key);
      return;
    }
    if (currentIdentity) {
      headers.set("oai-authenticated-user-id", currentIdentity.id);
      headers.set("oai-authenticated-user-email", currentIdentity.email);
      headers.set("oai-authenticated-user-full-name", currentIdentity.name);
    }
    const method = incoming.method;
    const request = new Request(url, {
      method, headers,
      ...(/^(GET|HEAD)$/.test(method) ? {} : {body: Readable.toWeb(incoming), duplex: "half"}),
    });
    const response = await worker.fetch(request, {DB, BUCKET});
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (method === "HEAD" || !response.body) outgoing.end();
    else await pipeline(Readable.fromWeb(response.body), outgoing);
  } catch (error) {
    console.error(error);
    if (!outgoing.headersSent) outgoing.writeHead(500, {"Content-Type": "text/plain", "Cache-Control": "no-store"});
    outgoing.end("Erreur de prévisualisation.");
  }
});

server.listen(port, "127.0.0.1", () => {
  const origin = "http://127.0.0.1:" + server.address().port;
  console.log("Aperçu local : " + origin + "/");
  for (const name of Object.keys(identities)) {
    console.log("Connexion " + name + " : " + origin + login + "?local=" + name);
  }
});
server.on("close", close);
process.on("SIGINT", () => server.close());
process.on("SIGTERM", () => server.close());

function loopbackUrl(request) {
  if (request.socket.remoteAddress !== "127.0.0.1") return null;
  try {
    const authority = new URL("http://" + request.headers.host);
    const url = new URL(request.url, authority);
    if (!["127.0.0.1", "localhost"].includes(authority.hostname) || url.origin !== authority.origin) return null;
    if ((authority.port || "80") !== String(server.address().port)) return null;
    return url;
  } catch {
    return null;
  }
}

function localSignIn(request, response, url, previousKey) {
  const {headers, method} = request;
  if (headers["sec-fetch-site"] === "cross-site" || (headers.origin && headers.origin !== url.origin)) {
    response.writeHead(403, {"Cache-Control": "no-store"}).end();
    return;
  }
  if (method !== "GET") {
    response.writeHead(405, {Allow: "GET", "Cache-Control": "no-store"}).end();
    return;
  }

  const signingIn = url.pathname === login;
  const name = url.searchParams.get("local") ?? "alice";
  if (signingIn && !Object.hasOwn(identities, name)) {
    response.writeHead(400, {"Cache-Control": "no-store"}).end();
    return;
  }
  if (previousKey) sessions.delete(previousKey);
  const key = signingIn ? randomUUID() : "";
  if (signingIn) sessions.set(key, identities[name]);
  response.writeHead(302, {
    "Cache-Control": "private, no-store",
    Location: safeReturn(url),
    "Set-Cookie": cookieName + "=" + key + "; Path=/; HttpOnly; SameSite=Lax" + (signingIn ? "" : "; Max-Age=0"),
  }).end();
}

function safeReturn(url) {
  const raw = url.searchParams.get("return_to");
  if (!raw?.startsWith("/") || raw.startsWith("//")) return "/";
  try {
    const target = new URL(raw, url);
    if (target.origin !== url.origin || [login, logout].includes(target.pathname)) return "/";
    return target.pathname + target.search + target.hash;
  } catch {
    return "/";
  }
}
