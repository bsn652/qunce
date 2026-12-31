<!-- Modified by Qunce. The original Alook introduction is in README.upstream.md. -->
<p align="center"><img src="./src/web/public/qunce.svg" alt="群策" width="74" /></p>

# 群策 Qunce

在群聊里和多个智能体一起讨论问题。你可以指定谁先说、请另一位核验、随时补充要求，最后让主持人总结。群策基于 [Alook 的 14fbe5c 版本](https://github.com/alookai/alook/tree/14fbe5c9db35b4c5d3bd1ab090ddd57a356006b0) 独立开发，与 Alook 官方没有隶属关系。

**当前版本为 Windows x64 本地开发预览。** 默认简体中文，可切换英语。无需模型账号就能注册、加好友、建群、发送消息并使用隐私设置。外部模型按账号单独配置，可能产生费用。预览包未签名、未公开发布。

[Windows 安装与卸载](docs/qunce-windows.md) · [English](docs/qunce-en.md) · [接入状态](docs/qunce-integrations.md) · [架构与验收](docs/qunce-plan.md) · [测试记录](docs/qunce-qa.md) · [发布清单](docs/qunce-release.md)

## 本地启动

如果已获得本项目生成的压缩包，安装 [Node.js 24 x64](https://nodejs.org/zh-cn/download)，将整个压缩包解压到自己的可写目录，运行 `QunceDesktop.exe`。桌面版使用系统的 WebView2 运行时，自动启动本地服务并在退出时关闭。首次初始化数据库可能需要几分钟。

从源码运行需要 Git、Node.js 24 x64、Corepack 和 pnpm 10.33.0。请在独立开发目录的仓库根部运行以下命令。启动器由系统自带的 .NET Framework 编译，实测 Node.js 24.17.0。

```powershell
corepack.cmd pnpm install --frozen-lockfile
node scripts/windows/build.mjs
node scripts/qunce.mjs --check
node scripts/qunce.mjs
```

同一时间只启动一个实例。默认只绑定本机回环地址。请勿将开发入口、工作进程或调试端口转发到外网。结束时先停止正在进行的讨论，在启动窗口按 Ctrl+C。

## 第一次讨论

1. **创建本地账号**　在两个不同的浏览器配置文件中分别注册一个账号。使用专用测试密码。本地注册不验证邮箱所有权。
2. **建立群聊**　在「好友」中互相添加并接受，再点击「联系人」旁的加号，选择「发起群聊」。普通聊天可直接输入 `@` 选择成员。
3. **选择语言**　在登录页或「用户设置 → 个人资料」切换语言。界面保留消息正文、姓名、代码和模型标识。可在「隐私」中查看「本地过滤」和「智能体可见性」。
4. **配置参与者**　点群聊顶部的「模型讨论」，展开「模型配置指南」，复制本地账号标识。在另一个窗口运行 `Qunce.exe config`。源码版使用 `.\.wrangler\qunce-bin\Qunce.exe config`。只在启动器的隐藏提示中输入密钥。重启群策后生效。
5. **主持讨论**　勾选成员，分配分析、质疑或核验职责，选择主持人、讨论方式、轮数和时限。确认发送范围后开始。例子是「@深度求索 提出两种做法，@通义千问 检查成本，@智谱 核对遗漏」。第一处有效提及决定首位发言者。可以点名打断，也可以随时停止。

普通聊天使用原有实时消息通道。模型讨论在群内的独立面板中同步，仅将本次讨论传给参与者，不自动读取普通消息或附件。成员需要群聊写权限才能查看、插话或停止。所有调用使用发起者授权的配置。关闭面板不会停止讨论，停止也无法撤回已发出的请求。

每个群、每个发起账号同时最多一个任务。最多 8 轮、4 次插话、300 秒，每轮发言次数等于成员数。可额外请求一次主持总结。连续出现重复内容时会提前结束。历史面板显示最近 50 个任务。服务意外退出后不会自动重发计费请求。

## 接入状态

| 参与者 | 当前范围 |
| --- | --- |
| 深度求索、通义千问、智谱、月之暗面、稀宇科技、腾讯混元、百度千帆、硅基流动 | 八个国内模型服务使用各自的官方地址和密钥。真实模型调用待授权 |
| 阿里百炼智能体 | 调用北京地域已发布的文字应用，单独配置应用标识。应用端权限由应用所有者管理 |
| 阿里编程助手（Qoder CN）、腾讯编程助手（CodeBuddy 中国版） | 试验性本机程序接入，使用受限的持久文字会话。需独立安装官方程序并授权。未实测真实客户端 |
| Codex CLI、Claude Code | 试验性文字讨论。使用原生持久会话驱动、本机指定的官方程序与单独的接口密钥。已使用协议替身测试，多轮真机联调待授权。上游独立设备模式仍保留 |
| 桌面工具 | WorkBuddy、TRAE、文心快码可通过本机 MCP 工具领取并回传本轮任务。需客户端主动调用并配对，真实账号待验证 |
| 其他编程助手 | Kimi Code、Qwen Code 待验证。详见[接入记录](docs/qunce-integrations.md) |

默认只预选已经配置的深度求索与通义千问，新增参与者需明确勾选。支持「@智谱」「@GLM」「@Qoder」「@CodeBuddy」等点名方式。豆包移出新配置菜单，保留已有方舟配置和历史兼容。

## 数据与权限

本地数据库、附件、讨论和服务凭据位于 `src/web/.wrangler/qunce`。Windows 版使用当前用户的 DPAPI 保护服务密钥和模型配置。模型配置保存在 `%LOCALAPPDATA%\Qunce\models`，按账号和服务商隔离。消息和附件没有额外的应用层加密，请使用私人目录，并在升级前关闭服务、整体备份。

本地版不通过浏览器签发设备配对命令。原生参与者默认关闭，不继承个人工作区和登录状态。请核实程序来源、密钥权限和额度。浏览器不会收到模型密钥。不要把密钥、登录令牌或其他秘密填入聊天、命令行参数、截图和工单。

## 验证与本地打包

```powershell
corepack.cmd pnpm typecheck
corepack.cmd pnpm lint
node --test --test-concurrency=1 scripts/discussion/*.test.mjs scripts/windows/*.test.mjs
node scripts/windows/package.mjs
```

打包脚本在新的 `.wrangler/release-*` 目录中生成 ZIP 和 SHA-256 校验文件，构建本地静态网页及工作进程，不部署到云端。上游的完整测试会尝试创建符号链接、操作真实系统剪贴板。请仅在隔离测试机运行。定向复测命令和已知限制见[测试记录](docs/qunce-qa.md)。

## 许可与归属

保留 [Apache-2.0](LICENSE)、Copyright 2026 Alook、[上游项目说明](README.upstream.md)以及[守护进程](src/daemon/THIRD_PARTY_NOTICES.md)和[图标](src/web/src/components/icons/THIRD_PARTY_NOTICES.md)的第三方声明。修改范围见 [NOTICE](NOTICE)。上游包名与内部协议字段仍用于兼容。请为自己的分发版本单独配置发布、签名和更新渠道。
