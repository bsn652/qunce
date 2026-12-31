# 群策验证记录

## 0.4.1 桌面预览版

- 安装目录中的 `QunceDesktop.exe` 是单独的 Windows 窗口，使用 WebView2，并托管只监听本机的服务。两个独立工作区分别通过登录页中文文本、输入框、页面宽度、窗口关闭和端口释放检查。重启后实际检查了中文登录界面、独立任务窗口及单实例行为。意外结束隔离测试副本后，后台进程也退出。健康、登录、隐私页与本地隐私说明均返回 200。
- 数据复制后逐份验证 53 个文件、28 个数据库。安装版与开发版使用不同的本地数据库标识，且存在同名账号。分别保存，原工作区使用独立副本，未合并凭据或会话。原工作区包含开发阶段测试数据。两份工作区需先关闭再切换。
- 类型检查 18/18，静态检查 20/20。第一次类型检查发现组件目录过期，重新生成并检查完整性后通过。驱动精选用例 53/53，界面 10 个文件 44/44，Windows 及讨论 47/47。此处为分组回归，未重跑先前受限的全仓实机用例。
- 隔离副本使用新数据库完成 193 项迁移。通过实际登录、好友、建群、讨论接口和官方 MCP 软件开发包连接三个测试客户端。跨群访问返回 403，错误客户端配对返回冲突，群成员之间无法借用对方的连接。验证四次轮转发言含主持总结、人工插话、过期回复拒收、停止、讨论历史和断开。另用自动化浏览器检查简体中文登录、隐私、可见性、讨论、帮助、配对输入及 390 像素布局，未见页面错误或失败的网络请求。
- 本机安装的三份配置均经官方 MCP 软件开发包完成初始化、工具发现、配对码和断开。TRAE 中国版 0.228.0 的命令行工具能识别服务。百度文心快码 4.17.0 的项目配置通过扩展自带格式校验。腾讯工作助理保留现有安装，需用户在连接器内加载配置。上述测试没有调用三个厂商的真实对话，未验证登录后多轮工具调用、云端取消或计费，也未启用主动唤醒。
- 压缩包 `Qunce-0.4.1-preview-windows-x64.zip` 共 86,827,471 字节，SHA-256 为 `a0e5f140fba3e005fcc00e6d6cf973c2197cfe0542f8d336c7b574222a11dee4`。核对构建目录 12,478 个文件，抽查 566 个文本文件，未命中常见密钥特征。检查 12 个静态页面及文档链接。没有公开发布。

## Windows 本地预览版

本页按运行批次记录。多轮测试覆盖范围有交集，不能把通过数相加当成独立用例总数。测试期间没有向真实模型发送请求，没有向远端写入仓库或上传构建产物。

| 范围 | 实测结果和边界 |
| --- | --- |
| 群聊与本机讨论 | 用本机测试账号创建群聊。两个群成员均能读取讨论，未登录、群外成员和离群后的请求被拒绝。伪造的配置或过期任务操作返回冲突。桌面与 390 像素宽度下用三种模拟模型演练点名、插话、总结、刷新历史和停止。普通群消息与模型任务分开保存 |
| 模型与原生会话 | 注册表、兼容模型和驱动接口早期回归 79/79。后续含 Codex、Claude Code、受限会话和 Windows 进程测试的批次中，309 项通过、7 项跳过，1 项因无法创建文件符号链接失败。专用临时目录下进程树与缓存复测通过。未使用真实账号验证程序版本或付费接口 |
| 本机服务与打包 | 38/38 通过。含会话隔离、加密凭据、损坏保护、网关拒绝越权、模拟命令行程序、五成员交接、角色、总结、取消、超时、循环、重启和缺页响应。读取接口的瞬时失败最多重试一次，写请求不重放 |
| 接口权限 | 5 个文件 50/50 通过。覆盖本地讨论访问及本地模式禁用设备配对令牌等检查 |
| 网页 | 曾有 100 个文件 1,135/1,135 通过。扩大检查后发现原生连接测试导入了界面上下文。分离语言偏好后，连接和语言等 10 个文件 235/235 通过。后续复测详情见下文 |
| 工作流 | 用 YAML 解析了上游 11 个敏感工作流的 21 个任务，均有限定原始仓库的条件。发布、移动端及预发布相关契约测试 30/30 通过，另 78 项未选中。未触发实际发布 |

