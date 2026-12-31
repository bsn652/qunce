# Qunce local preview

Launch `QunceDesktop.exe --en` for the standalone Windows window. This requires WebView2 Runtime and Node.js 24. The desktop window owns the local service. Close it after stopping active discussions. Browser cookies and the desktop profile are separate.

Qunce is an independent derivative of [Alook](https://github.com/alookai/alook/tree/14fbe5c9db35b4c5d3bd1ab090ddd57a356006b0). See the [license](../LICENSE) and [attribution](../NOTICE). This preview is unsigned, unpublished and unaffiliated with Alook.

## Run on Windows x64

Install Node.js 24 x64. Extract the complete preview ZIP to a private, writable folder. In that folder run `.\Qunce.exe --en check` and `.\Qunce.exe --en start`. The console must stay open. Press Ctrl+C to stop the server. No package installation is required for this archive.

For a **source checkout** use Node.js 24 and pnpm 10.33.0 from the repository root.

```powershell
corepack.cmd pnpm install --frozen-lockfile
node scripts/windows/build.mjs
node scripts/qunce.mjs
```

Open [local sign-in](http://localhost:3000/sign-in) after startup. Initial database migrations and compilation can take a few minutes. The launcher binds to loopback. Keep ports 3000, 3001, 8787, 8789, 8790, 8791 and 9230–9233 free. Run a single instance at a time. Avoid exposing the service to other machines. The blog, native Alook application and device daemon are separate.

## Use the preview

1. Choose **英语** in the **界面语言** menu. You can also change the language in profile settings. Your browser remembers the preference. Names, user content and model responses stay in their original language.
2. Create two local accounts in separate browser profiles with unique test passwords. These accounts have no external email verification. Add each other as friends, accept, then start a group from the contact list. Use @ in a regular group message to select a member.
3. For model collaboration open **Model discussion → Model setup guide**. Copy your local account ID. Start a second launcher with `Qunce.exe --en config`. For a source checkout, use `.\.wrangler\qunce-bin\Qunce.exe --en config`. Pick a provider, its enabled model or endpoint, and the Beijing workspace ID for Qwen. Enter the key only at the hidden console prompt. Restart Qunce.
4. Choose participants, roles, host, round limit, deadline and optional summary. The selected providers will receive the discussion text on behalf of the initiator. This may incur charges. Regular messages and files remain separate. Group writers can interrupt the current reply, redirect the next turn with @, or stop. Closing the panel leaves the task running. Stopping cannot undo a request already sent.
5. The local protocol tests use simulated responses. All real providers need separate authorization. Options 1–3 configure DeepSeek, Qwen and Zhipu GLM. Use a general API key for GLM. Options 6–10 select Kimi, MiniMax, Tencent Hunyuan, Baidu Qianfan and SiliconFlow. Option 13 calls a published Beijing Bailian app. Only use a text app with no external actions. Legacy Ark configurations remain readable. WorkBuddy, TRAE and Baidu Comate can request turns via experimental local MCP tools. Generate configuration files once with Qunce.exe connectors. Use the matching config in the client and request qunce_pair. Enter the eight digits in Model discussion within two minutes. Select the client and approve sharing. Request qunce_next and qunce_reply for each turn. Pairing ends after 30 minutes or on disconnect. Vendor sessions and proactive wake-up are unverified. The separate upstream device flow remains available in the upstream runtime.

## Optional CLI participants

To try Codex CLI (option 4) or Claude Code (option 5), run `.\Qunce.exe --en config`. Provide the exact model ID, a full local path to a trusted official `codex.exe` or `claude.exe`, and a separate billable API key. The archive contains neither program. Verify the source before enrollment. Qunce pins the program's SHA-256 digest, so you must check and enroll the program again after an update.

These experimental text sessions use a temporary home and empty working directory. They use no personal desktop sign-in. The discussion profile disables tools. A loopback relay permits one request to the configured provider and model per turn. The executable still runs as your Windows user. Never enroll an untrusted binary. Synthetic protocol tests have passed. Live CLI compatibility and provider accounts have yet to be verified.

Options 11 and 12 are experimental ACP integrations for Qoder CN CLI and CodeBuddy China. Use an official qoderclicn.exe with a dedicated China PAT, or codebuddy.exe with a dedicated China key. Each binary receives its own credential and connects directly to its vendor. Qunce requests no tools and rejects permission requests. Real versions and accounts still require testing. These are independent of the upstream Qoder SDK.

First start can take several minutes. If a local database migration fails, close other instances and database viewers, check available space and write permissions, then restart in the same folder. Keep the database and its migration records. If the error repeats, back up the data before investigating.

## Data

On Windows the launcher protects keys with the current user's DPAPI. Model records live under `%LOCALAPPDATA%\Qunce\models`. Reconfiguring the same local account and provider replaces its key. To revoke access, invalidate the key with its provider. Never put secrets in chat, the repository or command arguments.

Stop the application and back up the entire `src/web/.wrangler/qunce` directory including the service key before upgrading. Treat the database as private. Chat history has no additional encryption. The current Windows user must be able to decrypt the service key. Avoid sharing a folder that has already been run. To uninstall, close the launcher, back up needed data, remove the extracted directory and remove any unused local model records separately.
