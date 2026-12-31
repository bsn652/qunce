// Qunce. Isolated tasks, no network providers and no accounts.
import { once } from "node:events"
import { DatabaseSync } from "node:sqlite"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { mkdtempSync, rmdirSync, unlinkSync } from "node:fs"
import { createServer } from "node:http"
import { test } from "node:test"
import { setImmediate as tick } from "node:timers/promises"
import assert from "node:assert/strict"
import { openDiscussions } from "./rooms.mjs"
import { discussionHandler } from "./http.mjs"

const alice = { id: "alice", name: "小明" }
const bob = { id: "bob", name: "小张" }
const start = {
  action: "start", members: [{ id: "deepseek", role: 0 }, { id: "qwen", role: 1 }, { id: "ark", role: 2 }],
  mode: "free", host: "deepseek", summarize: true, consent: true, rounds: 1, seconds: 30, text: "检查方案",
}
const allowed = async () => true
function setup(t, reply, opts) {
  const calls = []
  const models = new Map(start.members.map(({ id }) => [id, async input => {
    calls.push({ id, ...input })
    return reply ? reply(id, input, calls.length) : "回复 " + calls.length
  }]))
  const rooms = openDiscussions(":memory:", new Map([[alice.id, models]]), opts)
  t.after(() => rooms.close())
  const view = () => rooms.view("abc", bob)
  return { calls, rooms, view, send: (body = {}, actor = alice, check = allowed) =>
    rooms.change("abc", actor, { ...start, ...body }, check) }
}

test("主持、自由讨论提及、轮数、总结和历史隔离", async t => {
  const { send, view, calls, rooms } = setup(t, (_, __, count) => count === 1 ? "@豆包 请检查" : "结果 " + count)
  send()
  await tick()
  const { task } = view()
  assert.deepEqual(calls.map(m => m.id), ["deepseek", "ark", "deepseek", "deepseek"])
  assert.equal(task.status, "completed")
  assert.equal(task.turns, 3)
  assert.equal(task.messages.at(-1).kind, "summary")
  assert.equal(view().available.length, 0)
  assert.equal(rooms.view("other", bob).task, null)
  assert.throws(() => rooms.view("other", bob, task.id), /stale/)
  send({ text: "新任务" })
  await tick()
  assert.deepEqual(rooms.view("abc", alice, task.id).task, task)
  assert.equal(view().history.length, 2)
  assert.doesNotMatch(calls[4].text, /检查方案/)
})
test("邮箱和较长账号不会触发点名，中文可紧挨成员名", async t => {
  const { send, calls } = setup(t)
  send({ text: "guest@Qwen.example @QwenTeam 请＠豆包核查，@Qwen 补充", summarize: false })
  await tick()
  assert.equal(calls[0].id, "ark")
  assert.match(calls[0].system, /@豆包/)
  assert.doesNotMatch(calls[0].system, /[a-z]/i)
})

test("英文场次按英文角色和提及调度，用户正文原样保留", async t => {
  const { send, calls } = setup(t)
  send({ text: "核对 @Qwen", locale: "en" })
  await tick()
  assert.equal(calls[0].id, "qwen")
  assert.match(calls[0].system, /@Qwen.*Challenger/)
  assert.deepEqual(JSON.parse(calls[0].text), [{ author: "User", text: "核对 @Qwen" }])
  assert.equal(calls.at(-1).id, "deepseek")
  assert.match(calls.at(-1).system, /Summarize/)
  for (const call of calls) assert.doesNotMatch(call.system, /\p{Script=Han}/u)
})

