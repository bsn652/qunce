// Qunce. Serve only the immutable, local Next export.
import { createReadStream, realpathSync, statSync } from "node:fs"
import { createServer } from "node:http"
import { extname, join, relative, resolve } from "node:path"
import { pipeline } from "node:stream"
import { fileURLToPath } from "node:url"

const types = new Map(Object.entries({
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon",
  ".jpeg": "image/jpeg", ".jpg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".avif": "image/avif", ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json",
}))

function safePath(url) {
  const pathname = decodeURIComponent(url.split("?")[0])
  if (pathname === "/") return "index.html"
  if (!pathname.startsWith("/") || /[:\\\x00-\x1f*?"<>|%#]/.test(pathname)) return
  const path = pathname.slice(1).replace(/\/$/, "")
  if (path.split("/").some(name => !name || /^[.]|[. ]$|^(?:aux|con|prn|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))) return
  if (path === "favicon.ico") return "qunce.svg"
  if (/^community-shell\/[0-9a-f]{64}$/.test(path)) return path
  return extname(path) ? path : path + ".html"
}

export function staticServer(directory) {
  const base = realpathSync(directory)
  return createServer((req, res) => {
    const reject = status => {
      res.writeHead(status, { "cache-control": "no-store" })
      res.end()
    }
    if (req.method !== "HEAD" && req.method !== "GET") return reject(405)
    try {
      let path = safePath(req.url)
      const shell = path && /^community-shell\/[0-9a-f]{64}$/.test(path)
      const imageWorker = path && /^_next\/static\/media\/community-image\.worker\.[\w.-]+\.ts$/.test(path)
      const type = path && types.get(shell ? ".html" : imageWorker ? ".js" : extname(path))
      if (!type) return reject(404)
      let status = 200
      let file
      try {
        file = realpathSync.native(join(base, path))
      } catch (error) {
        // Only navigation requests get a human-readable page. Missing assets and rejected paths stay empty.
        if (error.code !== "ENOENT" || !path.endsWith(".html") || !req.headers.accept?.includes("text/html")) {
          return reject(404)
        }
        status = 404
        path = "404.html"
        file = realpathSync.native(join(base, path))
      }
      if (relative(base, file).replaceAll("\\", "/") !== path) return reject(404)
      const info = statSync(file)
      if (!info.isFile()) return reject(404)
      res.writeHead(status, {
        "content-type": type,
        "content-length": info.size,
        "cache-control": shell || path.startsWith("_next/static/") ? "public, max-age=31536000, immutable" : "no-store",
        ...(path === "sw.js" ? { "service-worker-allowed": "/" } : {}),
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
        "x-frame-options": "SAMEORIGIN",
      })
      if (req.method === "HEAD") return res.end()
      pipeline(createReadStream(file), res, () => {})
    } catch { reject(404) }
  })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  staticServer(fileURLToPath(new URL("../../src/web/out", import.meta.url))).listen(3001, "127.0.0.1")
}
