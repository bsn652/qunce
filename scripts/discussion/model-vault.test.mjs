// Qunce. Use an isolated local profile and synthetic secrets, never the user's model files.
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { basename, dirname, join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { compile } from "../windows/build.mjs"
import { loadAccounts } from "./vault.mjs"

test("Windows 模型配置加密、按账号加载、损坏时拒绝启动", { skip: process.platform !== "win32" }, async t => {
  const parent = resolve(tmpdir())
  const profile = mkdtempSync(join(parent, "qunce-model-"))
  const previous = process.env.LOCALAPPDATA
  t.after(() => {
    if (previous) process.env.LOCALAPPDATA = previous
    else delete process.env.LOCALAPPDATA
    if (dirname(profile) === parent && /^qunce-model-[a-z0-9]{6}$/i.test(basename(profile))) {
      rmSync(profile, { recursive: true })
    }
  })
  process.env.LOCALAPPDATA = profile
  const root = resolve(import.meta.dirname, "../..")
  assert.equal((await loadAccounts(root)).size, 0)
  const helper = join(profile, "test-vault.exe")
  compile(helper, { test: true })
  const result = spawnSync(helper, [], { cwd: root, windowsHide: true, timeout: 15000 })
  assert.equal(result.status, 0)
  const dir = join(profile, "Qunce/models")
  const files = readdirSync(dir)
  assert.equal(files.length, 13)
  for (const file of files) assert.equal(readFileSync(join(dir, file)).includes("synthetic-marker-"), false)
  for (const output of [result.stdout, result.stderr]) assert.equal(output.includes("synthetic-marker-"), false)
  const accounts = await loadAccounts(root)
  assert.deepEqual([...accounts.get("one").keys()].sort(), ["ark", "deepseek"])
  assert.deepEqual([...accounts.get("two").keys()].sort(), ["codex", "qwen"])
  assert.equal(typeof accounts.get("two").get("codex").createSession, "function")
  assert.deepEqual([...accounts.get("three").keys()].sort(),
    ["bailian", "codebuddy", "glm", "hunyuan", "kimi", "minimax", "qianfan", "qodercn", "siliconflow"])
  assert.equal(typeof accounts.get("three").get("qodercn").createSession, "function")
  assert.equal(typeof accounts.get("three").get("codebuddy").createSession, "function")
  assert.equal(accounts.has("unknown"), false)
  writeFileSync(join(dir, files[0]), "damaged")
  await assert.rejects(loadAccounts(root), /配置无法解密/)
})
