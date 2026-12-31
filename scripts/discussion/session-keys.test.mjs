// Qunce. All secrets generated in this suite are disposable random test data.
import { test } from "node:test"
import assert from "node:assert/strict"
import { basename, dirname, join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { generateSecret } from "../predev.mjs"
import { sessionKeys, workerKeys } from "./session-keys.mjs"

function fixture(t) {
  const parent = resolve(tmpdir())
  const root = mkdtempSync(join(parent, "qunce-session-"))
  const state = join(root, "state")
  const path = join(state, process.platform === "win32" ? "service.dpapi" : "service.keys")
  t.after(() => {
    if (dirname(root) === parent && /^qunce-session-[a-z0-9]{6}$/i.test(basename(root))) {
      rmSync(root, { recursive: true })
    }
  })
  return { root, state, path }
}

test("新的本地密钥重启后可用，前端、推送和未知进程无法得到登录密钥", t => {
  const { root, state, path } = fixture(t)
  const keys = sessionKeys(root, state)
  assert.equal(Object.keys(keys).length, 2)
  assert.deepEqual(sessionKeys(root, state), keys)
  assert.notEqual(keys.BETTER_AUTH_SECRET, keys.ENCRYPTION_KEY)
  if (process.platform === "win32") {
    for (const value of Object.values(keys)) assert.equal(readFileSync(path).includes(value), false)
  }
  for (const service of ["web", "ws-do", "external"]) assert.deepEqual(workerKeys(service, keys), {})
  for (const service of ["queue-worker", "email-worker"]) assert.deepEqual(Object.keys(workerKeys(service, keys)), ["ENCRYPTION_KEY"])
  assert.equal(workerKeys("api", keys).BETTER_AUTH_SECRET, keys.BETTER_AUTH_SECRET)
  assert.equal(existsSync(join(root, "src/web/.dev.vars")), false)
})

test("迁移只清空与已解密结果一致的旧值，保留其他配置", t => {
  const { root, state } = fixture(t)
  const signing = generateSecret(), encryption = generateSecret()
  const dirs = ["web", "api", "queue-worker", "email-worker"]
  for (const dir of dirs) {
    mkdirSync(join(root, "src", dir), { recursive: true })
    const original = "EXAMPLE=keep\r\nBETTER_AUTH_SECRET=" + (dir === "email-worker" ? "unrelated" : signing)
      + "\r\nENCRYPTION_KEY=" + encryption + "\r\n"
    writeFileSync(join(root, "src", dir, ".dev.vars"), original)
  }
  const restored = sessionKeys(root, state)
  assert.equal(restored.BETTER_AUTH_SECRET, signing)
  assert.equal(restored.ENCRYPTION_KEY, encryption)
  for (const dir of dirs) {
    const result = readFileSync(join(root, "src", dir, ".dev.vars"), "utf8")
    assert.equal(result.includes(signing) || result.includes(encryption), false)
    assert.match(result, /^EXAMPLE=keep\r\n/)
    if (dir === "email-worker") assert.match(result, /unrelated/)
  }
})

test("损坏或缺失凭据不会自动覆盖已有数据库的密钥", t => {
  const { root, state, path } = fixture(t)
  mkdirSync(join(state, "v3/d1"), { recursive: true })
  assert.throws(() => sessionKeys(root, state), /已有本地数据/)
  writeFileSync(path, "invalid", { mode: 0o600 })
  assert.throws(() => sessionKeys(root, state), /凭据库/)
  assert.equal(readFileSync(path, "utf8"), "invalid")
})
