import { handleCarnet } from "../server/carnet.mjs";

const embeddedAssets = new Map();

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/carnet" || pathname.startsWith("/api/carnet/")) {
      return handleCarnet(request, env);
    }

    if (env.ASSETS) {
      const response = await env.ASSETS.fetch(request);
      if (response.status !== 404 || embeddedAssets.size === 0) return response;
    }
    return serveEmbeddedAsset(request.method, pathname);
  },
};

function serveEmbeddedAsset(method, pathname) {
  if (method !== "GET" && method !== "HEAD") {
    return new Response("Méthode non autorisée.", {status: 405, headers: {Allow: "GET, HEAD"}});
  }
  let path;
  try {
    path = pathname === "/" ? "/index.html" : decodeURIComponent(pathname);
  } catch {
    return new Response(null, {status: 400});
  }
  const asset = embeddedAssets.get(path);
  if (!asset) {
    return new Response(method === "GET" ? "Page introuvable." : null, {status: 404});
  }

  const {type, bytes, size} = asset;
  const body = method === "HEAD" ? null : Uint8Array.from(atob(bytes), byte => byte.charCodeAt(0));
  return new Response(body, {
    headers: {
      "Cache-Control": "private, no-cache",
      "Content-Type": type,
      "Content-Length": String(size),
      "X-Content-Type-Options": "nosniff",
    },
  });
}