已验证 Windows 解压副本在回环地址启动，首次初始化应用 193 个数据库迁移。注册、登录、会话、私信、网页和健康检查正常。连续 24 个私信与通知读取请求均成功。使用独立浏览器检查登录、好友、本地过滤、智能体可见性、设备、我的智能体、定时任务、个人资料和模型讨论。切换英语并刷新，再切回简体中文。账号、代码、技术标识、用户和模型消息保留原文。

### 国内平台扩展与验收

0.3.0 预览包提供八个模型服务、四个本机程序和一个百炼应用入口。原方舟配置仅用于兼容。各名称、凭据类型与真实账号的验证范围见[接入记录](qunce-integrations.md)。没有向任何厂商发送对话、密钥或付费请求。

- 协议和驱动回归 4 个文件 96/96 项通过。网页中文、偏好、隐私与模型讨论 10 个文件 43/43 项通过。新增模型不会默认勾选，选定参与者和主持人后切换语言不会改变身份。
- Windows 第一轮测试中，腾讯编程助手模拟进程占用了临时目录，单项和测试组清理共两处报错。调整为先关闭协议输入，等待程序完全退出，再清理目录。随后 41/41 项通过。模拟程序检查令牌隔离、拒绝工具请求、拒绝凭据回显、取消后新建进程、异会话消息丢弃和会话复用。
- 在全新解压的副本上，用本地模拟接口和两个临时协议程序进行两轮九成员辩论。智谱首先发言，两轮共 18 次发言。主持人使用原有会话进行第 19 次发言并完成总结。没有向服务商发出请求。最终会话临时目录为空。
- 把九成员联调整合到 Windows 回归套件后重跑，42/42 项通过。全仓类型检查 18/18 项成功，其中 12 项来自缓存。静态检查 20/20 项成功，其中 14 项来自缓存。运行器仍有 Node.js 的 DEP0190 弃用提示。退出流程调整后单独重跑了驱动包类型检查，退出码为零。驱动导入边界、工作区差异格式、根许可证一致性均通过。
- 0.3.0 独立解压后一次完成 193 项迁移。健康、注册、登录、会话和私信成功。两位测试群成员读取讨论均返回 200，群外和未登录请求返回 403。桌面及 390 像素宽度下展示完整 13 项名单，配置指南中仅账号标识按原文显示。隐私页、可见性、好友、设备、我的智能体、定时任务、个人资料和切换语言的重载检查通过。两种动态效果模式下的隐私插图均未观察到文字遮挡。验收后恢复源码开发服务，原数据库完整性检查通过，健康、登录页和隐私页均返回 200。
- 安装包 `Qunce-0.3.0-preview-windows-x64.zip` 共 86,554,388 字节。校验值 `b8668aff63bfea65f6953dc7d8be85d005a8a9c56641c561b7f4a7351a8414ad`。启动器中英文自检、驱动导入和包内文档链接检查通过。检查 12,470 个文件的路径和类型，核对 15 份文件与源码一致。抽查 562 个非依赖文本文件，常见密钥特征未命中。12 份静态页面默认正文和标题检查通过。检查范围不包含所有动态页面、第三方服务及用户输入。

### 0.2.0 基线补充

- 类型检查 18/18 个任务成功，静态检查 20/20 个任务成功。之前一次全新解压在第 163 项迁移后中断，从原目录重启后完成全部 193 项。修订版新副本一次通过。迁移期间未操作实际开发数据。
- 浏览器从中文切换到英文再切回中文，缺页响应均为 404，标题、说明和返回首页均正确。登录、使用说明、帮助、下载及隐私声明默认正文和标签检查通过。隐私页插图在正常播放和减少动态效果两种系统设置下没有遮挡。强行取消所有动画的截图会把多帧内容叠在一起。
- 分组接口曾返回一次 503。随后 24 次独立读取、6 次页面加载和一次相同操作流程均通过，具体原因尚未确定。

### 修复后的定向复测

