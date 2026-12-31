// Qunce local model integration. Apache-2.0.
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { EventEmitter } from "node:events";
import type { BackendTypeSpec } from "../../contract.js";
import type { AdapterEvent, BackendAdapter, RuntimeLane } from "../../internal/adapter.js";
import { createAgentDriverRegistry, assertAdapterCompatibility } from "../../registry.js";

export type ChatProvider = "deepseek" | "qwen" | "ark" | "glm" | "kimi" | "minimax" | "hunyuan" | "qianfan" | "siliconflow" | "bailian";
export interface ChatCredential {
  provider: ChatProvider;
  model: string;
  workspace?: string;
  key: string;
}

function endpoint({ provider, workspace, key, model }: ChatCredential) {
  const validModel = provider === "siliconflow"
    ? /^[A-Za-z0-9][A-Za-z0-9._:-]{0,62}(?:\/[A-Za-z0-9][A-Za-z0-9._:-]{0,63})?$/.test(model)
    : /^[a-zA-Z0-9._:-]{1,128}$/.test(model);
  if (!validModel || !/^[!-~]{8,512}$/.test(key)) throw new Error("configuration");
  switch (provider) {
    case "deepseek": return "https://api.deepseek.com/chat/completions";
    case "bailian":
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(model) || model.includes(key)) throw new Error("configuration");
      return "https://dashscope.aliyuncs.com/api/v1/apps/" + model + "/completion";
    case "glm": return "https://open.bigmodel.cn/api/paas/v4/chat/completions";
    case "kimi": return "https://api.moonshot.cn/v1/chat/completions";
    case "minimax": return "https://api.minimax.cn/v1/chat/completions";
    case "hunyuan": return "https://api.hunyuan.cloud.tencent.com/v1/chat/completions";
    case "qianfan": return "https://qianfan.baidubce.com/v2/chat/completions";
    case "siliconflow": return "https://api.siliconflow.cn/v1/chat/completions";
    case "ark": return "https://ark.cn-beijing.volces.com/api/v3/chat/completions";
    case "qwen":
      if (!workspace || !/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/.test(workspace)) throw new Error("configuration");
      return "https://" + workspace + ".cn-beijing.maas.aliyuncs.com/compatible-mode/v1/chat/completions";
    default: throw new Error("configuration");
  }
}

class ChatFailure extends Error {}

type Chunk = {
  output?: { text?: string; finish_reason?: string };
  code?: string;
  error?: unknown;
  choices?: { finish_reason?: string; delta?: { content?: string }; message?: { content?: string } }[];
};

