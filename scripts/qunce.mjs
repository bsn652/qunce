// Modified by Qunce for bilingual local use.
import { spawn, spawnSync } from "node:child_process"
import { createServer, createConnection } from "node:net"
import { resolve } from "node:path"
import { existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { sessionKeys, workerKeys } from "./discussion/session-keys.mjs"
import { openDiscussions } from "./discussion/rooms.mjs"
import { discussionHandler } from "./discussion/http.mjs"
import { openClients } from "./discussion/connectors.mjs"
import { loadAccounts } from "./discussion/vault.mjs"
import { createZoneIngress } from "../src/web/scripts/dev-zone-ingress.mjs"

const root = fileURLToPath(new URL("../", import.meta.url))
const host = "127.0.0.1"
const wrangler = resolve(root, "node_modules/wrangler/bin/wrangler.js")
const english = process.env.QUNCE_LANG === "en"
const portable = existsSync(resolve(root, "qunce-release.json"))
const required = portable
  ? ["scripts/windows/static.mjs", "src/web/out/c.html", "src/web/out/index.html", "src/web/out/sign-in.html",
    "src/daemon/agent-driver/dist/adapter-author.js", ...["email-worker", "ws-do", "queue-worker", "api"].map(name => "src/" + name + "/index.js")]
  : ["src/web/node_modules/next/dist/bin/next", "node_modules/typescript/bin/tsc"]
if (process.argv[2] === "--check") {
  const valid = Number(process.versions.node.split(".")[0]) >= 24 && [
    wrangler, resolve(root, "src/web/migrations"), ...required.map(file => resolve(root, file)),
  ].every(file => existsSync(file))
  console.log(valid ? (english ? "Runtime and dependencies found." : "运行环境和依赖检查通过。")
    : (english ? "Install Node.js 24 and check the application files." : "请安装第 24 版运行环境并检查程序文件是否齐全。"))
  process.exit(valid ? 0 : 1)
}
const desktop = portable && process.argv[2] === "--desktop"
const defaultState = resolve(root, "src/web/.wrangler/qunce")
const state = desktop && process.argv[3] === "--original" ? defaultState + "-original" : defaultState
const workerFile = resolve(root, "scripts/qunce-worker.env")
const services = [["email-worker", 8787], ["ws-do", 8789], ["queue-worker", 8790], ["api", 8791]]
const env = {
  CI: "1",
  WRANGLER_HIDE_BANNER: "true",
  WRANGLER_SEND_METRICS: "false",
  WRANGLER_WRITE_LOGS: "false",
  WRANGLER_LOG_SANITIZE: "true",
  WRANGLER_REGISTRY_PATH: resolve(root, ".wrangler/qunce-registry"),
  NEXT_PUBLIC_QUNCE_LOCAL: "1",
  NEXT_TELEMETRY_DISABLED: "1",
}
for (const key of ["PATH", "SystemRoot", "ComSpec", "PATHEXT", "TEMP", "TMP", "TMPDIR",
  "HOME", "USERPROFILE", "LOCALAPPDATA", "APPDATA", "ProgramFiles", "LANG", "USERNAME", "USER"]) {
  if (process.env[key]) env[key] = process.env[key]
}

const delay = ms => new Promise(done => setTimeout(done, ms))
let clients
let rooms
let ingress
const children = new Set()
let closing = false

function stop(code) {
  if (closing) return
  closing = true
  if (desktop) process.stdin.destroy()
  process.exitCode = code
  void ingress?.close()
  rooms?.close()
  clients?.close()
  for (const child of children) {
    if (child.exitCode !== null || !child.pid) continue
    if (process.platform === "win32") {
      spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { env, windowsHide: true, stdio: "ignore" })
    } else {
      child.kill("SIGTERM")
    }
  }
}

function listening(port) {
  return new Promise(done => {
    const socket = createConnection({ host, port })
    const finish = ok => {
      socket.destroy()
      done(ok)
    }
    socket.once("connect", () => finish(true))
    socket.once("error", () => finish(false))
    socket.setTimeout(500, () => finish(false))
  })
}

