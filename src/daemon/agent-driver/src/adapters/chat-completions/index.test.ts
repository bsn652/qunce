// Qunce. All network traffic in this suite is loopback-only.
import { createServer } from "node:http";
import { once } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { createChatModel, type ChatCredential } from "./index.js";

const credentials: ChatCredential = { provider: "deepseek", model: "test-model", key: "test-only-placeholder" };
const request = () => ({ system: "讨论", text: "任务", signal: new AbortController().signal, onDelta: vi.fn() });
const frame = (content: string) => "data: " + JSON.stringify({ choices: [{ delta: { content } }] }) + "\r\n\r\n";
const sse = (data: string) => new Response(data, { headers: { "content-type": "text/event-stream" } });
const ok = () => Response.json({ choices: [{ message: { content: "回复" }, finish_reason: "stop" }] });

describe("Qunce chat completions", () => {
  it("decodes SSE over real loopback HTTP across byte boundaries and ignores reasoning", async () => {
    const server = createServer((req, res) => {
      expect(req.headers.authorization).toBe("Bearer " + credentials.key);
      res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8" });
      const payload = Buffer.from(': keepalive\n\ndata: {"choices":[{"delta":{"reasoning_content":"private"}}]}\n\n'
        + frame("第一部分") + frame("，第二部分") + "data: [DONE]\n\n");
      const split = payload.indexOf("第") + 1;
      res.write(payload.subarray(0, split));
      setImmediate(() => res.end(payload.subarray(split)));
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    try {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("listen");
      const model = createChatModel(credentials, async (url, opts) => {
        expect(url).toBe("https://api.deepseek.com/chat/completions");
        expect(opts?.redirect).toBe("error");
        expect(String(opts?.body)).not.toContain(credentials.key);
        return fetch("http://127.0.0.1:" + address.port, opts);
      });
      const input = request();
      expect(await model(input)).toBe("第一部分，第二部分");
      expect(input.onDelta.mock.calls.flat().join("")).toBe("第一部分，第二部分");
    } finally { server.close(); }
  });

  it.each([
    ["qwen", "ws-abc.cn-beijing.maas.aliyuncs.com/compatible-mode/v1"],
    ["glm", "open.bigmodel.cn/api/paas/v4"],
    ["kimi", "api.moonshot.cn/v1"],
    ["minimax", "api.minimax.cn/v1"],
    ["hunyuan", "api.hunyuan.cloud.tencent.com/v1"],
    ["qianfan", "qianfan.baidubce.com/v2"],
    ["siliconflow", "api.siliconflow.cn/v1"],
    ["ark", "ark.cn-beijing.volces.com/api/v3"],
  ] as const)("uses the fixed %s endpoint and accepts a JSON fallback", async (provider, path) => {
    const transport = vi.fn(async () => ok());
    const model = createChatModel({ ...credentials, provider, workspace: "ws-abc" }, transport);
    expect(await model(request())).toBe("回复");
    expect(transport).toHaveBeenCalledWith("https://" + path + "/chat/completions", expect.anything());
  });
  it("keeps a scoped model name in the body and rejects path traversal", async () => {
    const id = "Qwen/Qwen-model";
    const invoke = createChatModel({ ...credentials, provider: "siliconflow", model: id }, async (url, opts) => {
      expect(String(url)).toBe("https://api.siliconflow.cn/v1/chat/completions");
      expect(JSON.parse(String(opts?.body)).model).toBe(id);
      expect(opts?.redirect).toBe("error");
      return ok();
    });
    await expect(invoke(request())).resolves.toBe("回复");
    for (const model of ["./id", "../user", "name/../../bad", "https://host", "x/y/z"]) {
      expect(() => createChatModel({ ...credentials, provider: "siliconflow", model })).toThrow("configuration");
    }
  });
  it("invokes the published Bailian app without leaking a key or inheriting a session", async () => {
    const call = createChatModel({ ...credentials, provider: "bailian", model: "app-id" }, async (url, init) => {
      expect(String(url)).toBe("https://dashscope.aliyuncs.com/api/v1/apps/app-id/completion");
      expect(JSON.parse(String(init?.body))).toEqual({ input: { prompt: "讨论\n\n任务" }, parameters: {}, debug: {} });
      return Response.json({ output: { text: "应用回复", finish_reason: "stop", session_id: "private" } });
    });
    expect(await call(request())).toBe("应用回复");
    expect(() => createChatModel({ ...credentials, provider: "bailian", model: "../other" })).toThrow();
  });
  it("rejects a workspace containing URL components", () => {
    expect(() => createChatModel({ ...credentials, provider: "qwen", workspace: "evil.com/" })).toThrow("configuration");
  });
  it("backs off once only on 429", async () => {
    const transport = vi.fn(async () => ok()).mockResolvedValueOnce(new Response("", { status: 429, headers: { "retry-after": "0" } }));
    expect(await createChatModel(credentials, transport)(request())).toBe("回复");
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it.each([
    [() => sse(frame("unfinished")), "incomplete"],
    [() => sse(frame("x".repeat(16385))), "invalid"],
    [() => sse(frame(credentials.key.slice(0, 10)) + frame(credentials.key.slice(10))), "invalid"],
    [() => new Response(credentials.key, { status: 401 }), "credentials"],
    [() => new Response(credentials.key), "provider"],
    [() => new Response(credentials.key, { status: 503 }), "provider"],
  ] as const)("fails closed for bad data %#", async (response, code) => {
    const input = request();
    const transport = vi.fn(async () => response());
    await expect(createChatModel(credentials, transport)(input)).rejects.toThrow(code);
    expect(transport).toHaveBeenCalledTimes(1);
    expect(input.onDelta.mock.calls.flat().join("")).not.toContain(credentials.key);
  });
  it("propagates cancellation and suppresses a delayed response", async () => {
    const cancel = new AbortController();
    const input = request();
    const model = createChatModel(credentials, async (_, opts) => {
      cancel.abort();
      expect(opts?.signal?.aborted).toBe(true);
      return ok();
    });
    await expect(model({ ...input, signal: cancel.signal })).rejects.toThrow("interrupted");
    expect(input.onDelta).not.toHaveBeenCalled();
  });
});
