// Qunce. Exercise both real adapters and Windows Job Objects without a vendor binary, account or network.
import { strict as assert } from "node:assert"
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { test } from "node:test"
import { compile, root } from "../windows/build.mjs"
import { openGateway } from "./gateway.mjs"
import { nativeParticipant } from "./native.mjs"
import { openDiscussions } from "./rooms.mjs"
import { setTimeout as delay } from "node:timers/promises"

test("真实驱动与本地协议替身完成多轮会话，程序变化后拒绝启动", {
  skip: process.platform !== "win32", timeout: 130_000,
}, async t => {
  const parent = realpathSync.native(tmpdir())
  const folder = mkdtempSync(join(parent, "qunce-native-"))
  const previous = process.env.LOCALAPPDATA
  const original = process.env.QUNCE_TEST_SECRET
  process.env.QUNCE_TEST_SECRET = "synthetic-parent"
  process.env.LOCALAPPDATA = folder
  t.after(() => {
    if (previous) process.env.LOCALAPPDATA = previous
    else delete process.env.LOCALAPPDATA
    if (original) process.env.QUNCE_TEST_SECRET = original
    else delete process.env.QUNCE_TEST_SECRET
    if (dirname(folder) === parent && /^qunce-native-[a-z0-9]{6}$/i.test(basename(folder))
      && realpathSync.native(folder) === folder) rmSync(folder, { recursive: true, maxRetries: 3 })
  })
  execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json"],
    { cwd: join(root, "src/daemon/agent-driver"), timeout: 55000, windowsHide: true })
  compile(join(folder, "codex.exe"), { protocolTest: true })
  copyFileSync(join(folder, "codex.exe"), join(folder, "claude.exe"))
  for (const file of ["qoderclicn.exe", "codebuddy.exe"]) copyFileSync(join(folder, "codex.exe"), join(folder, file))
  for (const provider of ["codex", "claude", "qodercn", "codebuddy"]) {
    await t.test(provider + " 复用进程且无工作区或全局凭据", async () => {
      const command = join(folder, provider === "qodercn" ? "qoderclicn.exe" : provider + ".exe")
      const digest = createHash("sha256").update(readFileSync(command)).digest("hex")
      const record = { provider, model: "test", command, digest, key: "synthetic-" + provider }
      let calls = 0
      const broker = r => openGateway(r, async () => {
        calls++
        return new Response("data: fixture\n\n", { headers: { "content-type": "text/event-stream" } })
      })
      const blocked = nativeParticipant({ ...record, digest: "0".repeat(64) }, { broker }).createSession()
      const input = () => ({ signal: AbortSignal.timeout(18000), permitted: async () => true, system: "test", text: "本地" })
      await assert.rejects(blocked.reply(input()), /program/)
      await blocked.close()
      assert.equal(calls, 0)
      const stages = []
      const session = nativeParticipant(record, { broker, observe: name => stages.push(name) }).createSession()
      try {
        assert.equal(await session.reply(input()), provider + "-1")
        assert.equal(await session.reply(input()), provider + "-2")
        if (provider === "qodercn" || provider === "codebuddy") {
          assert.equal(calls, 0)
          await assert.rejects(session.reply({ ...input(), text: "deny-request" }), /tool/)
          await assert.rejects(session.reply({ ...input(), text: "reflect-key" }), /invalid/)
          const controller = new AbortController()
          const wait = session.reply({ ...input(), signal: controller.signal, text: "no-answer" })
          const timer = setTimeout(() => controller.abort(), 650)
          try { await assert.rejects(wait, /native/) } finally { clearTimeout(timer) }
          assert.equal(await session.reply(input()), provider + "-1")
        } else assert.equal(calls, 2)
      } catch (error) {
        const trace = readFileSync(command + ".trace", "utf8")
        t.diagnostic(JSON.stringify({ provider, trace, stages, calls }))
        throw error
      } finally { await session.close() }
      assert.deepEqual(readdirSync(join(folder, "Qunce", "sessions")), [])
    })
  }
  await t.test("九个国内参与者持续两轮辩论，主持人复用会话总结", async () => {
    const { createChatModel } = await import("../../src/daemon/agent-driver/dist/adapter-author.js")
    const ids = ["glm", "qodercn", "codebuddy", "kimi", "minimax", "hunyuan", "qianfan", "siliconflow", "bailian"]
    const models = new Map()
    for (const provider of ids) {
      const key = "synthetic-" + provider
      if (provider === "qodercn" || provider === "codebuddy") {
        const command = join(folder, provider === "qodercn" ? "qoderclicn.exe" : "codebuddy.exe")
        const digest = createHash("sha256").update(readFileSync(command)).digest("hex")
        models.set(provider, nativeParticipant({ provider, command, digest, key, model: "test" }))
      } else {
        let turn = 0
        models.set(provider, createChatModel({ provider, key, model: "test" }, async (_, options) => {
          assert.equal(options.headers.authorization, "Bearer " + key)
          assert.ok(!options.body.includes(key))
          const text = provider + "-" + (++turn)
          return Response.json(provider === "bailian" ? { output: { text, finish_reason: "stop" } }
            : { choices: [{ message: { content: text }, finish_reason: "stop" }] })
        }))
      }
    }
    const actor = { id: "fixture", name: "测试" }
    const rooms = openDiscussions(":memory:", new Map([[actor.id, models]]))
    const snapshot = () => rooms.view("test", actor).task
    try {
      rooms.change("test", actor, { action: "start", mode: "debate",
        members: ids.map((id, i) => ({ id, role: i % 3 })), host: "qodercn",
        rounds: 2, seconds: 30, summarize: true, consent: true, text: "请@智谱先发言。" }, async () => true)
      while (snapshot().status === "running") await delay(50)
      const state = snapshot()
      assert.equal(state.status, "completed")
      assert.equal(state.turns, 18)
      assert.deepEqual(state.messages.slice(1, -1).map(m => m.by), [...ids, ...ids])
      assert.equal(state.messages.at(-1).kind, "summary")
      assert.equal(state.messages.at(-1).text, "qodercn-3")
      assert.ok(!JSON.stringify(state).includes("synthetic-"))
    } finally { rooms.close() }
    const sessions = join(folder, "Qunce", "sessions")
    for (let i = 0; i < 100 && readdirSync(sessions).length; i++) await delay(100)
    assert.deepEqual(readdirSync(sessions), [])
  })
})
