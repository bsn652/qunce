// Qunce. Text-only ACP extension, separate from the full workspace Qoder SDK driver.
import { spawnAgentProcess, killProcessTree } from "../../internal/kill-tree.js";

interface Options {
  provider: "qodercn" | "codebuddy";
  command: string;
  model: string;
  key: string;
  cwd: string;
  environment: NodeJS.ProcessEnv;
}
interface Request {
  system: string;
  text: string;
  permitted: () => Promise<boolean>;
  signal: AbortSignal;
}

type ObjectValue = Record<string, unknown>;
function record(value: unknown): ObjectValue {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid");
  return value as ObjectValue;
}

export function createDiscussionAcp(options: Options) {
  const { provider, key, command, cwd, model } = options;
  if (!["qodercn", "codebuddy"].includes(provider) || !/^[!-~]{8,512}$/.test(key)
      || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(model)) throw new Error("configuration");
  const auth = provider === "qodercn" ? { QODERCN_PERSONAL_ACCESS_TOKEN: key }
    : { CODEBUDDY_API_KEY: key, CODEBUDDY_INTERNET_ENVIRONMENT: "internal" };
  const args = ["--acp", "--model", model, "--strict-mcp-config", "--tools", ""];
  const child = spawnAgentProcess(command, args, {
    cwd, env: { ...options.environment, ...auth }, windowsCache: "Qunce",
  });
  const exited = new Promise<void>(resolve => child.once("close", () => resolve()));
  async function releaseProcess() {
    // End the protocol first, including any Windows stdin bridge still connecting.
    child.stdin?.end();
    if (child.pid && child.exitCode === null && child.signalCode === null) {
      await Promise.race([exited, new Promise<void>(resolve => setTimeout(resolve, 750))]);
      if (child.exitCode === null && child.signalCode === null) {
        await killProcessTree(child.pid, { graceMs: 400 });
      }
    }
    await exited;
  }
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let buffer = "", output = "", session = "";
  let seq = 0, received = 0;
  let closed = false, busy = false, cleanup: Promise<void> | undefined;
  let pending: { id: number; method: string; resolve: (value: ObjectValue) => void; reject: (error: Error) => void } | undefined;

  function shutdown(reason = "native") {
    if (closed) return;
    closed = true;
    pending?.reject(new Error(reason));
    pending = undefined;
    output = buffer = "";
    cleanup = releaseProcess();
    void cleanup.catch(() => {});
  }
  function call(method: string, params: ObjectValue) {
    return new Promise<ObjectValue>((resolve, reject) => {
      if (closed || pending || !child.stdin?.writable) return reject(new Error("native"));
      const id = ++seq;
      pending = { id, method, resolve, reject };
      const data = JSON.stringify({ jsonrpc: "2.0", id, method, params });
      if (data.includes(key)) return shutdown("invalid");
      child.stdin.write(data + "\n", err => { if (err) shutdown(); });
    });
  }
  function packet(message: ObjectValue) {
    if (message.jsonrpc !== "2.0") return shutdown("invalid");
    // The client offers no filesystem, terminal, permission or extension methods.
    if ("method" in message) {
      if ("id" in message) return shutdown("tool");
      if (message.method !== "session/update") return;
      const params = record(message.params);
      if (!session || params.sessionId !== session) return;
      const update = record(params.update);
      if (update.sessionUpdate === "tool_call" || update.sessionUpdate === "tool_call_update") return shutdown("tool");
      if (update.sessionUpdate !== "agent_message_chunk" || pending?.method !== "session/prompt") return;
      const content = record(update.content);
      if (content.type !== "text" || typeof content.text !== "string") return shutdown("invalid");
      output += content.text;
      if (output.length > 16384 || output.includes(key)) shutdown("invalid");
      return;
    }
    if (!pending || message.id !== pending.id) return;
    if ("error" in message) return shutdown();
    const result = record(message.result);
    const request = pending;
    pending = undefined;
    request.resolve(result);
  }
  child.once("error", () => shutdown());
  child.once("exit", () => shutdown());
  child.stdin?.on("error", () => shutdown());
  child.stderr?.on("error", () => shutdown());
  child.stderr?.resume();
  child.stdout?.on("error", () => shutdown());
  child.stdout?.on("end", () => shutdown());
  child.stdout?.on("data", (chunk: Buffer) => {
    if (closed) return;
    received += chunk.length;
    if (received > 1048576) return shutdown("invalid");
    try {
      const lines = (buffer + decoder.decode(chunk, { stream: true })).split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (closed) break;
        if (line.trim()) packet(record(JSON.parse(line)));
      }
    } catch { shutdown("invalid"); }
  });
  return {
    async reply(input: Request) {
      if (busy || closed || input.signal.aborted) throw new Error("native");
      busy = true;
      received = 0;
      output = "";
      // An interrupted process cannot emit into its replacement session.
      const abort = () => shutdown();
      input.signal.addEventListener("abort", abort, { once: true });
      try {
        if (!session) {
          const init = await call("initialize", { protocolVersion: 1, clientCapabilities: {} });
          if (init.protocolVersion !== 1) throw new Error("native");
          const created = await call("session/new", { cwd, mcpServers: [] });
          if (typeof created.sessionId !== "string" || !created.sessionId || created.sessionId.length > 256) {
            throw new Error("native");
          }
          session = created.sessionId;
        }
        if (!await input.permitted()) throw new Error("access");
        const end = await call("session/prompt", {
          sessionId: session, prompt: [{ type: "text", text: input.system + "\n\n" + input.text }],
        });
        if (closed || input.signal.aborted || end.stopReason !== "end_turn" || !output.trim()) throw new Error("incomplete");
        return output.trim();
      } finally {
        input.signal.removeEventListener("abort", abort);
        busy = false;
      }
    },
    async close() {
      shutdown();
      await cleanup;
    },
  };
}