test("辩论按顺序发言，忽略模型改变顺序的请求", async t => {
  const { send, calls, view } = setup(t, (_, __, count) => "@豆包 " + count)
  send({ text: "@Qwen 先发言", mode: "debate", summarize: false })
  await tick()
  assert.deepEqual(calls.map(m => m.id), ["qwen", "ark", "deepseek"])
  assert.equal(view().task.status, "completed")
})
test("群成员可插话和停止，丢弃迟到回复并限制过期操作", async t => {
  const pending = []
  const { calls, send, view } = setup(t, (_, input) => new Promise(resolve => {
    input.onDelta("正在思考")
    pending.push(resolve)
  }))
  send()
  await tick()
  const id = view().task.id
  assert.equal(view().preview, "正在思考")
  assert.throws(() => send(), /busy/)
  assert.throws(() => send({ action: "stop", id: "stale" }), /stale/)
  send({ action: "interrupt", id, text: "@豆包 调整任务" }, bob)
  await tick()
  assert.equal(calls[0].signal.aborted, true)
  assert.equal(calls[1].id, "ark")
  assert.match(calls[1].text, /调整任务/)
  send({ action: "stop", id }, bob)
  assert.equal(calls[1].signal.aborted, true)
  pending.forEach(resolve => resolve("迟到"))
  await tick()
  assert.equal(view().task.status, "stopped")
  assert.deepEqual(view().task.messages.map(m => m.by), ["alice", "bob"])
  assert.equal(view().preview, "")
})
test("拒绝未配置账号、无同意、非法成员和超长任务", t => {
  const { send } = setup(t)
  assert.throws(() => send({}, bob), /unconfigured/)
  for (const body of [{ consent: false }, { rounds: 9 }, { host: "other" }, { text: "字".repeat(2001) },
    { members: [start.members[0], start.members[0]] }, { members: [{ id: "__proto__", role: 0 }] }]) {
    assert.throws(() => send(body))
  }
})
test("总超时会取消物理请求", async t => {
  let timeout
  const { send, view, calls } = setup(t, () => new Promise(() => {}), { schedule: callback => { timeout = callback } })
  send()
  await tick()
  timeout()
  assert.equal(view().task.status, "timeout")
  assert.equal(calls[0].signal.aborted, true)
})
test("重复回复保护", async t => {
  const { send, view } = setup(t, () => "重复回答")
  send({ rounds: 8 })
  await tick()
  assert.equal(view().task.status, "loop")
  assert.equal(view().task.turns, 2)
})
test("账号退出后不再转发或保存模型输出", async t => {
  let permitted = true
  const { send, view, calls } = setup(t, () => { permitted = false; return "已经离群" })
  send({}, alice, async () => permitted)
  await tick()
  assert.equal(view().task.status, "access")
  assert.equal(view().task.messages.length, 1)
  assert.equal(calls.length, 1)
})
test("供应商异常不显示原文和密钥", async t => {
  const { send, view } = setup(t, () => { throw new Error("sensitive") })
  send()
  await tick()
  assert.equal(view().task.status, "provider")
  assert.doesNotMatch(JSON.stringify(view()), /sensitive/)
})
test("本机接口验证来源、群成员、请求长度和权限", async t => {
  const { rooms } = setup(t)
  let handler
  const server = createServer((req, res) => { void handler(req, res) })
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  t.after(() => server.close())
  const port = server.address().port
  const origin = "http://127.0.0.1:" + port
  const url = origin + "/qunce/rooms/abc"
  handler = discussionHandler(rooms, async (room, cookie) => room === "abc" && cookie === "test" ? alice : null, port)
  const headers = { "x-qunce-room": "1", origin, cookie: "test", "content-type": "application/json" }
  assert.equal((await fetch(url)).status, 403)
  assert.equal((await fetch(url + "x", { headers })).status, 403)
  const post = (body, overrides) => fetch(url, { method: "POST", headers: { ...headers, ...overrides }, body })
  assert.equal((await post("{}", { origin: "https://other.invalid" })).status, 403)
  assert.equal((await post("{}", { cookie: "" })).status, 403)
  assert.equal((await post("x".repeat(18000))).status, 409)
  assert.equal((await post(JSON.stringify(start))).status, 200)
  const result = await fetch(url, { headers })
  assert.equal(result.headers.get("cache-control"), "private, no-store")
  assert.equal((await result.json()).task.turns, 3)
})

test("重启恢复历史，异常退出的讨论不会再次扣费", async t => {
  const dir = mkdtempSync(join(tmpdir(), "qunce-room-"))
  const file = join(dir, "room.sqlite")
  t.after(() => { unlinkSync(file); rmdirSync(dir) })
  let calls = 0
  const accounts = new Map([[alice.id, new Map([["qwen", async () => { calls++; return "保留这条记录" }]])]])
  const original = openDiscussions(file, accounts)
  original.change("r", alice, { ...start, members: [{ id: "qwen", role: 1 }], host: "qwen", summarize: false }, allowed)
  await tick()
  const { task } = original.view("r", alice)
  original.close()
  const db = new DatabaseSync(file)
  db.prepare("INSERT INTO discussions VALUES (?, ?, ?)").run("r", "unfinished",
    JSON.stringify({ ...task, id: "unfinished", status: "running", speaker: "qwen" }))
  db.close()
  const next = openDiscussions(file, accounts)
  try {
    const history = next.view("r", bob)
    assert.equal(history.task.status, "restarted")
    assert.equal(history.task.speaker, null)
    assert.equal(history.active, null)
    assert.deepEqual(next.view("r", bob, task.id).task, task)
    assert.equal(history.history.length, 2)
    assert.equal(calls, 1)
  } finally { next.close() }
})

test("连续打断次数有上限，已停止的任务无法被重新唤醒", async t => {
  const { send, view } = setup(t, () => new Promise(() => {}))
  send()
  const id = view().task.id
  for (let index = 0; index < 4; index++) send({ action: "interrupt", id, text: "补充 " + index }, bob)
  assert.throws(() => send({ action: "interrupt", id }), /limit/)
  send({ action: "stop", id }, bob)
  assert.throws(() => send({ action: "interrupt", id }), /stale/)
  assert.equal(view().task.status, "stopped")
  assert.equal(view().task.messages.length, 5)
})