async function start(directory, args, port, childEnv = env) {
  const child = spawn(process.execPath, args, {
    cwd: resolve(root, "src", directory), env: childEnv, stdio: portable ? "ignore" : "inherit", windowsHide: true,
  })
  children.add(child)
  child.once("error", () => stop(1))
  child.once("exit", () => {
    children.delete(child)
    if (!closing) {
      console.error(english ? directory + " has exited." : "本地服务已退出，请检查环境和端口。")
      stop(1)
    }
  })
  const deadline = Date.now() + 120_000
  while (!closing && Date.now() < deadline) {
    if (await listening(port)) return
    await delay(300)
  }
  throw new Error(english ? directory + " failed to start." : "本地服务未能启动。")
}

try {
  if (desktop && state !== defaultState && !existsSync(resolve(state, "service.dpapi"))) throw new Error("原工作区不存在。")
  for (const port of [3000, 3001, ...services.map(([, port]) => port), 9230, 9231, 9232, 9233]) {
    await new Promise((done, reject) => {
      const server = createServer()
      server.once("error", reject)
      server.listen(port, host, () => server.close(done))
    })
  }
  console.log(english ? "1/4  Checking local credentials…" : "1/4  正在检查本地凭据…")
  const keys = sessionKeys(root, state)
  const accounts = await loadAccounts(root, { prebuilt: portable })
  console.log(english ? "2/4  Preparing local storage. First start can take several minutes. Keep this window open."
    : "2/4  正在准备本地数据库。首次启动可能需要几分钟，请保持窗口打开。")
  const migration = spawnSync(process.execPath, [wrangler, "d1", "migrations", "apply", "alook-app",
    "--local", "--persist-to", state, "--env-file", workerFile], {
    cwd: resolve(root, "src/api"), env, stdio: ["ignore", "ignore", portable ? "ignore" : "inherit"], windowsHide: true,
  })
  if (migration.status !== 0) {
    console.error(english
      ? "Local database migration failed. Close other instances, check write access and restart from the same folder. Keep your data folder."
      : "本地数据库迁移失败。请关闭其他群策实例，检查目录写入权限，再从原目录重启。请勿删除数据目录。")
    process.exit(1)
  }
  process.once("SIGINT", () => stop(0))
  process.once("SIGTERM", () => stop(0))
  if (desktop) {
    process.stdin.once("end", () => stop(0))
    process.stdin.on("data", chunk => { if (chunk.toString().trim() === "stop") stop(0) })
  }
  console.log(english ? "3/4  Starting local chat services…" : "3/4  正在启动本地聊天服务…")
  for (const [dir, port] of services) {
    await start(dir, [wrangler, "dev", "--local", "--ip", host, "--port", String(port),
      "--persist-to", state, "--env-file", workerFile, "--show-interactive-dev-session=false", "--log-level", "error",
      ...(dir === "api" ? ["--infer-origin-from-routes=false", "--var", "QUNCE_LOCAL:1"] : []),
      ...(["api", "queue-worker"].includes(dir) ? ["--var", "NODE_ENV:development"] : []),
    ], port, {
      ...env, CLOUDFLARE_INCLUDE_PROCESS_ENV: "true", WRANGLER_LOG: "error", ...workerKeys(dir, keys),
    })
  }
  console.log(english ? "4/4  Starting the web interface…" : "4/4  正在启动网页界面…")
  if (portable) {
    await start("web", [resolve(root, "scripts/windows/static.mjs")], 3001)
  } else {
    await start("web", [resolve(root, "src/web/node_modules/next/dist/bin/next"),
      "dev", "--hostname", host, "--port", "3001"], 3001)
  }
  rooms = openDiscussions(resolve(state, "discussions.sqlite"), accounts)
  if (process.platform === "win32") clients = await openClients(defaultState, accounts)
  ingress = createZoneIngress({ hostname: host, staticCommunity: true, localOnly: true, localDiscussion: discussionHandler(rooms, undefined, 3000, clients) })
  await ingress.listen()
  if (desktop) console.log("QUNCE_READY")
  console.log(english ? "Qunce  http://localhost:3000/sign-in  ·  Ctrl+C to stop"
    : "群策  http://localhost:3000/sign-in  ·  按 Ctrl+C 退出")
} catch (error) {
  if (!closing) {
    if (error?.code === "EADDRINUSE") {
      console.error(english ? "Local port already in use. Close the other instance first." : "本地端口已占用，请先关闭其他实例。")
    } else if (!portable || (!english && /^[\u4e00-\u9fff]/.test(error.message))) {
      console.error(error.message)
    } else {
      console.error(english ? "Start failed. Check dependencies, credentials and data folder access." : "启动失败，请检查运行环境、凭据和数据目录权限。")
    }
    stop(1)
  }
}
