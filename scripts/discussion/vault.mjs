// Qunce. Decrypt Windows CurrentUser records through a private pipe. Never use argv for secrets.
import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { nativeParticipant } from "./native.mjs"

export async function loadAccounts(root, { prebuilt = false } = {}) {
  const accounts = new Map()
  if (process.platform !== "win32" || !process.env.LOCALAPPDATA
    || !existsSync(resolve(process.env.LOCALAPPDATA, "Qunce", "models"))) return accounts
  const command = [
    "$ErrorActionPreference='Stop'",
    "[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)",
    "Add-Type -AssemblyName System.Security",
    "$records = @(Get-ChildItem -LiteralPath (Join-Path $env:LOCALAPPDATA 'Qunce/models') -File -Filter '*.dpapi' | ForEach-Object {",
    "  $bytes=[System.Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($_.FullName),$null,'CurrentUser')",
    "  [Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json",
    "})",
    "[Console]::Write((ConvertTo-Json -InputObject $records -Compress))",
  ].join("\n")
  const shell = resolve(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe")
  const result = spawnSync(shell, ["-NoProfile", "-NonInteractive", "-Command", command],
    { windowsHide: true, stdio: ["ignore", "pipe", "ignore"], timeout: 15000 })
  try {
    if (result.status !== 0) throw new Error()
    const records = JSON.parse(result.stdout.toString("utf8"))
    if (!records.length) return accounts
    if (!prebuilt) {
      const compiled = spawnSync(process.execPath, ["../../../node_modules/typescript/bin/tsc", "-p", "tsconfig.build.json"],
        { cwd: resolve(root, "src/daemon/agent-driver"), windowsHide: true, stdio: "ignore", timeout: 120000 })
      if (compiled.status !== 0) throw new Error()
    }
    const { createChatModel } = await import("../../src/daemon/agent-driver/dist/adapter-author.js")
    for (const record of records) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(record.owner)) throw new Error()
      if (!accounts.has(record.owner)) accounts.set(record.owner, new Map())
      const model = ["codex", "claude", "qodercn", "codebuddy"].includes(record.provider) ? nativeParticipant(record) : createChatModel(record)
      accounts.get(record.owner).set(record.provider, model)
    }
    return accounts
  } catch {
    throw new Error("模型配置无法解密或驱动无法编译，请检查当前系统用户和本地配置。")
  } finally { result.stdout?.fill(0) }
}