test("同一账号不能同时在两个群发起计费任务", t => {
  const { send, rooms } = setup(t, () => new Promise(() => {}))
  send()
  assert.throws(() => rooms.change("second", alice, start, allowed), /busy/)
  assert.equal(rooms.view("second", alice).task, null)
})

test("五种成员按中英文提及交接，同一讨论复用各自会话并在总结后释放", async () => {
  const created = [], closed = [], calls = []
  const ids = ["deepseek", "qwen", "ark", "codex", "claude"]
  const invites = { deepseek: "@豆包", ark: "@Qwen", qwen: "@科德克斯", codex: "＠Claude Code", claude: "@深度求索" }
  const models = new Map(ids.map(id => {
    const reply = async ({ permitted }) => {
      assert.equal(await permitted(), true)
      calls.push(id)
      return invites[id] + " " + calls.length
    }
    return [id, ["codex", "claude"].includes(id) ? {
      createSession() {
        created.push(id)
        return { reply, async close() { closed.push(id) } }
      },
    } : reply]
  }))
  const rooms = openDiscussions(":memory:", new Map([[alice.id, models]]))
  try {
    rooms.change("mixed", alice, {
      ...start, members: ids.map((id, n) => ({ id, role: n % 3 })), text: "@Codex 请发言", host: "claude", rounds: 2,
    }, allowed)
    await tick()
    const task = rooms.view("mixed", bob).task
    assert.equal(task.status, "completed")
    assert.equal(task.turns, 10)
    const order = ["codex", "claude", "deepseek", "ark", "qwen"]
    assert.deepEqual(calls, [...order, ...order, "claude"])
    assert.deepEqual(created, ["codex", "claude"])
    assert.equal(task.messages.at(-1).kind, "summary")
    assert.equal(task.messages.at(-1).by, "claude")
  } finally { await rooms.close() }
  assert.deepEqual(closed, ["codex", "claude"])
})

test("本机智能体收到停止信号，已中断的回复不能覆盖新讨论", async () => {
  const pending = Promise.withResolvers()
  let signal, closed = 0
  const codex = {
    createSession() {
      return {
        reply(input) { signal = input.signal; return pending.promise },
        close() { closed++ },
      }
    },
  }
  const account = new Map([["codex", codex], ["qwen", async () => "已切换"]])
  const rooms = openDiscussions(":memory:", new Map([[alice.id, account]]))
  try {
    rooms.change("mixed", alice, {
      ...start, members: [{ id: "codex", role: 0 }, { id: "qwen", role: 1 }], host: "codex", summarize: false,
    }, allowed)
    await tick()
    const id = rooms.view("mixed", bob).task.id
    rooms.change("mixed", bob, { action: "stop", id }, allowed)
    assert.equal(signal.aborted, true)
    rooms.change("mixed", alice, {
      ...start, members: [{ id: "qwen", role: 0 }], host: "qwen", summarize: false,
    }, allowed)
    pending.resolve("过期内容")
    await tick()
    assert.equal(rooms.view("mixed", bob).task.messages.at(-1).text, "已切换")
    assert.equal(rooms.view("mixed", bob, id).task.status, "stopped")
    assert.equal(rooms.view("mixed", bob, id).task.messages.length, 1)
  } finally { await rooms.close() }
  assert.equal(closed, 1)
})

test("国内模型、编程助手与应用按中英文点名轮流发言，保留主持人与分工", async t => {
  const order = ["glm", "qodercn", "codebuddy", "kimi", "minimax", "qianfan", "hunyuan", "siliconflow", "bailian"]
  const tags = ["@GLM", "@Qder", "＠腾讯编程助手", "@Kimi", "@稀宇科技", "@百度千帆", "@Hunyuan", "@硅基流动", "@百炼智能体"]
  const calls = []
  const models = new Map(order.map(id => [id, async () => {
    calls.push(id)
    return "请" + (tags[calls.length] ?? "主持人") + "继续 " + calls.length
  }]))
  const rooms = openDiscussions(":memory:", new Map([[alice.id, models]]))
  t.after(() => rooms.close())
  const members = [...order].reverse().map((id, i) => ({ id, role: i % 3 }))
  rooms.change("abc", alice, { ...start, members, host: "qodercn", text: "请@GLM先发言" }, allowed)
  await tick()
  assert.deepEqual(calls, [...order, "qodercn"])
  const { task } = rooms.view("abc", bob)
  assert.deepEqual(task.members, members)
  assert.equal(task.status, "completed")
  assert.equal(task.messages.at(-1).kind, "summary")
})