- 将语言偏好读写从 React 组件中分离后，用户实时连接和语言相关的 10 个文件 235/235 项通过。首次非浏览器批次的 213 项失败中，这一类有 156 项。还有 28 项依赖类 Unix 环境，1 项依赖公开站点社交卡片的外部表情资源。
- 对其余失败范围和中断前报错的浏览器模拟用例分批复测。第一批 571/573，发现首页静态依赖数量超限和仪表盘加载时序问题。首页分支改为按需载入，仪表盘等待真实预加载完成。第二批 140/141，剩余一项依赖操作系统默认日期格式。改用显式英语区域核对英语界面，并补充中英文日期、时长和数字测试。
- 首页测试等待异步页面返回，保留上游站点断言并增加本地首页断言。上游介绍页的徽标检查读取原文备份。头像按钮按两种语言下实际渲染的可访问名称校验。首次修复后 10 个文件 128/128 项通过。
- 解压版实测发现，网页框架可能在语言切换后重新写入静态页面标题。更新标题、简介和应用清单的同步逻辑，缺页的返回链接在本地直接导航，避免预取不存在的路由文件。增加晚到的页面信息、切换和卸载测试后，最终定向批次为 10 个文件 129/129 项通过。本机服务与打包测试再次通过 38/38 项。

### 复测命令

从仓库根部运行。使用隔离的临时测试数据，命令行测试使用模拟程序及本机回环，不需要任何服务密钥。

```powershell
corepack.cmd pnpm typecheck
corepack.cmd pnpm lint
node scripts/ci/contracts/check-agent-driver-boundaries.mjs
node --test --test-concurrency=1 scripts/discussion/*.test.mjs scripts/windows/*.test.mjs
node node_modules/vitest/vitest.mjs run --config scripts/ci/vitest.config.mts --maxWorkers=1 scripts/ci/contracts/workflow-contract.test.ts scripts/ci/contracts/native-oauth-mobile.test.ts -t "release|publish|staging|oidc|OIDC|tagging|auto-tag|desktop artifacts|workflow_dispatch"
Set-Location src/web
node node_modules/vitest/vitest.mjs run --config vitest.workspace.config.mts --maxWorkers=2 src/i18n/ src/lib/api/client.test.ts model-discussion group-dm-side-threads-ui group-dm-chrome bot-pii me-privacy-route sign-in-client user-settings global-error bot-token-usage plan-token-capacity-view service-worker-registration.dom
node node_modules/vitest/vitest.mjs run --config vitest.workspace.config.mts --maxWorkers=1 'src/app/(home)/page.test.ts' landing-bundle-isolation.test.ts bot-token-usage-chart.dom.test usage-local.dom brand-local.dom model-discussion.dom me-privacy-route.dom sign-in-client.dom src/i18n/messages.test open-artifact-sheet.dom
Set-Location ../daemon/agent-driver
node node_modules/vitest/vitest.mjs run --maxWorkers=1 registry.test.ts chat-completions sdk.test.ts discussion-profile kill-tree.test.ts adapters/codex adapters/claude
```

发布契约的移动端检查需要可执行的 `python3`。本机使用 Python 3.13.14。Windows 作业对象的磁盘缓存测试要求临时目录只有当前用户可写。无需为本项目修改系统账户或权限。

### 已知限制

- 全仓测试没有全绿。上游实机驱动测试会操作系统剪贴板，首次执行中有一次剪贴板写入后读回失败。未重复执行该项。上游另有符号链接、类 Unix 进程组和公开站点社交卡片的外部表情资源依赖。本机无法验证这些条件。
- 扩大网页测试时，首次非浏览器批次 4,848 项通过、213 项失败。浏览器模拟环境的长批次中断，仅记录已完成部分。后续按失败范围复测，不能视为全仓通过。
- 本地预览的原生参与者使用专用密钥和受限的文字会话。腾讯工作助理和豆包工作客户端尚待官方双向验证。详见[接入记录](qunce-integrations.md)和[发布清单](qunce-release.md)。

## 第一阶段历史记录

下文保留原始基线、首次运行和中文补漏的检查过程。各批次的问题与限制按当时的状态记录。

## 复现环境

- 上游 `14fbe5c9db35b4c5d3bd1ab090ddd57a356006b0`，本地分支 `dev/qunce`，Windows x64，Node.js 24.17.0，pnpm 10.33.0，Bun 1.4.4。
- 固定依赖安装使用 `corepack.cmd pnpm install --frozen-lockfile`。未修改锁文件。上游忽略的 @swc/core 安装脚本保持原策略。
- 从新克隆目录复现原版时，先执行 `node scripts/predev.mjs`、`corepack.cmd pnpm db:migrate`。Windows 原版实测使用 Node 直接启动 Next 和四个 Wrangler 本地 Worker，复用 `src/web/scripts/dev-zone-ingress.mjs`，共享状态在 `src/web/.wrangler/state`。没有启动博客或正式桌面客户端。
- 群策执行 `node scripts/qunce.mjs`。同一组回环端口，独立状态在 `src/web/.wrangler/qunce`。使用新的开发账号，避免沿用上游基线会话。不要把开发实例当成可对外开放的部署。

