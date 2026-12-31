// Qunce desktop connector tests. Use generated state and no vendor credentials.
import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { setImmediate as tick } from "node:timers/promises"
import { registry, providers, openClients } from "./connectors.mjs"
import { connect } from "./mcp-stdio.mjs"
import { openDiscussions } from "./rooms.mjs"

const actor = { id: "owner", name: "发起人" }
const allow = async () => true
const task = {
  action: "start", members: providers.map(id => ({ id, role: 0 })), host: "comate", mode: "free",
  text: "@WorkBuddy 分析", rounds: 1, seconds: 30, consent: true, summarize: true,
}
async function pair(hub, provider, client, owner = actor.id) {
  const { code } = await client.call("qunce_pair")
  assert.ok(hub.configure(owner, { action: "pair", provider, code }))
  return code
}

test("pair code requires the correct provider, expires and cannot be transferred or reused", async () => {
  let now = 0
  const accounts = new Map()
  const hub = registry(accounts, () => now)
  const client = hub.create("trae")
  const { code } = await client.call("qunce_pair")
  const action = { action: "pair", provider: "trae", code }
  assert.equal(hub.configure("a", { ...action, provider: "comate" }), false)
  now = 120001
  assert.equal(hub.configure("a", action), false)
  const next = hub.create("trae")
  action.code = await pair(hub, "trae", next, "b")
  assert.equal(hub.configure("a", action), false)
  assert.equal(hub.configure("a", { action: "disconnect", provider: "trae" }), false)
  assert.equal(accounts.has("a"), false)
  now += 1800001
  assert.equal(next.live(), false)
  assert.equal(accounts.get("b").size, 0)
})

test("three clients exchange mentions, roles and a summary without exposing another owner's turns", async t => {
  const accounts = new Map()
  const hub = registry(accounts)
  const clients = providers.map(id => hub.create(id))
  for (const c of clients) await pair(hub, c.provider, c)
  const other = hub.create("workbuddy")
  await pair(hub, "workbuddy", other, "other")
  const rooms = openDiscussions(":memory:", accounts)
  t.after(() => rooms.close())
  rooms.change("room", actor, task, allow)
  for (const [i, text] of ["@文心快码 核验", "@TRAE 复核", "验证完毕", "一致"].entries()) {
    await tick()
    assert.deepEqual(await other.call("qunce_next"), { waiting: true })
    const client = clients[[0, 2, 1, 2][i]]
    const turn = await client.call("qunce_next")
    assert.equal(turn.discussion.length, i + 1)
    const args = { text, turnId: turn.turnId }
    await assert.rejects(client.call("qunce_reply", { ...args, turnId: "old" }))
    await client.call("qunce_reply", args)
    await assert.rejects(client.call("qunce_reply", args))
  }
  await tick()
  const result = rooms.view("room", actor).task
  assert.equal(result.status, "completed")
  assert.equal(result.messages.at(-1).kind, "summary")
})

test("interrupt, stop and revocation discard outstanding turns", async t => {
  const accounts = new Map()
  const hub = registry(accounts)
  const client = hub.create("workbuddy")
  await pair(hub, "workbuddy", client)
  const rooms = openDiscussions(":memory:", accounts)
  t.after(() => rooms.close())
  const start = () => rooms.change("room", actor, { ...task, members: [task.members[0]], host: "workbuddy" }, allow)
  start()
  await tick()
  const first = await client.call("qunce_next")
  const id = rooms.view("room", actor).active
  rooms.change("room", actor, { id, action: "interrupt", text: "更新", consent: true }, allow)
  await tick()
  await assert.rejects(client.call("qunce_reply", { turnId: first.turnId, text: "late" }))
  const next = await client.call("qunce_next")
  assert.equal(next.discussion.at(-1).text, "更新")
  rooms.change("room", actor, { id, action: "stop" }, allow)
  await assert.rejects(client.call("qunce_reply", { turnId: next.turnId, text: "late" }))
  start()
  await tick()
  hub.configure(actor.id, { action: "disconnect", provider: "workbuddy" })
  await tick()
  assert.equal(rooms.view("room", actor).task.status, "disconnected")
  assert.deepEqual(rooms.view("room", actor).available, [])
})

test("permission is rechecked at delivery and on reply", async () => {
  const hub = registry(new Map())
  for (const claim of [false, true]) {
    const client = hub.create("comate")
    await pair(hub, "comate", client)
    let valid = claim
    const reply = client.reply({ permitted: async () => valid, signal: new AbortController().signal, text: "[]" })
    const turn = claim ? await client.call("qunce_next") : null
    valid = false
    await assert.rejects(client.call(claim ? "qunce_reply" : "qunce_next", { turnId: turn?.turnId, text: "x" }))
    await assert.rejects(reply, /access/)
    client.close()
  }
})

test("Windows protected rendezvous authenticates a private pipe and releases closed sessions",
  { skip: process.platform !== "win32" }, async t => {
    const dir = mkdtempSync(join(tmpdir(), "qunce-pipe-"))
    const accounts = new Map()
    const hub = await openClients(dir, accounts)
    t.after(() => { hub.close(); rmSync(dir, { recursive: true }) })
    const c = await connect(dir, "trae")
    await pair(hub, "trae", c)
    assert.deepEqual(await c.call("qunce_next"), { waiting: true })
    assert.deepEqual(await c.call("qunce_disconnect"), { disconnected: true })
    c.socket.destroy()
    assert.equal(accounts.get(actor.id).size, 0)
  })
