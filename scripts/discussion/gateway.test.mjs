// Qunce. All upstream calls are intercepted in process; only the ephemeral IPv4 listener is real.
import { strict as assert } from "node:assert"
import { test } from "node:test"
import { setImmediate as tick } from "node:timers/promises"
import { openGateway } from "./gateway.mjs"

const secret = "synthetic-provider-key"
const payload = { model: "test", stream: true, input: [{ role: "user", content: "Hello" }], tools: [{ type: "shell" }] }
function stream() {
  return new Response("data: ok\n\n", { headers: { "content-type": "text/event-stream" } })
}
async function setup(t, provider = "codex", response = stream) {
  const calls = []
  const broker = await openGateway({ provider, model: "test", key: secret }, async (url, init) => {
    calls.push({ url, ...init })
    return response(init)
  })
  t.after(() => broker.close())
  const path = provider === "codex" ? "/v1/responses" : "/v1/messages?beta=true"
  const headers = {
    "content-type": "application/json", authorization: "Bearer " + broker.token,
    "x-private-metadata": "discard", cookie: "do-not-forward",
  }
  const request = (data = payload, extra = {}, target = path) => fetch("http://127.0.0.1:" + broker.port + target, {
    method: "POST", headers: { ...headers, ...extra }, body: JSON.stringify(data),
  })
  const controller = new AbortController()
  return { calls, broker, request, controller }
}

for (const provider of ["codex", "claude"]) {
  test(provider + " 只允许每轮一次固定地址请求，隔离工具、账号和认证头", async t => {
    const { calls, broker, request, controller } = await setup(t, provider)
    const claude = provider === "claude"
    const input = claude ? { ...payload, messages: payload.input } : payload
    assert.equal((await request()).status, 403)
    const turn = broker.admit(controller.signal, async () => true)
    assert.throws(() => broker.admit(controller.signal, async () => true))
    for (const [headers, path] of [[{ authorization: "Bearer fake" }], [{ origin: "http://localhost" }],
      [{ "content-type": "text/plain" }], [{}, "/v1/models"], [{}, "/v1/responses?redirect=x"]]) {
      assert.equal((await request(input, headers, path)).status, 403)
    }
    assert.equal(calls.length, 0)
    const result = await request(input, claude ? { "x-api-key": broker.token, authorization: "" } : {})
    assert.equal(result.status, 200)
    assert.equal(await result.text(), "data: ok\n\n")
    await tick()
    assert.equal(turn.delivered, true)
    assert.equal((await request(input)).status, 403)
    assert.equal(calls.length, 1)
    const [call] = calls
    assert.equal(call.url, claude ? "https://api.anthropic.com/v1/messages" : "https://api.openai.com/v1/responses")
    assert.equal(call.redirect, "error")
    assert.equal(call.headers.cookie, undefined)
    assert.equal(call.headers["x-private-metadata"], undefined)
    assert.equal(call.headers[claude ? "x-api-key" : "authorization"], claude ? secret : "Bearer " + secret)
    assert.equal(JSON.parse(call.body).tools, undefined)
    assert.ok(!call.body.includes(secret) && !call.body.includes(broker.token))
    turn.release()
    assert.equal((await request(input)).status, 403)
    const again = broker.admit(controller.signal, async () => false)
    assert.equal((await request(input)).status, 403)
    assert.equal(again.error, "access")
    assert.equal(calls.length, 1)
    again.release()
  })
}

test("拒绝变更模型、远程文件、工具输出、超长输入和不受支持的响应格式", async t => {
  const { calls, broker, request, controller } = await setup(t)
  for (const data of [{ ...payload, model: "other" }, { ...payload, stream: false },
    { ...payload, input: [{ role: "user", content: [{ type: "input_file", file_id: "file" }] }] },
    { ...payload, input: [{ type: "function_call_output" }] }, { ...payload, input: ["x".repeat(1024 * 1024)] }]) {
    const turn = broker.admit(controller.signal, async () => true)
    const res = await request(data)
    assert.ok(!res.ok)
    assert.equal(await res.text(), "")
    assert.equal(turn.used, true)
    assert.ok(["invalid", "tool"].includes(turn.error))
    turn.release()
  }
  assert.equal(calls.length, 0)
})

test("被打断的旧请求不能复用新轮次的权限", async t => {
  const { calls, broker, request, controller } = await setup(t)
  const pending = Promise.withResolvers()
  const checking = Promise.withResolvers()
  const stale = broker.admit(controller.signal, async () => {
    checking.resolve()
    return pending.promise
  })
  const first = request()
  await checking.promise
  controller.abort()
  stale.release()
  const fresh = broker.admit(new AbortController().signal, async () => true)
  pending.resolve(true)
  assert.ok(!(await first).ok)
  assert.equal(calls.length, 0)
  assert.equal((await request()).status, 200)
  assert.equal(calls.length, 1)
  fresh.release()
})

test("上游拒绝、额度和认证错误只传递状态，响应正文留在网关内", async t => {
  let status
  const { broker, request, controller } = await setup(t, "codex", () => new Response(secret, { status }))
  for (const [code, error] of [[401, "credentials"], [403, "credentials"], [429, "rate"], [503, "provider"], [200, "provider"]]) {
    status = code
    const turn = broker.admit(controller.signal, async () => true)
    const res = await request()
    assert.equal(res.status, 502)
    assert.equal(await res.text(), "")
    assert.equal(turn.error, error)
    turn.release()
  }
})
