// Qunce. Keep one logical SDK session per participant and task. Only the driver owns CLI processes.
import { createHash, randomUUID } from "node:crypto"
import { createReadStream, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs"
import { basename, dirname, join, resolve } from "node:path"
import { openGateway } from "./gateway.mjs"

async function checkedProgram(record) {
  const { command, digest, provider } = record
  const filename = provider === "qodercn" ? "qoderclicn.exe" : provider + ".exe"
  if (process.platform !== "win32" || !/^[a-z]:\\/i.test(command) || command !== resolve(command)
    || basename(command).toLowerCase() !== filename || !/^[0-9a-f]{64}$/.test(digest)
    || !lstatSync(command).isFile()) throw new Error("program")
  const resolved = realpathSync.native(command)
  if (!/^[a-z]:\\/i.test(resolved) || basename(resolved).toLowerCase() !== filename) throw new Error("program")
  const hash = createHash("sha256")
  for await (const chunk of createReadStream(resolved)) hash.update(chunk)
  if (hash.digest("hex") !== digest) throw new Error("program")
  return resolved
}

function createHome() {
  const base = resolve(process.env.LOCALAPPDATA, "Qunce", "sessions")
  mkdirSync(base, { recursive: true })
  const parent = realpathSync.native(base)
  const home = mkdtempSync(join(parent, "chat-"))
  const cwd = join(home, "empty")
  mkdirSync(cwd)
  for (const name of [".codex", ".claude", "Local", "Roaming", "Temp"]) mkdirSync(join(home, name))
  return {
    home, cwd,
    remove() {
      if (dirname(home) === parent && /^chat-[a-z0-9]{6}$/i.test(basename(home))
          && realpathSync.native(home) === home && !lstatSync(home).isSymbolicLink()) {
        rmSync(home, { recursive: true, force: true, maxRetries: 2 })
      }
    },
  }
}

async function openNative(record, gateway, { home, cwd }, command) {
  const { createBuiltinAgentDriverSdk, createDefaultAgentDriverHost } =
    await import("../../src/daemon/agent-driver/dist/host.js")
  const windows = process.env.SystemRoot
  const claude = record.provider === "claude"
  const env = {
    SystemRoot: windows, WINDIR: windows, ComSpec: join(windows, "System32", "cmd.exe"),
    PATH: join(windows, "System32") + ";" + windows, PATHEXT: ".EXE;.COM",
    USERPROFILE: home, HOME: home, TEMP: join(home, "Temp"), TMP: join(home, "Temp"),
    LOCALAPPDATA: join(home, "Local"), APPDATA: join(home, "Roaming"),
    CI: "1", NO_COLOR: "1", DISABLE_TELEMETRY: "1", DISABLE_AUTOUPDATER: "1",
  }
  if (!gateway) {
    const { createDiscussionAcp } = await import("../../src/daemon/agent-driver/dist/adapter-author.js")
    return createDiscussionAcp({ provider: record.provider, model: record.model, key: record.key, cwd, command, environment: env })
  }
  Object.assign(env, claude ? {
      CLAUDE_CONFIG_DIR: join(home, ".claude"), CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
      ANTHROPIC_API_KEY: gateway.token, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
    } : { CODEX_HOME: join(home, ".codex"), QUNCE_TURN_TOKEN: gateway.token })
  const sdk = createBuiltinAgentDriverSdk({ host: createDefaultAgentDriverHost({ environment: env }) })
  const opened = await sdk.open({
    backend: claude ? "claude" : "codex-cli",
    launch: {
      launchId: randomUUID(), workingDirectory: cwd,
      instructions: { format: "markdown", content: "", delivery: "workspace_file" },
      interactivePermissions: false, streamDeltas: false,
    },
    config: {
      command, discussionPort: gateway.port, mode: "default",
      model: { kind: "named", name: record.model }, ...(claude ? { provider: { kind: "default" } } : {}),
    },
  })
  if (!opened.ok) throw new Error("native")
  return opened.session
}

// The listener is attached before start/send. A command may settle before its receipt resolves.
function track(session, gateway, key, observe) {
  let active
  let started = false
  let ended = false
  void (async () => {
    try {
      for await (const event of session.events) {
        observe?.(event.type)
        const request = active
        if (!request || event.sessionInstanceId !== session.sessionInstanceId) continue
        const { id, reject, resolve } = request
        if (event.type === "command_accepted" && event.commandId === id) request.turn = event.turnId
        if (event.type === "turn_started" && event.commandIds.includes(id)) request.turn = event.turnId
        if (event.type === "command_failed" && event.commandId === id
          || event.type === "command_returned" && event.input.commandId === id
          || event.type === "session_failed" || event.type === "session_closed") reject(new Error("native"))
        if (!request.turn || event.turnId !== request.turn) continue
        if (event.type === "tool_started" || event.type === "input_requested") reject(new Error("tool"))
        if (event.type === "assistant_message_completed") {
          if (event.truncated || event.text.length > 16384 || event.text.includes(key)
            || event.text.includes(gateway.token)) reject(new Error("invalid"))
          else request.answer = event.text.trim()
        }
        if (event.type === "turn_completed" && event.commandIds.includes(id)) {
          if (event.result.outcome !== "success" || !request.answer) reject(new Error("incomplete"))
          else resolve(request.answer)
        }
      }
    } catch {
      // Provider diagnostics and raw output must never reach the room, logs, or UI.
    } finally {
      ended = true
      active?.reject(new Error("native"))
    }
  })()
  return async input => {
    if (active || ended || input.signal.aborted) throw new Error("native")
    const id = randomUUID()
    const turn = gateway.admit(input.signal, input.permitted)
    const completion = Promise.withResolvers()
    active = { id, ...completion }
    const abort = () => completion.reject(new Error("native"))
    input.signal.addEventListener("abort", abort, { once: true })
    try {
      const message = { id, kind: "user", text: input.system + "\n\n" + input.text }
      const receipt = started ? session.send(message) : session.start(message)
      started = true
      void receipt.then(value => {
        observe?.(value.status)
        if (!["accepted", "queued"].includes(value.status) || value.commandId !== id) abort()
      }, abort)
      const result = await completion.promise
      if (turn.error || !turn.used || !turn.delivered) throw new Error("native")
      return result
    } catch (error) {
      const safe = ["native", "invalid", "incomplete", "tool"].includes(error?.message) ? error.message : "native"
      throw new Error(turn.error ?? safe)
    } finally {
      active = undefined
      input.signal.removeEventListener("abort", abort)
      turn.release()
    }
  }
}

export function nativeParticipant(record, { verify = checkedProgram, broker = openGateway, launch = openNative, observe } = {}) {
  const acp = ["qodercn", "codebuddy"].includes(record.provider)
  if ((!acp && !["codex", "claude"].includes(record.provider)) || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(record.model)
    || !/^[!-~]{8,512}$/.test(record.key)) throw new Error("configuration")
  return {
    createSession() {
      let session, gateway, scratch, answer
      let closed = false
      let tail = Promise.resolve()
      async function release() {
        const previous = session
        session = undefined
        answer = undefined
        await gateway?.close()
        gateway = undefined
        if (previous && acp) {
          try { await previous.close() }
          catch { closed = true; throw new Error("native") }
        }
        else if (previous) {
          await previous.stop({ reason: "owner_request", forceAfterMs: 1500 })
          const result = await previous.closed
          observe?.(result.outcome + "/" + result.cleanup.status)
        }
        scratch?.remove()
        scratch = undefined
      }
      async function reply(input) {
        try {
          if (closed || input.signal.aborted) throw new Error("native")
          if (!answer) {
            const path = await verify(record).catch(() => { throw new Error("program") })
            if (closed || input.signal.aborted) throw new Error("native")
            scratch = createHome()
            if (!acp) gateway = await broker(record)
            session = await launch(record, gateway, scratch, path)
            answer = acp ? session.reply : track(session, gateway, record.key, observe)
          }
          if (closed || input.signal.aborted) throw new Error("native")
          return await answer(input)
        } catch (error) {
          await release()
          throw error
        }
      }
      return {
        reply(input) {
          const result = tail.then(() => reply(input))
          tail = result.catch(() => {})
          return result
        },
        close() {
          closed = true
          return tail.then(release)
        },
      }
    },
  }
}
