import assert from "node:assert/strict";
import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = join(root, "dist");
const hostingPath = join(root, ".openai", "hosting.json");
const migrations = join(root, "drizzle");
const backendImport = 'import { handleCarnet } from "../server/carnet.mjs";';
const assetsDeclaration = "const embeddedAssets = new Map();";
const assetTypes = new Map([
  [".avif", "image/avif"],
  [".css", "text/css; charset=utf-8"],
  [".gif", "image/gif"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".txt", "text/plain; charset=utf-8"],
  [".webmanifest", "application/manifest+json; charset=utf-8"],
  [".webp", "image/webp"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
]);

const [worker, backend, hosting] = await Promise.all([
  readFile(join(root, "worker", "index.mjs"), "utf8"),
  readFile(join(root, "server", "carnet.mjs"), "utf8"),
  readFile(hostingPath, "utf8").then(JSON.parse).catch(error => {
    if (error.code === "ENOENT") return null;
    throw error;
  }),
]);

if (hosting) {
  assert.ok(hosting.project_id && !hosting.static, "Hosted configuration requires a project ID and Worker mode");
  assert.equal(hosting.d1, "DB");
  assert.equal(hosting.r2, "BUCKET");
}
assert.ok(worker.includes(backendImport), "Missing backend import in Worker");
assert.ok(worker.includes(assetsDeclaration), "Missing asset declaration in Worker");

const handlerExport = /^export (?=(?:async )?function handleCarnet\b)/m;
assert.ok(handlerExport.test(backend), "server/carnet.mjs must export the handleCarnet function");
const assets = [];
await collectAssets(dist, "");
assert.ok(assets.some(([path]) => path === "/index.html"), "Missing dist/index.html");

// Sites Worker ESM can run without a static asset binding or a module bundler.
const bundled = worker
  .replace(backendImport, () => "const handleCarnet = (() => {\n" + backend.replace(handlerExport, "") + "\nreturn handleCarnet;\n})();")
  .replace(assetsDeclaration, () => "const embeddedAssets = new Map(" + JSON.stringify(assets) + ");");
const runtime = await import("data:text/javascript;base64," + Buffer.from(bundled).toString("base64"));
assert.equal(typeof runtime.default?.fetch, "function", "The Worker must export default.fetch");

await mkdir(join(dist, "server"), {recursive: true});
await writeFile(join(dist, "server", "index.js"), bundled);
if (hosting) {
  await mkdir(join(dist, ".openai"), {recursive: true});
  await Promise.all([
    writeFile(join(dist, ".openai", "hosting.json"), JSON.stringify(hosting, null, 2) + "\n"),
    cp(migrations, join(dist, ".openai", "drizzle"), {recursive: true}),
  ]);
}

console.log("Worker ESM compilé avec " + assets.length + " ressources.");

async function collectAssets(directory, prefix) {
  const entries = (await readdir(directory, {withFileTypes: true})).sort((a, b) => a.name.localeCompare(b.name, "en"));
  for (const entry of entries) {
    if (entry.name.startsWith(".") || (prefix === "" && entry.name === "server")) continue;
    const absolute = join(directory, entry.name);
    const pathname = prefix + "/" + entry.name;
    if (entry.isDirectory()) {
      await collectAssets(absolute, pathname);
    } else if (entry.isFile()) {
      const type = assetTypes.get(extname(entry.name));
      if (!type) continue;
      const buffer = await readFile(absolute);
      assets.push([pathname, {type, size: buffer.byteLength, bytes: buffer.toString("base64")}]);
    }
  }
}