async function readReply(response: Response, key: string, signal: AbortSignal, emit: (text: string) => void, application: boolean) {
  if (!response.body) throw new ChatFailure("invalid");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const streaming = response.headers.get("content-type")?.includes("text/event-stream");
  let buffer = "", reply = "", finished = false, bytes = 0, emitted = 0;
  function accept(data: string) {
    if (data === "[DONE]") { finished = true; return; }
    const chunk = JSON.parse(data) as Chunk;
    if (chunk.error || chunk.code) throw new ChatFailure("invalid");
    if (application) {
      if (streaming || typeof chunk.output?.text !== "string") throw new ChatFailure("invalid");
      chunk.choices = [{ message: { content: chunk.output.text }, finish_reason: chunk.output.finish_reason }];
    }
    if (!Array.isArray(chunk.choices)) throw new ChatFailure("invalid");
    const choice = chunk.choices[0];
    if (!choice) return;
    if (choice.finish_reason && choice.finish_reason !== "stop") throw new ChatFailure("incomplete");
    const delta = streaming ? choice.delta?.content : choice.message?.content;
    if (delta == null) return;
    if (typeof delta !== "string" || reply.length + delta.length > 16_384) throw new ChatFailure("invalid");
    reply += delta;
    // Hold a suffix so even a key reflected across SSE frames never becomes visible.
    if (reply.includes(key)) throw new ChatFailure("invalid");
    const safe = Math.max(0, reply.length - key.length + 1);
    if (safe > emitted) emit(reply.slice(emitted, safe));
    emitted = safe;
  }
  try {
    while (!finished) {
      const { value, done } = await reader.read();
      signal.throwIfAborted();
      bytes += value?.length ?? 0;
      if (bytes > 1_048_576) throw new ChatFailure("invalid");
      buffer += decoder.decode(value, { stream: !done });
      if (streaming) {
        const lines = buffer.split(/\r?\n/);
        buffer = done ? "" : lines.pop() ?? "";
        for (const line of lines) {
          if (line.startsWith("data:") && line.slice(5).trim()) accept(line.slice(5).trim());
          if (finished) break;
        }
      }
      if (done) break;
    }
    if (!streaming) accept(buffer);
    if ((streaming && !finished) || !reply.trim()) throw new ChatFailure("incomplete");
    if (reply.length > emitted) emit(reply.slice(emitted));
    return reply;
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

const capabilities = {
  modelSelection: "unsupported", providerConfiguration: false, reasoningEffort: false, fastMode: false,
  disallowedTools: false, commandOverride: false, resume: "none", sessionLifetime: "per_turn",
  midTurnDelivery: "next_turn_queue", interrupt: true,
} as const;
type Specs = { "chat-completions": BackendTypeSpec<undefined, typeof capabilities, Record<never, never>, never> };
type ChatAdapter = BackendAdapter<"chat-completions", undefined>;

function adapter(credential: ChatCredential, transport: typeof fetch): ChatAdapter {
  const url = endpoint(credential);
  const { key, model } = credential;
  const application = credential.provider === "bailian";
  return {
    id: "chat-completions",
    instructionDelivery: { kind: "native" },
    execution: {
      lifetime: "turn", transport: { kind: "http_sse", protocol: "chat-completions" },
      wakeStart: "immediate", terminalOwnership: "transport_request",
    },
    probe: () => ({ status: "healthy" }),
    async openLane(ctx): Promise<RuntimeLane> {
      const bus = new EventEmitter();
      const controller = new AbortController();
      const { signal } = controller;
      let task: Promise<void> | undefined;
      let closed = false;
      const emit = (event: AdapterEvent) => bus.emit("runtime_event", event);
      async function run(text: string, receipt: string) {
        let outcome: "interrupted" | "failed" | "success" = "failed";
        try {
          const body = JSON.stringify(application
            ? { input: { prompt: ctx.standingPrompt + "\n\n" + text }, parameters: {}, debug: {} }
            : { model, stream: true, max_tokens: 2048, messages: [
                { role: "system", content: ctx.standingPrompt }, { role: "user", content: text },
              ] });
          for (let attempt = 0; attempt < 2; attempt++) {
            signal.throwIfAborted();
            const response = await transport(url, {
              method: "POST", headers: { authorization: "Bearer " + key, "content-type": "application/json" },
              redirect: "error", signal, body,
            });
            if (!response.ok) {
              await response.body?.cancel();
              // Retry only a rejected request, never a partial or ambiguous completion.
              if (!application && response.status === 429 && attempt === 0) {
                const seconds = Number(response.headers.get("retry-after") ?? "1");
                if (Number.isFinite(seconds) && seconds >= 0 && seconds <= 5) {
                  await delay(Math.max(250, seconds * 1000), undefined, { signal });
                  continue;
                }
              }
              throw new ChatFailure(response.status === 429 ? "rate" : [401, 403].includes(response.status) ? "credentials" : "provider");
            }
            const reply = await readReply(response, key, signal, delta => {
              if (!signal.aborted) emit({ kind: "assistant_message_delta", text: delta });
            }, application);
            signal.throwIfAborted();
            emit({ kind: "assistant_message_completed", text: reply });
            outcome = "success";
            break;
          }
        } catch (error) {
          if (signal.aborted) outcome = "interrupted";
          else {
            const code = error instanceof ChatFailure ? error.message : "provider";
            emit({ kind: "error", message: code, code, scope: "turn" });
          }
        } finally {
          emit({ kind: "turn_end", turnOwner: receipt, outcome });
        }
      }
      return {
        currentSessionId: null,
        on(event, listener) { bus.on(event, listener); },
        async start(input) {
          if (task || closed || signal.aborted) return { ok: false, reason: "closed" };
          const receipt = input.terminalOwner ?? randomUUID();
          task = Promise.resolve().then(() => run(input.text, receipt));
          return { ok: true, acceptedAs: "prompt", receipt };
        },
        async send() { return { ok: false, reason: "next_turn_required" }; },
        async interrupt() {
          if (closed || signal.aborted || !task) return false;
          controller.abort();
          return true;
        },
        async stop() {
          controller.abort();
          await task;
          if (!closed) {
            closed = true;
            bus.emit("exit", { code: 0, signal: null, reason: "requested" });
          }
        },
      };
    },
  };
}

// One registration per configured provider. No credential in launch data, events or persisted state.
export function createChatModel(credential: ChatCredential, transport: typeof fetch = fetch) {
  const driver = adapter(credential, transport);
  const registry = createAgentDriverRegistry<Specs>([{
    id: driver.id, capabilities, contractVersion: 2, createAdapter: () => driver,
  }]);
  const registration = registry.get(driver.id);
  const backend = registration.createAdapter();
  assertAdapterCompatibility(registration.id, registration.capabilities, backend);
  return async (input: { system: string; text: string; signal: AbortSignal; onDelta: (text: string) => void }) => {
    const receipt = randomUUID();
    const lane = await backend.openLane({
      agentId: credential.provider, backend: driver.id, launchId: receipt, workingDirectory: "",
      standingPrompt: input.system, prompt: input.text, config: {},
      prepared: {
        environmentLayers: { base: {}, hostStatic: {}, identityProtected: {}, platformProtected: {},
          runtimeProtected: {}, networkProtected: {}, credentialSensitive: {} },
        async release() {},
      },
    });
    const cancel = () => { void lane.interrupt({ reason: "cancel" }); };
    let answer = "", failure = "provider";
    try {
      input.signal.throwIfAborted();
      input.signal.addEventListener("abort", cancel, { once: true });
      const result = new Promise<string>((resolve, reject) => {
        lane.on("runtime_event", event => {
          if (event.kind === "assistant_message_delta") input.onDelta(event.text);
          if (event.kind === "assistant_message_completed") answer = event.text;
          if (event.kind === "error") failure = event.code ?? "provider";
          if (event.kind === "turn_end" && event.turnOwner === receipt) {
            if (event.outcome === "success" && !input.signal.aborted) resolve(answer);
            else reject(new Error(input.signal.aborted ? "interrupted" : failure));
          }
        });
      });
      const admission = await lane.start({ text: input.text, terminalOwner: receipt });
      if (!admission.ok) throw new Error("provider");
      return await result;
    } finally {
      input.signal.removeEventListener("abort", cancel);
      await lane.stop({});
    }
  };
}
