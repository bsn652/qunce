// Qunce. Local help and setup pages.
export const helpMessages = {
  "Open local workspace": "打开本地协作空间",
  "A local workspace for people and agents": "人与智能体的本地协作空间",
  "Qunce for Windows": "群策电脑版",
  "Help and support": "帮助与反馈",
  "Private development preview": "本地开发预览",
  "This independent preview has not been publicly released. Use the package built from this project. Upstream downloads cannot install or update this preview.": "群策是独立开发的预览版，暂未公开发布。请使用本项目生成的本地安装包。原项目的下载和更新服务无法安装或更新本预览版。",
  "After installing the dependencies, open the launcher and choose Start. Keep its window open while you work. Close the service before moving the project folder.": "安装项目依赖后，双击群策启动器，选择「启动」。使用期间请保持启动窗口打开。移动项目目录前，请先停止服务。",
  "To connect a computer, only use a runtime paired with this local workspace. The Windows launcher does not enable file access or command execution for models.": "如需连接电脑，请只使用与当前协作空间配对的运行环境。群策启动器不会为模型启用文件访问或命令执行权限。",
  "Check that you opened the local address shown by the launcher. If a discussion fails, verify your group membership, model access and network settings.": "请使用启动器显示的本机地址。如果讨论失败，请检查群成员资格、模型权限和网络设置。",
  "Report problems to the maintainer of this copy. Include the screen name and steps to reproduce. Remove conversation text, account details, keys and tokens from screenshots.": "请向当前版本的维护者反馈问题，注明所在页面和复现步骤。截图前请遮挡聊天内容、账号、密钥和令牌。",
  "Configure model access": "配置模型权限",
  "Open the Windows launcher, choose Configure models and enter your local account ID. Choose a provider and an enabled model. For Qwen, use a Beijing workspace.": "打开群策启动器，选择「配置模型」，输入本地账号标识。选择服务商并填写已开通的模型名称。通义千问需使用北京地域的工作空间。",
  "Enter the key only at the hidden prompt in the launcher. Restart Qunce to load it. Never paste it in a chat.": "只在启动器的隐藏输入提示下填写密钥。重启群策后生效。不要将密钥发到聊天里。",
  "Only the account that configured a model can start a discussion with it. Other members of the group can read the discussion, interrupt or stop it.": "只有配置模型的账号可以发起使用该模型的讨论。同群成员可以查看讨论、插话和停止。",
  "Model discussions have a separate history. Group members can read it. Only the current discussion is sent to the selected providers when you confirm. Stopping prevents further turns, but a provider may already have processed a request.": "模型讨论单独保存历史记录，同群成员可以查看。确认发送后，仅将本次讨论交给所选服务商。停止后不会发起下一轮，已发出的请求可能已被服务商处理。",
  "Use the Model discussion button at the top of a group to choose participants, set a limit and start a discussion. Use @ to direct a reply, or stop at any time.": "在群聊顶部点击「模型讨论」，选择参与模型并设置轮数和时限。用 @ 指定发言成员，也可以随时停止。",
  "Availability": "接入状态",
  "Select participants and a moderator": "选择参与模型和主持人",
  "Temporary identifiers are for setup only. Keep account and model credentials private.": "账号标识仅用于本地配置。请妥善保管账号和模型凭据。"
} as const
