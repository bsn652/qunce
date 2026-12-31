// Qunce desktop build. The official WebView2 SDK is pinned and never executed by an installer.
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { copyFileSync, mkdirSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { output, root } from "./build.mjs"

export function buildDesktop(target, staging) {
  const archive = process.env.QUNCE_WEBVIEW_PACKAGE
  if (!archive || createHash("sha256").update(readFileSync(archive)).digest("hex") !==
    "d035807b2aaba871e8c014759626f566e96934e6ce6f0587056ee81d5228c373") {
    throw new Error("请设置 QUNCE_WEBVIEW_PACKAGE，指向原版 Microsoft.Web.WebView2 1.0.3405.78 安装包。")
  }
  const sdk = join(staging, "webview2")
  mkdirSync(sdk)
  function run(program, args) {
    const result = spawnSync(join(process.env.SystemRoot, program), args, { windowsHide: true, stdio: "inherit" })
    if (result.status !== 0) throw new Error("桌面组件构建失败。")
  }
  run("System32/tar.exe", ["-xf", resolve(archive), "-C", sdk])
  const references = ["Core", "WinForms"].map(name => "Microsoft.Web.WebView2." + name + ".dll")
  for (const file of references) copyFileSync(join(sdk, "lib/net462", file), join(target, file))
  copyFileSync(join(sdk, "runtimes/win-x64/native/WebView2Loader.dll"), join(target, "WebView2Loader.dll"))
  for (const file of ["LICENSE.txt", "NOTICE.txt"]) copyFileSync(join(sdk, file), join(target, "docs/WebView2-" + file))
  run("Microsoft.NET/Framework64/v4.0.30319/csc.exe", [
    "/nologo", "/utf8output", "/target:winexe", "/platform:x64", "/optimize+", "/codepage:65001", "/warnaserror+",
    ...references.map(name => "/reference:" + join(target, name)),
    "/win32icon:" + join(output, "qunce.ico"), "/out:" + join(target, "QunceDesktop.exe"),
    join(root, "scripts/windows/Desktop.cs"),
  ])
}
