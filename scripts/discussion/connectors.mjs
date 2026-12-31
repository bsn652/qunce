// Qunce. Session-only desktop tools. One private pipe per running Windows instance.
import { createServer } from "node:net"
import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto"
import { renameSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { protectedBytes } from "./session-keys.mjs"

export const providers = ["workbuddy", "trae", "comate"]
export const pipeFile = "desktop.dpapi"
export function proof(key, data) {
  return createHmac("sha256", key).update(data).digest("hex")
}
export function matches(expected, value) {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value) &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(value))
}

// Local NDJSON framing. Bound memory even for an unterminated request.
export function receive(socket, handle) {
  let buffer = ""
  socket.setEncoding("utf8")
  socket.on("error", () => socket.destroy())
  socket.on("data", part => {
    buffer += part
    if (buffer.length > 524288) return socket.destroy()
    let end
    while ((end = buffer.indexOf("\n")) !== -1) {
      try { handle(JSON.parse(buffer.slice(0, end))) }
      catch { return socket.destroy() }
      buffer = buffer.slice(end + 1)
    }
  })
}

export function registry(accounts, now = Date.now) {
  const sessions = new Set()
  let attempts = 0, reset = 0
  function create(provider) {
    if (!providers.includes(provider) || sessions.size >= 32) throw new Error("pairing")
    const client = { provider, expires: now() + 120000 }
    sessions.add(client)
    function close() {
      if (!sessions.delete(client)) return
      const models = accounts.get(client.owner)
      if (models?.get(provider) === reply) models.delete(provider)
      client.turn?.finish(new Error("disconnected"))
    }
    function live() {
      if (client.expires <= now()) close()
      return sessions.has(client)
    }
    function reply(input) {
      return new Promise((resolve, reject) => {
        if (!live() || client.turn || input.signal.aborted) return reject(new Error("disconnected"))
        const abort = () => turn.finish(new Error("disconnected"))
        const turn = {
          input, id: randomUUID(), claimed: false,
          finish(error, text) {
            if (client.turn !== turn) return
            delete client.turn
            input.signal.removeEventListener("abort", abort)
            if (error) reject(error)
            else resolve(text)
          },
        }
        client.turn = turn
        input.signal.addEventListener("abort", abort, { once: true })
      })
    }
    async function call(name, args) {
      if (!live()) throw new Error("expired")
      if (name === "qunce_disconnect") { close(); return { disconnected: true } }
      if (!client.owner) {
        if (name !== "qunce_pair") throw new Error("pairing")
        do { client.code = String(randomInt(10000000, 100000000)) }
        while ([...sessions].some(other => other !== client && other.code === client.code))
        client.expires = now() + 120000
        return { provider, code: client.code, expiresInSeconds: 120 }
      }
      if (name === "qunce_pair") return { paired: true }
      const turn = client.turn
      if (name === "qunce_next" && !turn) return { waiting: true }
      if (!turn || (name !== "qunce_next" && name !== "qunce_reply")) throw new Error("stale")
      const allowed = await turn.input.permitted().catch(() => false)
      if (!live() || turn !== client.turn || turn.input.signal.aborted) throw new Error("stale")
      if (!allowed) {
        turn.finish(new Error("access"))
        throw new Error("access")
      }
      if (name === "qunce_next") {
        turn.claimed = true
        return { turnId: turn.id, role: turn.input.system, discussion: JSON.parse(turn.input.text) }
      }
      if (!turn.claimed || args.turnId !== turn.id || typeof args.text !== "string" ||
        !args.text.trim() || args.text.length > 6000) throw new Error("stale")
      turn.finish(null, args.text.trim())
      return { accepted: true }
    }
    return Object.assign(client, { reply, close, live, call })
  }
  function configure(owner, { action, provider, code }) {
    if (!owner || !providers.includes(provider)) return false
    const active = [...sessions].find(c => c.live() && c.owner === owner && c.provider === provider)
    if (action === "disconnect" && active) { active.close(); return true }
    if (action !== "pair" || active || typeof code !== "string" || !/^\d{8}$/.test(code)) return false
    if (now() >= reset) { reset = now() + 60000; attempts = 0 }
    if (++attempts > 12) return false
    const client = [...sessions].find(c => c.live() && !c.owner && c.provider === provider && c.code === code)
    if (!client) return false
    delete client.code
    client.owner = owner
    client.expires = now() + 1800000
    if (!accounts.has(owner)) accounts.set(owner, new Map())
    accounts.get(owner).set(provider, client.reply)
    return true
  }
  return { create, configure }
}

export async function openClients(state, accounts) {
  if (process.platform !== "win32") throw new Error("Windows required")
  const pipe = "\\\\.\\pipe\\qunce-" + randomUUID()
  const key = randomBytes(32).toString("hex")
  const hub = registry(accounts)
  const sockets = new Set()
  const server = createServer(socket => {
    const nonce = randomUUID()
    let client
    sockets.add(socket)
    const timer = setInterval(() => { if (client && !client.live()) socket.destroy() }, 1000)
    socket.once("close", () => { sockets.delete(socket); clearInterval(timer); client?.close() })
    const write = data => { if (!socket.destroyed) socket.write(JSON.stringify(data) + "\n") }
    socket.setTimeout(10000, () => socket.destroy())
    receive(socket, msg => {
      if (!client) {
        const scope = nonce + ":" + msg.provider + ":" + msg.challenge
        if (!matches(proof(key, "client:" + scope), msg.proof)) return socket.destroy()
        client = hub.create(msg.provider)
        socket.setTimeout(0)
        write({ proof: proof(key, "server:" + scope) })
        return
      }
      if (!Number.isSafeInteger(msg.id)) return socket.destroy()
      void client.call(msg.name, msg.args).then(result => write({ id: msg.id, result }),
        () => write({ id: msg.id, error: true }))
    })
    write({ nonce })
  })
  server.maxConnections = 48
  await new Promise((resolve, reject) => server.once("error", reject).listen(pipe, resolve))
  const path = join(state, pipeFile)
  try {
    const temp = path + "." + randomUUID()
    writeFileSync(temp, protectedBytes(Buffer.from(JSON.stringify({ pipe, key })), "Protect"), { flag: "wx" })
    renameSync(temp, path)
  } catch (error) {
    server.close()
    throw error
  }
  return {
    configure: hub.configure,
    close() {
      server.close()
      for (const socket of sockets) socket.destroy()
    },
  }
}
