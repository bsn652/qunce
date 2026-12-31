// Qunce. The CLI receives only a random local bearer. The real credential never leaves this broker
// except in an authenticated TLS request to the fixed official provider for an admitted turn.
import { randomBytes, timingSafeEqual } from "node:crypto"
import { createServer } from "node:http"
import { Readable, Transform } from "node:stream"
import { pipeline } from "node:stream/promises"

function matches(value, expected) {
  if (typeof value !== "string") return false
  const actual = Buffer.from(value)
  const wanted = Buffer.from(expected)
  return actual.length === wanted.length && timingSafeEqual(actual, wanted)
}

async function body(request, signal) {
  const chunks = []
  let length = 0
  for await (const chunk of request) {
    signal.throwIfAborted()
    length += chunk.length
    if (length > 1024 * 1024) throw new Error("invalid")
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"))
}

// Never forward arbitrary headers, tool schemas, external resources or a client-supplied endpoint.
function payload(data, model, claude) {
  if (!data || data.model !== model || data.stream !== true) throw new Error("invalid")
  const messages = claude ? data.messages : data.input
  if (!Array.isArray(messages) || !messages.length) throw new Error("invalid")
  function checkText(content) {
    if (typeof content === "string") return
    if (!Array.isArray(content) || !content.every(block => block && typeof block.text === "string"
      && ["input_text", "output_text", "text"].includes(block.type))) throw new Error("tool")
  }
  for (const m of messages) {
    // Codex may include encrypted reasoning from an earlier turn of this very session.
    if (!claude && m?.type === "reasoning" && typeof m.encrypted_content === "string") continue
    if (!m || !["user", "assistant", "developer", "system"].includes(m.role)
      || (m.type && m.type !== "message")) throw new Error("tool")
    checkText(m.content)
  }
  if (claude) {
    if (data.system !== undefined) checkText(data.system)
    return { model, messages, stream: true, system: data.system, max_tokens: 4096 }
  }
  if (data.instructions !== undefined && typeof data.instructions !== "string") throw new Error("invalid")
  return {
    model, input: messages, stream: true, instructions: data.instructions, store: false,
    max_output_tokens: 4096, include: ["reasoning.encrypted_content"], tool_choice: "none",
  }
}

export async function openGateway({ provider, model, key }, transport = fetch) {
  if (!["codex", "claude"].includes(provider)) throw new Error("input")
  const claude = provider === "claude"
  const target = claude ? "https://api.anthropic.com/v1/messages" : "https://api.openai.com/v1/responses"
  const token = randomBytes(32).toString("hex")
  let current
  let closed = false
  const server = createServer({ requestTimeout: 12000, headersTimeout: 5000, maxHeaderSize: 16384 }, async (req, res) => {
    function deny(code) {
      if (res.headersSent) return res.destroy()
      res.writeHead(code, { "cache-control": "no-store", "connection": "close" }).end()
    }
    const turn = current
    const pathOk = claude ? req.url === "/v1/messages" || req.url === "/v1/messages?beta=true" : req.url === "/v1/responses"
    if (closed || !turn || turn.used || turn.signal.aborted || req.method !== "POST" || !pathOk
      || req.headers.origin !== undefined || req.headers.host !== "127.0.0.1:" + port
      || !/^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? "") || req.headers["content-encoding"]
      || !(matches(req.headers.authorization, "Bearer " + token) || (claude && matches(req.headers["x-api-key"], token)))) {
      return deny(403)
    }
    turn.used = true
    const controller = new AbortController()
    const signal = AbortSignal.any([turn.signal, controller.signal])
    res.on("close", () => controller.abort())
    try {
      const request = payload(await body(req, signal), model, claude)
      if (!await turn.permitted()) {
        turn.error = "access"
        return deny(403)
      }
      signal.throwIfAborted()
      if (current !== turn || closed) return deny(403)
      const headers = { "content-type": "application/json", accept: "text/event-stream" }
      if (claude) {
        headers["x-api-key"] = key
        headers["anthropic-version"] = "2023-06-01"
      } else headers.authorization = "Bearer " + key
      const response = await transport(target, {
        method: "POST", body: JSON.stringify(request), redirect: "error", headers, signal,
      })
      if (!response.ok || !response.body || !/^text\/event-stream(?:;|$)/i.test(response.headers.get("content-type") ?? "")) {
        turn.error = response.status === 429 ? "rate" : [401, 403].includes(response.status) ? "credentials" : "provider"
        await response.body?.cancel()
        return deny(502)
      }
      signal.throwIfAborted()
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" })
      let total = 0
      const limit = new Transform({
        transform(chunk, encoding, done) {
          total += chunk.length
          if (total > 4 * 1024 * 1024) return done(new Error("invalid"))
          done(null, chunk)
        },
      })
      await pipeline(Readable.fromWeb(response.body), limit, res, { signal })
      turn.delivered = true
    } catch (error) {
      turn.error ??= ["invalid", "tool"].includes(error?.message) ? error.message : "provider"
      deny(502)
    }
  })
  await new Promise((resolve, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", resolve)
  })
  const { port } = server.address()
  return {
    port, token,
    admit(signal, permitted) {
      if (closed || signal.aborted || current) throw new Error("native")
      const controller = new AbortController()
      const turn = { permitted, signal: AbortSignal.any([signal, controller.signal]), used: false, delivered: false }
      current = turn
      return {
        get error() { return turn.error },
        get used() { return turn.used },
        get delivered() { return turn.delivered },
        release() {
          if (current === turn) current = undefined
          controller.abort()
        },
      }
    },
    async close() {
      if (closed) return
      closed = true
      current = undefined
      const stopped = new Promise(resolve => server.close(resolve))
      server.closeAllConnections()
      await stopped
    },
  }
}
