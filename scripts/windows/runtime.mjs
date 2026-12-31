// Qunce. Copy a closed, self-contained set of runtime packages without pnpm junctions.
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import { basename, dirname, join, relative } from "node:path"
import { root } from "./build.mjs"

function dependency(dir, name) {
  if (!/^(?:@[\w.-]+\/)?[\w.-]+$/.test(name) || name.startsWith(".")) throw new Error("Invalid dependency")
  for (let cursor = dir; cursor !== dirname(cursor); cursor = dirname(cursor)) {
    const path = join(cursor, "node_modules", name)
    if (existsSync(join(path, "package.json"))) {
      const real = realpathSync(path)
      if (!relative(root, real).replaceAll("\\", "/").startsWith("node_modules/")) throw new Error("Unexpected module location")
      return real
    }
  }
}

function includeFile(file) {
  const name = basename(file)
  if (/^(node_modules|\.bin|\.git|\.cache|\.npmrc|\.env.*|\.dev\.vars.*|\.wrangler)$/i.test(name)) return false
  if (lstatSync(file).isSymbolicLink()) throw new Error("Unexpected link in dependency " + name)
  return !/\.(?:log|dpapi|sqlite|pfx|p12|tsbuildinfo)$/i.test(name)
}

export function copyRuntime(target) {
  const licenses = []
  const copied = new Map()
  const output = join(target, "node_modules")
  function visit(dir) {
    const { name, version, dependencies, optionalDependencies, license } =
      JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
    if (copied.has(name)) {
      if (copied.get(name) !== version) throw new Error("Conflicting runtime versions for " + name)
      return
    }
    if (name !== "wrangler" && !dir.replaceAll("\\", "/").endsWith("/node_modules/" + name)) {
      throw new Error("Unexpected dependency name")
    }
    copied.set(name, version)
    const destination = join(output, name)
    mkdirSync(dirname(destination), { recursive: true })
    cpSync(dir, destination, { recursive: true, filter: includeFile })
    licenses.push([name, version, typeof license === "string" ? license : "See package"].join("\t"))
    for (const dep of Object.keys({ ...dependencies, ...optionalDependencies })) {
      if (dep.startsWith("@types/") || dep === "undici-types") continue
      const found = dependency(dir, dep)
      if (found) visit(found)
      else if (!optionalDependencies?.[dep]) throw new Error("Missing runtime package " + dep)
    }
  }
  visit(dependency(root, "wrangler"))
  for (const required of ["wrangler", "miniflare", "@cloudflare/workerd-windows-64", "@esbuild/win32-x64"]) {
    if (!copied.has(required)) throw new Error("Missing platform package " + required)
  }
  writeFileSync(join(target, "RUNTIME-DEPENDENCIES.txt"),
    ["Bundled local runtime packages. Original license files are under node_modules.", "",
      "Package\tVersion\tLicense", ...licenses.sort(), ""].join("\r\n"))
  console.log("Runtime packages", copied.size)
}