## 浏览器和运行时

| 项目 | 实测结果 |
| --- | --- |
| 基线 | 193 次本地迁移；`/sign-in`、`/api/health` 与 WS Worker `/health` 均为 HTTP 200；登录进入 `/c/me`，`/api/ws/user` 升级为 101 |
| 群策登录 | 默认简体中文；切到 English 再刷新，界面与选择均保持；切回中文后，用临时邮箱和随机密码在本地注册 |
| 设置 | 个人资料、外观和高级设置入口可见；在个人资料中切换语言，标题、导航与选项即时更新 |
| 协作空间 | 创建空间和默认频道，发送含英文界面关键字的中英混排消息。修复初次刷新 404 后，重启本地服务，原链接可打开且文本保持原样 |
| 群组 | 通过本机 API 为第二个临时用户注册并建立好友关系，响应为 200、201、200。在联系人菜单创建 2 人群，输入 @、选择真实成员、发送中文正文。刷新后 2/32 成员计数、创建事件和可点击提及均仍在 |
| 智能体 | 未配对设备时可见中文管理页和设备引导。未对任何已安装客户端、账号、实际模型、API 余额或本地文件操作进行联调 |

## 自动化

- 原版登录与智能体相关定向回归通过 3 个文件、89 项。上游 Vitest 按过滤条件实际选择的文件数计数。
- 群策 Web 定向回归通过 22 个文件、282 项，其中 8 项为新增 i18n 测试。包含词典完整性、占位符、同一页面草稿保持、重挂载、跨标签页与存储拒绝、系统事件。既有登录测试保留了输入校验、删除账号、OTP 焦点及自托管密码断言，更新品牌预期和密码输入步骤。
- 复现定向回归可在 `src/web` 执行以下命令。

```powershell
corepack.cmd pnpm exec vitest run --config vitest.workspace.config.mts --maxWorkers=2 src/i18n/ sign-in-client create-group-dm-dialog bot-list-view user-settings channel-header.dom create-channel-dialog create-server-dialog add-members-dialog user-bar.interaction web-notification-settings dom-sidebar dm-sidebar.dom sign-in-terms social-sign-in group-dm-chrome muted-system-event message-list-row server-rail.dom appearance-settings dev-zone-ingress web-desktop-download-prompt format-time user-bar.test dm-sidebar-cache
```

