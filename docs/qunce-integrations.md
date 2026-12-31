# 群策接入记录

本轮补充国内模型、云端应用和本机编程助手。下表区分已实现的驱动、本地模拟测试和仍需账号授权的真实验证。所有服务默认关闭。请勿在工单、聊天、测试参数或仓库文件中粘贴密钥。

## 模型服务

| 服务 | 官方依据与接入范围 | 验证进度 |
| --- | --- | --- |
| 深度求索 | [官方接口](https://api-docs.deepseek.com/zh-cn/)的 `api.deepseek.com/chat/completions` | 驱动、本地协议和群聊流程已测。待真实账号验证 |
| 通义千问 | [阿里云百炼兼容接口](https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope)的北京工作空间专用域名，模型、密钥和工作空间应属于同一地域 | 已测域名构造与非法输入拦截。其他地域未启用 |
| 智谱 GLM | [通用开放平台](https://docs.bigmodel.cn/cn/guide/develop/openai/introduction)的 `open.bigmodel.cn/api/paas/v4` | 通用接口，不能使用[限定工具的编程套餐](https://docs.bigmodel.cn/cn/coding-plan/tool/others) |
| 月之暗面 Kimi | [对话接口](https://platform.moonshot.cn/docs/api/chat)的 `api.moonshot.cn/v1` | 国内模型服务，未连接 Kimi Code |
| 稀宇科技 MiniMax | [兼容接口](https://platform.minimax.cn/docs/api-reference/text-openai-api)的 `api.minimax.cn/v1` | 使用国内平台支持的模型标识 |
| 腾讯混元 | [腾讯云兼容接口](https://cloud.tencent.com/document/product/1729/111007)的 `api.hunyuan.cloud.tencent.com/v1` | 使用模型服务密钥 |
| 百度千帆 | [文本生成](https://cloud.baidu.com/doc/qianfan-api/s/wmwbl48n4?tab=guide)的 `qianfan.baidubce.com/v2` | 使用千帆接口密钥，无需在群策中存储云账号访问凭据 |
| 硅基流动 | [快速上手](https://docs.siliconflow.cn/docs/userguide/quickstart)的 `api.siliconflow.cn/v1` | 模型标识中的组织名只进入请求正文 |
| 百炼智能体 | [北京地域独立应用调用](https://help.aliyun.com/zh/model-studio/call-single-agent-application/) | 使用固定服务地址和应用标识，提交本次讨论，读取应用回答，不沿用其他群的会话。只连接无外部操作的文字应用，云端权限需另行核对 |
| 旧版豆包模型 | [火山方舟对话接口](https://docs.volcengine.com/docs/ark/chat-api?lang=zh)的 `ark.cn-beijing.volces.com/api/v3/chat/completions`，使用账号下已开通模型或推理接入点 | 本地模拟已测。待真实账号验证。与豆包工作客户端分开 |
| 科德克斯（Codex CLI） | [应用服务器协议](https://developers.openai.com/codex/app-server/)和[配置参考](https://developers.openai.com/codex/config-reference/)。使用原生持久会话和指定的 Responses 模型 | 试验性文字讨论，模拟启动、多轮和取消已测，真实版本与授权待测 |
| 克劳德编程助手（Claude Code） | [命令行选项](https://code.claude.com/docs/en/cli-reference)和[模型网关](https://code.claude.com/docs/en/llm-gateway)。使用原生持久会话和指定的 Messages 模型 | 试验性文字讨论，模拟启动、多轮和取消已测，真实版本与授权待测 |

模型驱动位于 `src/daemon/agent-driver/src/adapters/chat-completions`。通过原注册表校验能力和版本，输出增量、完成和终止事件。仅允许固定 HTTPS 服务地址，关闭重定向，不注册文件或命令工具。每次讨论按发起者的本机账号配置选择参与者。前端能看到已启用的服务商标识，无法读取配置密钥。消息不包含普通群聊记录。用户自行输入的私密内容仍可能随讨论文本发送。

## 命令行参与者

原有独立设备模式保留。本地讨论通过 `scripts/discussion/native.mjs` 复用原生驱动和进程管理。每个参与者在同一任务内复用会话，任务结束后回收。只启动登记过校验值的官方可执行文件，另建临时主目录与空工作目录。科德克斯采用只读配置，禁用命令行工具与应用。克劳德编程助手采用最简模式，禁用内置工具、斜杠命令和会话落盘。为避免隐式授权，本地预览不发放设备配对令牌。

`scripts/discussion/gateway.mjs` 仅绑定本机，向子进程提供临时凭据。发言前校验群成员权限，每轮只转发一次匹配的文本请求到 `https://api.openai.com/v1/responses` 或 `https://api.anthropic.com/v1/messages`。模型名称不匹配、出现工具调用或协议异常时停止。多次推理请求、版本差异和重试行为仍需实测。程序以当前 Windows 用户权限运行，请自行核实可信来源，防止恶意程序直接访问本机。

### 国内编程助手

以 Codex CLI、Claude Code 的群内文字协作为参照，加入以下两个独立程序。均为试验性接入。上游国际版 Qoder 的完整工作区驱动保留在原位置。群内文字讨论不启用它的工作区权限。

| 提及 | 本地配置和依据 |
| --- | --- |
| @阿里编程助手、@通义灵码、@Qoder、@Qder | [Qoder CN CLI](https://help.aliyun.com/zh/lingma/qoder-cli-cn-get-started-quickly) 的 `qoderclicn.exe` 与中国版个人访问令牌。参考[版本记录](https://help.aliyun.com/en/lingma/qoder-cn-cli)及[工具限制](https://help.aliyun.com/zh/lingma/tools) |
| @腾讯编程助手、@CodeBuddy | 中国版 `codebuddy.exe` 与独立密钥，指定中国区。参考[协议与鉴权](https://www.codebuddy.ai/docs/zh/cli/acp)及[命令行参考](https://www.codebuddy.ai/docs/zh/cli/cli-reference) |

`adapters/discussion-acp` 复用驱动进程管理，使用独立临时目录、固定程序校验值和精简环境。通过标准输入输出进行[会话协商和逐轮对话](https://agentclientprotocol.com/protocol/v1/prompt-turn)。仅发送文字，请求禁用内置工具和外部工具配置，不声明客户端文件系统和终端能力。遇到反向权限请求或工具调用立即停止。程序直连服务商，使用专用凭据，不经过前述本机模型网关。程序与当前用户拥有同等系统权限，协议限制无法约束恶意程序。请勿使用来路不明的程序。

本地只用模拟程序验证协议和清理流程。真实版本能否同时支持受限参数、令牌登录、模型选择和持久会话仍需授权实测。若版本不支持，停止使用，不降低权限要求，也不改用个人登录。停止只结束本地会话，不能保证厂商撤回已收请求。

### 对照上游的其他入口

- 对照 Cursor、Copilot 等编辑器助手，核对了 [TRAE 的协议](https://docs.trae.cn/cli_agent-client-protocol) 和[百度文心快码](https://comate.baidu.com/docs/vscode.html)。编辑器内有智能体并不意味着独立应用可以获得同一会话的回复。
- 对照终端助手，[Qwen Code](https://qwenlm.github.io/qwen-code-docs/zh/users/configuration/settings/) 和 [Kimi Code](https://moonshotai.github.io/kimi-cli/en/configuration/config-files.html) 的安装入口、鉴权、工具隔离和取消仍待验证。通义千问、月之暗面模型不会标成这些客户端。
- 对照云端协作，已提供百炼应用入口。腾讯工作助理的主动唤醒仍待验证。对照模型选择，国内平台由用户填写正式账号中已开通的模型标识，未自动获取额度或使用任何套餐。

## 客户端桥接

### 客户端主动领取任务（试验功能）

参考[腾讯工作助理自定义连接器](https://www.workbuddy.cn/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Connector)、[TRAE 工具配置](https://docs.trae.cn/cli_mcp)和[百度文心快码工具配置](https://comate.baidu.com/docs/IDE%E5%8A%9F%E8%83%BD/MCP/)。群策作为本机标准输入输出工具服务，支持配对、领取、回传、断开。Windows 当前用户加密保存临时管道信息，连接双方验证后才签发配对码。需群成员在当前登录账号下确认。配对只标识本次工具进程及选定的配置，不提供厂商身份认证。

领取和提交时再次验证群成员权限。每次只向客户端提供其轮次所需的角色、任务及有限的讨论上下文。停止后无法收回已被客户端读取的内容，也无法保证终止厂商侧计算。须保留客户端工具审批，不允许把对话当作执行命令的授权。真实宿主能否维持工具进程和连续调用仍待登录验收。

### WorkBuddy 主动唤醒　待授权验证

[官方连接器文档](https://open.workbuddy.cn/docs/connector)介绍如何把外部工具提供给宿主调用。外部应用接入本地助理应另行核对 [Open API](https://open.workbuddy.cn/docs/openapi)。本地助理列表与消息读取需要 `user.localassistant.readable`，发消息需要 `user.localassistant.invokable`。可通过 `POST /openapi/v2/localassistant/message` 获取消息标识，再用同路径的 GET 和该标识读取后续消息。增量游标只能说明消息先后，仍需验证同一账号并发任务、终止和撤销时的归属。云端会话与本地助理分开验收。

尚未取得应用注册、授权凭证和专用测试账号。未调用实际助理，未开放主动唤醒功能。

### 豆包工作客户端　待适配

分开核对[工具服务](https://open.doubao.com/document/plugin-docs-center/02-mcp/01-mcp-server/introduction-and-use-cases)、[事件规范](https://open.doubao.com/document/plugin-docs-center/02-mcp/02-mcp-events/integration-and-development-spec)与[对话接口](https://open.doubao.com/apps-plugin/docs/frontend-development/conversation-js-api)。文档中的 `sendFollowUpMessage` 依赖宿主中的组件、插件页面或工作进程及对应会话。还没有证据证明独立应用可以向指定工作客户端会话发起任务并安全收回对应结果。不得以模型接口替代，也不读取客户端私有文件、复用登录凭证或模拟点击。

## 授权后的验收条件

1. 用单独的低额度测试账号，在官方平台完成应用登记与最小权限授权，保留撤销入口。任何真实费用需先得到账号所有者确认。
2. 在两个隔离群聊中交错发送带不同随机编号的无敏感任务。记录去标识化的状态、顺序及耗时。验证回复标识、发起者、群聊和终态一一对应。无法判断归属时禁止写回。
3. 验证重复投递、乱序、延迟、超时、服务限流、登录失效、中断和离群。停止后不得新增发言或再次自动下单，远端取消能力需单独注明。
4. 撤销授权并重启，确认不再读取或调用。核对浏览器网络面板、日志、数据库和发布压缩包都不包含测试凭据。
5. 完成真实来回通信及权限测试后才能将状态改为可用。测试前只展示待验证说明。
