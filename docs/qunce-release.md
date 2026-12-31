# 群策发布前清单

打包桌面版前从[微软官方软件包](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3405.78)下载原版 nupkg，将环境变量 `QUNCE_WEBVIEW_PACKAGE` 指向下载文件。打包脚本校验固定的 SHA-256 并复制运行组件和许可文件。用 `QunceDesktop.exe --verify` 在独立浏览器配置中验证中文登录界面与关闭行为。建议在空白副本中执行，此命令会实际启动本地服务。

本次产物为独立的 Windows x64 本地预览包。清单用于维护者复核，勾选完成也不会触发上传、签名、推送或公开发布。

## 代码、来源和数据

- [ ] 确认目标仓库、分支、可见范围、版本和维护者。获得仓库所有者的明确确认后再进行任何外部写入。
- [ ] 对照 [Alook 上游版本](https://github.com/alookai/alook/tree/14fbe5c9db35b4c5d3bd1ab090ddd57a356006b0) 核对变更记录。保留 `LICENSE`、版权声明、`NOTICE`、上游 README 备份及第三方声明，复核打包的各依赖许可。
- [ ] 核对项目图标、名称、帮助、域名和安装位置。上游内部命名保留用于兼容。正式版需独立配置应用标识、更新源、签名和反馈渠道。
- [ ] 运行 `git status --short` 和 `git diff --check`。检查拟提交的新增文件与改动，排除 `.wrangler`、`.env*`、`.dev.vars*`、`*.dpapi`、数据库、日志、浏览器状态、私钥、令牌、个人截图及已运行的程序目录。
- [ ] 上游自动打标签、桌面和移动发布、软件包发布、清单同步、站点索引与预发布环境任务已限定在原上游仓库运行。首次推送前再次审核全部工作流、默认权限和环境变量。不要复用上游凭据、资源标识或软件包名发布。

## 本机验证

- [ ] 固定依赖、运行类型检查、静态检查、讨论与打包测试。核对[验证记录](qunce-qa.md)中的未通过和未运行项。使用独立测试机补跑上游全量测试，确保符号链接权限、SQLite 工具和隔离的剪贴板环境满足要求。
- [ ] 两个全新本地账号互加好友、建群、提及、退出与恢复。检查简体中文显示、刷新、英语切换、窄屏显示、键盘操作和隐私页。输入内容应保持原文。
- [ ] 验证多参与者轮换、自由讨论、主持人、插话、迟到输出、总结、超时、轮次上限、重复保护和操作权限。区分模拟结果与[真实授权验证](qunce-integrations.md)。没有完成双向验证的客户端仍须标记待适配。
- [ ] 确认仅绑定本地回环。检查浏览器响应、日志、进程参数和包内容中没有密钥。记录服务关闭、备份、升级、凭据撤销及错误恢复结果。

## 构建与交付

从干净的源码副本构建，在独立空目录验证。以下 PowerShell 示例不会上传文件。

```powershell
corepack.cmd pnpm install --frozen-lockfile
corepack.cmd pnpm typecheck
corepack.cmd pnpm lint
node --test --test-concurrency=1 scripts/discussion/*.test.mjs scripts/windows/*.test.mjs
node scripts/windows/package.mjs
```

在脚本输出的本次 `release-*` 目录，按照实际版本替换文件名。以独立可信渠道取得的校验值为准。

```powershell
$zip = Get-Item -LiteralPath .\Qunce-0.2.0-preview-windows-x64.zip
$expected = (Get-Content -LiteralPath ($zip.FullName + '.sha256') -Raw).Split(' ')[0]
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $zip.FullName).Hash -ne $expected) {
    throw '文件校验失败，请停止使用'
}
$test = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ('Qunce-' + [guid]::NewGuid()))
tar.exe -xf $zip.FullName -C $test.FullName
if ($LASTEXITCODE) { throw '解压失败' }
Set-Location -LiteralPath (Join-Path $test.FullName 'Qunce')
.\Qunce.exe check
.\Qunce.exe --en check
.\Qunce.exe start
```

- [ ] 核对 `Qunce.exe`、中英文说明、许可、`RUNTIME-DEPENDENCIES.txt`、静态资源、数据库迁移与本地运行时完整。按[安装说明](qunce-windows.md)验证首次启动、浏览器登录、健康检查、重启、恢复备份和卸载。
- [ ] 正式分发前核实各依赖的再分发许可、第三方标识、签名、校验值分发渠道和已知限制。未签名包只能明确标作预览。校验值可检测文件变化，无法独立证明发布者身份。
- [ ] 交付时使用原始 ZIP 和对应校验文件，禁止重新压缩已运行的解压目录。记录版本、来源提交、测试结果、回滚方式和授权范围。
