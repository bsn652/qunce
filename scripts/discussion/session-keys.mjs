// Qunce. Only the API and workers that use a key receive it, never via argv.
import { spawnSync } from "node:child_process"
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { generateSecret, readEnvValue, replaceEnvLine } from "../predev.mjs"

const names = ["BETTER_AUTH_SECRET", "ENCRYPTION_KEY"]
const legacy = ["web", "api", "queue-worker", "email-worker"]
const windows = process.platform === "win32"

export function protectedBytes(input, operation) {
  if (!windows) return Buffer.from(input)
  // Read/write binary on pipes, without placing a secret in a command, environment or transcript.
  const command = [
    "$ErrorActionPreference='Stop'",
    "Add-Type -AssemblyName System.Security",
    "$stream=New-Object IO.MemoryStream",
    "[Console]::OpenStandardInput().CopyTo($stream)",
    "$result=[Security.Cryptography.ProtectedData]::" + operation + "($stream.ToArray(),$null,'CurrentUser')",
    "[Console]::OpenStandardOutput().Write($result,0,$result.Length)",
  ].join("\n")
  const shell = resolve(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe")
  const result = spawnSync(shell, ["-NoProfile", "-NonInteractive", "-Command", command], {
    input, windowsHide: true, timeout: 15000, stdio: ["pipe", "pipe", "ignore"],
  })
  if (result.status !== 0 || !result.stdout?.length) throw new Error("无法使用当前系统账号访问本地凭据库。")
  return result.stdout
}

function load(path) {
  const stat = lstatSync(path)
  if (!stat.isFile() || (!windows && ((stat.mode & 0o077) || stat.uid !== process.getuid()))) {
    throw new Error("凭据文件类型或权限无效。")
  }
  const plain = protectedBytes(readFileSync(path), "Unprotect")
  try {
    const keys = JSON.parse(plain.toString("utf8"))
    if (!names.every(k => typeof keys[k] === "string" && /^[A-Za-z0-9+/]{43}=$/.test(keys[k]))) throw new Error()
    return keys
  } catch {
    throw new Error("本地凭据库损坏，已停止启动以保护现有数据。")
  } finally { plain.fill(0) }
}

function readLegacy(root, dir) {
  const path = resolve(root, "src", dir, ".dev.vars")
  if (!existsSync(path)) return { path, original: "" }
  if (!lstatSync(path).isFile()) throw new Error("本地开发配置不是普通文件，已停止迁移。")
  return { path, original: readFileSync(path, "utf8") }
}

export function sessionKeys(root, state) {
  mkdirSync(state, { mode: 0o700, recursive: true })
  const path = resolve(state, windows ? "service.dpapi" : "service.keys")
  const files = legacy.map(dir => readLegacy(root, dir))
  if (!existsSync(path)) {
    const source = files[0].original
    const values = names.map(k => readEnvValue(source, k))
    if (values.some(Boolean) && values.some(v => !/^[A-Za-z0-9+/]{43}=$/.test(v))) {
      throw new Error("已有自定义密钥，无法自动迁移。请保留原配置并使用独立的数据目录。")
    }
    if (!values.some(Boolean) && existsSync(resolve(state, "v3/d1"))) {
      throw new Error("已有本地数据但缺少凭据库。请还原配套备份后再启动。")
    }
    const keys = Object.fromEntries(names.map((key, i) => [key, values[i] || generateSecret()]))
    const plain = Buffer.from(JSON.stringify(keys))
    try {
      writeFileSync(path, protectedBytes(plain, "Protect"), { flag: "wx", mode: 0o600 })
      const restored = load(path)
      if (!names.every(key => restored[key] === keys[key])) throw new Error("本地凭据迁移校验失败。")
    } finally { plain.fill(0) }
  }
  const keys = load(path)
  // Only clear exact copies of keys verified in the new vault. Leave unrelated values alone.
  for (const { path: file, original } of files) {
    let updated = original
    for (const key of names) {
      if (readEnvValue(updated, key) === keys[key]) updated = replaceEnvLine(updated, key, "")
    }
    if (updated === original) continue
    const temp = file + ".qunce-" + process.pid
    writeFileSync(temp, updated, { mode: 0o600, flag: "wx" })
    renameSync(temp, file)
  }
  return keys
}

export function workerKeys(service, keys) {
  if (service === "api") return {
    BETTER_AUTH_SECRET: keys.BETTER_AUTH_SECRET,
    ENCRYPTION_KEY: keys.ENCRYPTION_KEY,
    BETTER_AUTH_URL: "http://localhost:3000",
    ALOOK_PAGE_ORIGIN: "http://localhost:8795",
  }
  if (service === "queue-worker" || service === "email-worker") return { ENCRYPTION_KEY: keys.ENCRYPTION_KEY }
  return {}
}
