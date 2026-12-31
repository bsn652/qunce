import { strict as assert } from "node:assert"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { staticServer } from "./static.mjs"

async function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), "qunce-static-"))
  const out = join(temp, "out")
  mkdirSync(join(out, "_next/static"), { recursive: true })
  mkdirSync(join(out, "_next/static/media"), { recursive: true })
  mkdirSync(join(out, "community-shell"))
  for (const file of ["version.json", "sw.js", "community-shell/" + "a".repeat(64), "chunk.mjs",
    "_next/static/media/community-image.worker.hash.ts", "unsafe.ts", "404.html", "index.html", "sign-in.html", "c.html", "c.txt", "qunce.svg", ".dev.vars", "_next/static/main.js",
    "backup.db", "../private.json"]) writeFileSync(join(out, file), "demo")
  const server = staticServer(out)
  await new Promise(ready => server.listen(0, "127.0.0.1", ready))
  t.after(async () => {
    await new Promise(done => server.close(done))
    rmSync(temp, { force: true, recursive: true })
  })
  return (path, method = "GET", headers = {}) => new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port: server.address().port, method, path, headers }, res => {
      let body = ""
      res.on("data", chunk => { body += chunk })
      res.on("end", () => resolve({ body, status: res.statusCode, headers: res.headers }))
    })
    req.on("error", reject)
    req.end()
  })
}

test("offline entry, version and image worker are served with browser-safe content types", async t => {
  const fetch = await fixture(t)
  for (const [path, type] of [["/sw.js", "javascript"], ["/version.json", "json"],
    ["/_next/static/media/community-image.worker.hash.ts", "javascript"], ["/chunk.mjs", "javascript"],
    ["/community-shell/" + "a".repeat(64), "html"]]) {
    const result = await fetch(path)
    assert.equal(result.status, 200)
    assert.ok(result.headers["content-type"].includes(type))
    assert.equal(result.headers["x-content-type-options"], "nosniff")
  }
  assert.equal((await fetch("/unsafe.ts")).status, 404)
  assert.equal((await fetch("/community-shell/bad")).status, 404)
})

test("local export serves bilingual HTML, Flight data, icons and immutable assets", async t => {
  const fetch = await fixture(t)
  for (const path of ["/", "/sign-in?callback=%2Fc", "/c/", "/c.txt", "/favicon.ico"]) {
    const res = await fetch(path)
    assert.equal(res.status, 200, path)
    assert.equal(res.body, "demo")
    assert.equal(res.headers["cache-control"], "no-store")
    assert.equal(res.headers["x-content-type-options"], "nosniff")
  }
  const js = await fetch("/_next/static/main.js", "HEAD")
  assert.equal(js.status, 200)
  assert.equal(js.body, "")
  assert.equal(js.headers["content-length"], "4")
  assert.match(js.headers["cache-control"], /immutable/)
  assert.match(js.headers["content-type"], /javascript/)
})

test("local export denies writes, malformed paths, traversal, Windows streams and unsupported files", async t => {
  const fetch = await fixture(t)
  for (const path of ["/.dev.vars", "/../private.json", "/%2e%2e%2fprivate.json", "/%2e.%5cprivate.json",
    "/%252e./private.json", "/%zz", "/index.html::$DATA", "/index.html%00", "/CON.html", "/backup.db", "//index.html"]) {
    const res = await fetch(path)
    assert.equal(res.status, 404, path)
    assert.equal(res.body, "")
  }
  assert.equal((await fetch("/", "POST")).status, 405)
})

test("missing browser pages serve the bilingual 404 document without rewriting asset or invalid requests", async t => {
  const fetch = await fixture(t)
  const headers = { accept: "text/html,application/xhtml+xml" }
  const page = await fetch("/gone/route?query=1", "GET", headers)
  assert.equal(page.status, 404)
  assert.equal(page.body, "demo")
  assert.match(page.headers["content-type"], /text\/html/)
  assert.equal(page.headers["cache-control"], "no-store")
  for (const path of ["/missing.js", "/%2e%2e/invalid", "/.env", "/NUL", "/%zz", "/backup.db"]) {
    const denied = await fetch(path, "GET", headers)
    assert.equal(denied.status, 404)
    assert.equal(denied.body, "")
  }
  assert.equal((await fetch("/gone")).body, "")
  assert.equal((await fetch("/gone", "HEAD", headers)).body, "")
})
