// Qunce Windows preview. Local dry-run builds only. Never copy a development installation.
import { createHash } from "node:crypto"
import { spawnSync } from "node:child_process"
import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs"
import { basename, dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { build, root } from "./build.mjs"
import { buildDesktop } from "./desktop.mjs"
import { copyRuntime } from "./runtime.mjs"
import { buildEnvironment, stage, staticWeb } from "./web.mjs"

const version = "0.4.1"
const services = ["api", "ws-do", "queue-worker", "email-worker"]

function run(exe, args, dir = root) {
  const result = spawnSync(exe, args, {
    cwd: dir, env: { ...buildEnvironment(), BROWSER: "false", WRANGLER_LOG: "error" },
    windowsHide: true, stdio: "inherit", timeout: 600_000,
  })
  if (result.status !== 0) throw new Error("Local build failed in " + basename(dir))
}

function copy(source, destination) {
  if (!lstatSync(source).isFile()) throw new Error("Expected a regular file")
  mkdirSync(dirname(destination), { recursive: true })
  copyFileSync(source, destination)
}

// Ship only local bindings. No public routes, analytics export, staging environment or upstream resource IDs.
export function localConfig(toml) {
  if (!toml.includes('main = "src/index.ts"')) throw new Error("Unexpected entry point")
  const sections = toml.replaceAll("\r\n", "\n").split(/(?=^\[)/m)
  const kept = []
  for (const section of sections) {
    if (/^\[+env\./.test(section)) break
    if (/^\[+(?:routes|placement|observability|triggers)(?:\.|\])/.test(section)) continue
    kept.push(section)
  }
  return kept.join("")
    .replace('main = "src/index.ts"', 'main = "index.js"')
    .replaceAll(/^database_id = ".*"$/gm, 'database_id = "00000000-0000-4000-8000-000000000001"')
    .replaceAll(/^id = ".*"$/gm, 'id = "00000000000000000000000000000001"')
    .replace(/^ALOOK_PUBLIC_SHARE_ORIGIN = ".*"$/m, 'ALOOK_PUBLIC_SHARE_ORIGIN = "http://localhost:8795"')
    .replace(/^ALOOK_HTML_PREVIEW_ORIGIN = ".*"$/m, 'ALOOK_HTML_PREVIEW_ORIGIN = "http://localhost:8796"')
}

function workers(output, work) {
  for (const name of services) {
    console.log("Building local worker", name)
    const source = resolve(root, "src", name)
    const destination = join(output, "src", name)
    const bundle = join(work, name)
    run(process.execPath, [resolve(root, "node_modules/wrangler/bin/wrangler.js"), "deploy",
      "--dry-run", "--outdir", bundle, "--config", join(source, "wrangler.toml")], source)
    copy(join(bundle, "index.js"), join(destination, "index.js"))
    const config = localConfig(readFileSync(join(source, "wrangler.toml"), "utf8"))
    writeFileSync(join(destination, "wrangler.toml"), "# Modified by Qunce for local use only.\n" + config)
  }
}

function driver(target, work) {
  const dest = "src/daemon/agent-driver"
  const bundle = join(work, "driver")
  run(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json",
    "--outDir", bundle, "--sourceMap", "false", "--declarationMap", "false", "--declaration", "false"], join(root, dest))
  cpSync(bundle, join(target, dest, "dist"), {
    recursive: true, filter: source => lstatSync(source).isDirectory() || source.endsWith(".js"),
  })
  writeFileSync(join(target, dest, "package.json"), JSON.stringify({ type: "module", private: true }) + "\n")
}

function webBuild(id) {
  if (!id) return staticWeb()
  if (!/^local-web-[a-zA-Z0-9]{6}$/.test(id)) throw new Error("Invalid Web build ID")
  const out = resolve(root, ".wrangler", id, "src/web/out")
  if (realpathSync(out) !== out || !["index.html", "c.html", "sign-in.html", "privacy.html", "sw.js", "version.json"]
    .every(file => existsSync(join(out, file)))) {
    throw new Error("Invalid Web export")
  }
  return out
}

export function inspect(dir) {
  let total = 0
  for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    const path = relative(dir, join(entry.parentPath, entry.name)).replaceAll("\\", "/")
    if ((!entry.isFile() && !entry.isDirectory()) ||
        /(?:^|\/)(?:\.git|\.wrangler|\.dev\.vars.*|\.env.*|\.npmrc|\.pnpm|\.playwright-cli|\.ssh)(?:\/|$)|\.(?:dpapi|log|sqlite(?:3)?|db|keys|pfx|p12|pem)$/i.test(path)) {
      throw new Error("Unexpected local data or link in distribution: " + path)
    }
    if (entry.isFile()) total++
  }
  return total
}

export async function makePackage(webId) {
  if (process.platform !== "win32" || process.arch !== "x64") throw new Error("Use a Windows x64 build host")
  const out = webBuild(webId)
  const temp = stage("release")
  const target = join(temp, "Qunce")
  console.log("Release staging", basename(temp))
  mkdirSync(target)
  copy(await build(), join(target, "Qunce.exe"))
  for (const file of ["LICENSE", "NOTICE", "scripts/predev.mjs", "scripts/qunce.mjs", "scripts/qunce-worker.env",
    "scripts/discussion/connectors.mjs", "scripts/discussion/mcp-stdio.mjs",
    "scripts/discussion/http.mjs", "scripts/discussion/rooms.mjs", "scripts/discussion/session-keys.mjs",
    "scripts/discussion/native.mjs", "scripts/discussion/gateway.mjs",
    "scripts/discussion/vault.mjs", "scripts/windows/static.mjs", "src/web/scripts/dev-zone-ingress.mjs",
    "src/web/public/qunce.svg", "src/daemon/THIRD_PARTY_NOTICES.md", "src/web/src/components/icons/THIRD_PARTY_NOTICES.md",
    "docs/qunce-integrations.md", "docs/qunce-en.md", "docs/qunce-windows.md"]) {
    copy(join(root, file), join(target, file))
  }
  const guide = readFileSync(join(root, "docs/qunce-windows.md"), "utf8")
  writeFileSync(join(target, "README.md"), guide.replace("(qunce-integrations.md)", "(docs/qunce-integrations.md)"))
  for (const migration of readdirSync(join(root, "src/web/migrations"))) {
    if (!/^[\w.-]+\.sql$/.test(migration)) throw new Error("Unexpected migration")
    const file = join("src/web/migrations", migration)
    copy(join(root, file), join(target, file))
  }
  cpSync(out, join(target, "src/web/out"), {
    recursive: true, filter: source => !source.endsWith(".map") && !lstatSync(source).isSymbolicLink(),
  })
  buildDesktop(target, temp)
  driver(target, temp)
  workers(target, temp)
  copyRuntime(target)
  writeFileSync(join(target, "qunce-release.json"), JSON.stringify({
    name: "Qunce", version, arch: "win32-x64", node: "24", upstream: "14fbe5c9db35b4c5d3bd1ab090ddd57a356006b0",
  }, null, 2) + "\n")
  run(join(target, "Qunce.exe"), ["check"], target)
  console.log("Inspected files", inspect(target))
  const archive = "Qunce-" + version + "-preview-windows-x64.zip"
  run(join(process.env.SystemRoot, "System32/tar.exe"), ["-a", "-cf", archive, "Qunce"], temp)
  const digest = createHash("sha256").update(readFileSync(join(temp, archive))).digest("hex")
  writeFileSync(join(temp, archive + ".sha256"), digest + "  " + archive + "\n")
  console.log(join(temp, archive), digest)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length > 2 && !(process.argv.length === 4 && process.argv[2] === "--web")) {
    throw new Error("Expected no option or --web local-web-XXXXXX")
  }
  await makePackage(process.argv[3])
}
