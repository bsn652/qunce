// Qunce Windows preview. Build with the .NET Framework compiler shipped with Windows.
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"

export const root = fileURLToPath(new URL("../../", import.meta.url))
export const output = resolve(root, ".wrangler/qunce-bin")

export function compile(file, { test = false, protocolTest = false, icon } = {}) {
  if (process.platform !== "win32") throw new Error("此构建需要 Windows 和 .NET Framework。")
  const compiler = ["Framework64", "Framework"]
    .map(dir => resolve(process.env.SystemRoot, "Microsoft.NET", dir, "v4.0.30319/csc.exe")).find(path => existsSync(path))
  if (!compiler) throw new Error("找不到系统的 .NET Framework 编译器。")
  const result = spawnSync(compiler, [
    "/nologo", "/codepage:65001", "/utf8output", "/optimize+", "/warnaserror+",
    "/reference:System.Security.dll", "/reference:System.Web.Extensions.dll",
    "/target:exe", "/out:" + file, ...(icon ? ["/win32icon:" + icon] : []),
    resolve(root, protocolTest ? "scripts/windows/NativeFixture.test.cs" : "scripts/windows/Qunce.cs"),
    ...(test ? ["/main:Qunce.StoreTest", resolve(root, "scripts/windows/ModelStore.test.cs")] : []),
  ], { cwd: root, windowsHide: true, stdio: "inherit" })
  if (result.status !== 0) throw new Error("无法编译本地启动器。")
}

// Rasterize the project's own SVG at common taskbar sizes and wrap PNG frames as ICO.
export async function build() {
  mkdirSync(output, { recursive: true })
  const sharp = createRequire(resolve(root, "src/web/node_modules/next/package.json"))("sharp")
  const sizes = [16, 32, 48, 64, 128, 256]
  const frames = await Promise.all(sizes.map(size => sharp(resolve(root, "src/web/public/qunce.svg"),
    { density: 288 }).resize(size, size).png().toBuffer()))
  const table = Buffer.alloc(6 + sizes.length * 16)
  table.writeUInt16LE(1, 2)
  table.writeUInt16LE(sizes.length, 4)
  let offset = table.length
  frames.forEach((frame, i) => {
    const base = 6 + i * 16
    table[base] = table[base + 1] = sizes[i] & 255
    table.writeUInt16LE(1, base + 4)
    table.writeUInt16LE(32, base + 6)
    table.writeUInt32LE(frame.length, base + 8)
    table.writeUInt32LE(offset, base + 12)
    offset += frame.length
  })
  const icon = resolve(output, "qunce.ico")
  writeFileSync(icon, Buffer.concat([table, ...frames]))
  const file = resolve(output, "Qunce.exe")
  compile(file, { icon })
  return file
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(await build())
}
