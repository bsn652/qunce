// Qunce. Only the local ingress installs this handler.
import { RoomError } from "./rooms.mjs"

export async function member(room, cookie) {
  if (!cookie) return null
  const response = await fetch("http://127.0.0.1:8791/api/qunce/access/" + room, {
    headers: { cookie, "x-forwarded-host": "localhost:3000", "x-forwarded-proto": "https" },
    redirect: "error", signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) return null
  const actor = await response.json()
  return typeof actor.id === "string" && actor.id && typeof actor.name === "string" ? actor : null
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 16384) throw new RoomError("input")
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")) }
  catch { throw new RoomError("input") }
}

export function discussionHandler(rooms, authorize = member, port = 3000, clients) {
  return async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, {
        "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store",
        "x-content-type-options": "nosniff", "cross-origin-resource-policy": "same-origin",
      })
      res.end(JSON.stringify(data))
    }
    const match = /^\/qunce\/rooms\/([a-zA-Z0-9_-]{1,128})(?:\?task=([a-f0-9-]{36}))?$/.exec(req.url)
    const { host, origin, cookie } = req.headers
    const write = req.method === "POST"
    if (!match || (!write && req.method !== "GET") || !["localhost:" + port, "127.0.0.1:" + port].includes(host)
      || req.headers["x-qunce-room"] !== "1" || (origin && origin !== "http://" + host)
      || (write && (origin !== "http://" + host || req.headers["content-type"] !== "application/json" || match[2]))) {
      return send(403, { error: "access" })
    }
    try {
      const [, room, id] = match
      const body = write ? await readBody(req) : null
      const actor = await authorize(room, cookie)
      if (!actor) return send(403, { error: "access" })
      if (write) {
        const owner = actor.id
        if (body?.action === "pair" || body?.action === "disconnect") {
          if (!clients?.configure(owner, body)) throw new RoomError("pairing")
        } else rooms.change(room, actor, body, async () => (await authorize(room, cookie))?.id === owner)
      }
      send(200, rooms.view(room, actor, id))
    } catch (error) {
      if (error instanceof RoomError) return send(409, { error: error.message })
      send(503, { error: "unavailable" })
    }
  }
}
