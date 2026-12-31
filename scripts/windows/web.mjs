// Qunce Windows distribution. Compile the real Web app in an isolated staging folder.
import { spawnSync } from "node:child_process"
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from "node:fs"
import { randomUUID } from "node:crypto"
import { basename, dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { root } from "./build.mjs"

export function buildEnvironment() {
  const env = {
    NEXT_PUBLIC_QUNCE_LOCAL: "1",
    NEXT_TELEMETRY_DISABLED: "1",
    TURBO_TELEMETRY_DISABLED: "1",
    WRANGLER_SEND_METRICS: "false",
    WRANGLER_WRITE_LOGS: "false",
    WRANGLER_LOG_SANITIZE: "true",
    WRANGLER_HIDE_BANNER: "true",
    CI: "1", RAYON_NUM_THREADS: "2",
  }
  for (const name of ["PATH", "SystemRoot", "ComSpec", "PATHEXT", "TEMP", "TMP", "TMPDIR", "HOME",
    "USERPROFILE", "LOCALAPPDATA", "APPDATA", "ProgramFiles", "LANG", "USERNAME", "USER"]) {
    if (process.env[name]) env[name] = process.env[name]
  }
  return env
}

export function stage(prefix) {
  const parent = resolve(root, ".wrangler")
  mkdirSync(parent, { recursive: true })
  return mkdtempSync(join(parent, prefix + "-"))
}

export function staticWeb() {
  const base = stage("local-web")
  const source = resolve(root, "src/web")
  const work = join(base, "src/web")
  const targets = ["(auth)", "(home)", "c", "privacy", "terms", "download", "contact", "fonts"]
  const include = file => {
    const name = relative(source, file).replaceAll("\\", "/")
    if (/(?:^|\/)(?:test|test-runtime|node_modules|\.next|\.wrangler|\.env[^/]*|\.dev\.vars)(?:\/|$)/.test(name)) return false
    if (/\.(?:test|spec|stories)\.[cm]?[jt]sx?$/.test(name) || name === "src/app/favicon.ico") return false
    const route = /^src\/app\/([^/]+)/.exec(name)
    if (route && !targets.includes(route[1]) && !/\.(?:tsx?|css)$/.test(route[1])) return false
    return true
  }
  mkdirSync(work, { recursive: true })
  mkdirSync(join(base, "src/daemon"), { recursive: true })
  copyFileSync(resolve(root, "src/daemon/package.json"), join(base, "src/daemon/package.json"))
  for (const file of ["src", "package.json", "tsconfig.json", "postcss.config.mjs", "cloudflare-env.d.ts",
    "public/qunce.svg", "public/qunce.webmanifest", "public/qunce.en.webmanifest", "public/providers", "public/fonts"]) {
    const dest = join(work, file)
    mkdirSync(dirname(dest), { recursive: true })
    cpSync(join(source, file), dest, { recursive: true, filter: include })
  }
  // Keep pnpm links local to the build machine. Never distribute these junctions.
  symlinkSync(join(source, "node_modules"), join(work, "node_modules"), "junction")
  const config = readFileSync(join(source, "next.config.ts"), "utf8")
    .replace('root: path.resolve(__dirname, "../..")', "root: " + JSON.stringify(resolve(root)))
    .replace("experimental: {", "experimental: { cpus: 1,")
  writeFileSync(join(work, "next.config.ts"), config)
  const next = resolve(source, "node_modules/next/dist/bin/next")
  console.log("Web build", basename(base))
  const result = spawnSync(process.execPath, [next, "build"], {
    cwd: work, windowsHide: true, stdio: "inherit", timeout: 1200000,
    env: {
      ...buildEnvironment(), NODE_ENV: "production", ALOOK_WEB_BUILD_ID: randomUUID(),
      // Type checking runs separately against the source workspace.
      ALOOK_CI_SKIP_NEXT_TYPECHECK: "1",
    },
  })
  const out = join(work, "out")
  if (result.status !== 0 || !existsSync(out)) throw new Error("Web build failed")
  for (const page of ["index", "sign-in", "c", "terms", "privacy", "contact", "download"]) {
    if (!existsSync(join(out, page + ".html"))) throw new Error("Missing static page " + page)
  }
  if (readdirSync(out).some(name => /^\.(?:env|dev|wrangler)/.test(name))) throw new Error("Unexpected runtime configuration")
  const staged = spawnSync(process.execPath, [
    join(source, "node_modules/tsx/dist/cli.mjs"), join(root, "scripts/windows/stage.mts"), basename(base),
  ], {
    cwd: root, windowsHide: true, stdio: "inherit", timeout: 120000,
    env: { ...buildEnvironment(), NODE_ENV: "production" },
  })
  if (staged.status !== 0 || !existsSync(join(out, "sw.js")) || !existsSync(join(out, "version.json"))) {
    throw new Error("Unable to stage local Web assets")
  }
  return out
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(staticWeb())
