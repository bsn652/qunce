import { strict as assert } from "node:assert"
import { createServer, request } from "node:http"
import { test } from "node:test"
import { createZoneIngress } from "../../src/web/scripts/dev-zone-ingress.mjs"

async function fixture(t, handler) {
  const backend = createServer(handler)
  await new Promise(resolve => backend.listen(0, "127.0.0.1", resolve))
  const target = { hostname: "127.0.0.1", port: backend.address().port }
  const ingress = createZoneIngress({
    port: 0, localOnly: true, backends: { main: { ...target }, api: target, blog: { ...target } },
  })
  const { port } = await ingress.listen()
  t.after(async () => {
    await ingress.close()
    await new Promise(resolve => backend.close(resolve))
  })
  return (path, method = "GET", headers = {}) => new Promise((resolve, reject) => {
    const req = request({ hostname: "127.0.0.1", port, path, method, headers }, res => {
      let text = ""
      res.on("data", chunk => { text += chunk })
      res.on("end", () => resolve([res.statusCode, text]))
    })
    req.on("error", reject)
    req.end()
  })
}

test("local ingress only forwards requests to the local host and configured services", async t => {
  let count = 0
  const call = await fixture(t, (_, response) => {
    count++
    response.end("ok")
  })
  assert.deepEqual(await call("/api/health"), [200, "ok"])
  assert.deepEqual(await call("/api/health", "GET", { host: "external.invalid" }), [403, ""])
  assert.deepEqual(await call("/api/health", "GET", { origin: "https://external.invalid" }), [403, ""])
  assert.deepEqual(await call("//external.invalid"), [403, ""])
  assert.deepEqual(await call("/blog"), [404, ""])
  assert.equal(count, 1)
})

test("one bounded retry handles transient local read failures and preserves request scope", async t => {
  const seen = []
  const call = await fixture(t, (req, res) => {
    seen.push([req.url, req.headers["x-test-account"]])
    if (seen.length === 1) res.writeHead(503, { "retry-after": "1" }).end("retry")
    else res.end("ok")
  })
  const resource = "/api/community/users/me/notifications?ref=sample"
  assert.deepEqual(await call(resource, "GET", { "x-test-account": "one" }), [200, "ok"])
  assert.deepEqual(seen, [[resource, "one"], [resource, "one"]])
})

test("persistent failures surface after two attempts and writes are never replayed", async t => {
  let count = 0
  const call = await fixture(t, (req, res) => {
    count++
    res.writeHead(503, { "retry-after": "1", ...(req.url.includes("cookie") ? { "set-cookie": "expired=1" } : {}) })
    res.end("unavailable")
  })
  const path = "/api/community/users/me/dms"
  assert.deepEqual(await call(path, "POST"), [503, "unavailable"])
  assert.deepEqual(await call(path + "?cookie=1"), [503, "unavailable"])
  assert.deepEqual(await call("/api/auth/get-session"), [503, "unavailable"])
  assert.equal(count, 3)
  assert.deepEqual(await call(path), [503, "unavailable"])
  assert.equal(count, 5)
})