- `pnpm typecheck` 初次运行有 17/18 个任务通过，Storybook 清单因 Windows 换行符失败。重新生成并固定 LF 后，`pnpm check` 中的同一类型检查通过 18/18 个任务，其中 15 项来自缓存。Storybook 检查覆盖 749 个条目和 599 个示例。
- 测试环境另需 SQLite CLI。3.55.0 下上游 `.parameter init` 返回失败，且统计输出字段变化。改用 [SQLite 3.50.4 官方 Windows 包](https://www.sqlite.org/2025/sqlite-tools-win-x64-3500400.zip)，数据库检查 66 项通过。上游认证 Worker 的静态配置和 SVG 固定 LF 后，`pnpm --filter @alook/web test:auth` 通过 28 项。共享层通过 2,751 项。各次运行可能有交集，不合并为一次全量通过。

- 最后一次共享层串行复测使用 `pnpm --filter @alook/shared test --maxWorkers=1`。255 个文件、2,751 项通过，耗时 43.82 秒。未修改超时限制。此前并发跑全仓时，`src/shared/src/community/page.test.ts` 有一项超过 5 秒，单文件复测 6 项通过。
- Web 的 Hook 依赖告警已在 `dm-sidebar.tsx` 修复。修复后 `pnpm --filter @alook/web exec tsc --noEmit --pretty false` 通过。Web 改动范围的 56 个源文件通过 Oxlint 类型感知检查和 ESLint 单线程检查，两者均禁止警告。启动脚本、开发入口和变更范围脚本通过 `node --check`。

## 初版限制与待验收

- **全仓检查尚未全绿。** `pnpm check` 在 Web 的 Hook 告警处中止。修复后的 Web 全量 lint 在高并发下内存占用过大，手动停止后改为上述定向检查。`pnpm test` 在不同次运行中遇到 SQLite 版本、Windows 行尾和并发超时问题。已独立复测相关子套件，不能据此认定未运行到的任务通过。
- 此轮是 Web 中文 MVP。部分高级设置、底层错误、时间格式、独立认证 Worker 及原生桌面仍有英文。未验证系统凭据库存储、真实模型调用、客户端桥接、自动讨论、桌面安装、卸载或升级。未执行外部发布。

## 中文界面补漏

- 语言词典扩展到 2,292 项，分为聊天、协作空间、智能体、设置、隐私等模块。模板在界面渲染时插入参数。对话原文、账号、设备、智能体名称、文件路径和代码不参与自动翻译。
- 用全新本机测试账号在 1400 × 850 的浏览器窗口检查了 14 个页面或面板。覆盖本地过滤、智能体可见性、定时任务、我的智能体、设备、好友、个人资料、外观、高级、自动化、创建访问码、本地隐私说明、本地使用说明、订阅与账单。最终采集的页面正文除账号名外均未检出拉丁字母。只打开访问码表单，没有生成凭据或发起付款。
- 在 390 × 844 下检查隐私页。测试了英文显示和重新切回中文。修复加载组件的服务端调用后，通过回环入口重新打开 `/c/me/privacy`，响应为 HTTP 200。
- 仅本地预览在设置中展示群策本地数据和使用说明，避免把上游托管服务的政策误当作本地实例的承诺。原有服务政策页面及上游声明保留。
- 新增两项隐私页面测试，覆盖无智能体、无空间、弹出说明和用户名称保留。新增一项日程日期测试，覆盖中英文日期、相对日期和工作日。现有英文断言保留。
- 隐私相关测试 14 文件 76 项通过。扩展回归第一次发现日程日期的系统语言回退问题，修正后再次运行的 52 个文件中 533/537 项通过，剩余 4 项是账单页英文金额、日期格式的差异。恢复英文格式后，重新运行包含账单页和日程的 13 个文件，119 项全部通过。各批次有交集。
- 本轮低并发 `pnpm check` 中仓库类型检查 18/18 通过。最终 Web 源码单独执行 `tsc --noEmit --pretty false` 通过。Web 全量 Oxlint 2,868 个文件通过，0 错误、0 警告。`git diff --check` 通过。
- 静态检查通过 20/20 个任务。全仓测试阶段完成 10/24 个任务后停止。其中共享层 2,751 项、认证 28 项通过。上游 `@alook/computer-driver` 包内 127 项通过，4 项失败。三项因操作系统不允许创建符号链接（`EPERM`）失败，一项是 Windows 实机剪贴板读回失败。该测试已写入测试文本，未改系统权限或改动驱动以跳过测试。后续任务未验收。
- 最终在第一条命令的筛选条件后追加 `bot-list-machine-group bot-list-overlays message-menu bot-triggers-list-panel bot-email-trigger-fields bot-webhook-filter-fields`。复测 58 个文件、585 项全部通过，用时 265.47 秒。登录、本地过滤、可见性及 API 健康检查最终均为 HTTP 200。
- 以下命令在仓库根目录的 PowerShell 中执行，可复现扩大后的回归及后续复测。

```powershell
Set-Location src/web
node node_modules/vitest/vitest.mjs run --config vitest.workspace.config.mts --maxWorkers=2 src/i18n/ bot-pii me-privacy-route server-bot-privacy-panel confirm-dialog conversation-resolution-error-frame onboarding-tiles sign-in-client create-group-dm-dialog bot-list-view user-settings channel-header.dom create-channel-dialog create-server-dialog add-members-dialog user-bar.interaction web-notification-settings dom-sidebar dm-sidebar.dom sign-in-terms social-sign-in group-dm-chrome muted-system-event message-list-row server-rail.dom appearance-settings dev-zone-ingress web-desktop-download-prompt format-time user-bar.test dm-sidebar-cache schedule-workspace schedule-empty-catalog schedule-date machine-capacity bot-active-summary automation-settings server-settings-trust forum-view friends-page community-account-pending-frame billing-sheet machine-runtime-accounts
node node_modules/vitest/vitest.mjs run --config vitest.workspace.config.mts --maxWorkers=2 src/i18n/ schedule-date schedule-empty-catalog billing-sheet bot-active-summary machine-capacity bot-list-view bot-list-machine-group bot-list-overlays message-menu bot-triggers-list-panel bot-email-trigger-fields bot-webhook-filter-fields
```

以上验证覆盖共享工作区内的 Web 预览。未穷举真实第三方账号的授权、付费、连接设备后的动态文案、所有服务端错误、上游公开网站或原生桌面。
