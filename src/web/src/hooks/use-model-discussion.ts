// Qunce. Synchronize a discussion only while the group panel is open.
"use client"

import { useEffect, useRef, useState } from "react"
import type { Message } from "@/i18n/messages"

export const names = {
  deepseek: "DeepSeek", qwen: "Qwen", ark: "Doubao", codex: "Codex CLI", claude: "Claude Code",
  glm: "Zhipu GLM",
  kimi: "Kimi",
  minimax: "MiniMax",
  hunyuan: "Tencent Hunyuan",
  qianfan: "Baidu Qianfan",
  siliconflow: "SiliconFlow",
  bailian: "Bailian Agent",
  qodercn: "Qoder CN",
  workbuddy: "WorkBuddy", trae: "TRAE", comate: "Baidu Comate",
  codebuddy: "CodeBuddy",
} as const
export const clients = ["workbuddy", "trae", "comate"] as const
export const apiModels = ["deepseek", "qwen", "glm", "kimi", "minimax", "hunyuan", "qianfan", "siliconflow"] as const
export const nativeAgents = ["qodercn", "codebuddy", "codex", "claude"] as const
export const roles = ["Analyst", "Challenger", "Verifier"] as const
export const statuses = {
  pairing: "Pairing failed. Check the client and request a new code.",
  disconnected: "Client disconnected. Pair again before starting another discussion.",
  running: "Discussion in progress", completed: "Discussion finished", stopped: "Discussion stopped",
  timeout: "Discussion timed out", loop: "Repeated replies detected. Discussion stopped.",
  restarted: "Service restarted. The task was not retried.",
  access: "Discussion access expired. Check your login and group membership.",
  credentials: "The provider rejected the model credentials.",
  rate: "The provider rate limit was reached. Try again later.",
  invalid: "The provider returned invalid content.", incomplete: "The model reply was incomplete.",
  program: "A configured program changed or is unavailable. Configure it again in the launcher.",
  tool: "The agent tried to use an unavailable tool. The discussion has stopped.",
  native: "This agent cannot start a restricted chat. Check the program version and the model in the launcher.",
  provider: "Unable to get a model reply. Check the connection and model settings.",
  busy: "A discussion is already running for this group or account.",
  stale: "This discussion has changed. Return to the latest discussion.",
  limit: "Each discussion allows up to four interruptions.",
  input: "Check the task, participants and limits.", unconfigured: "No models configured",
  unavailable: "Local discussion service unavailable. Restart the local launcher.",
} as const satisfies Record<string, Message>
export type Provider = keyof typeof names
export type Participant = { id: Provider; role: number }
type Task = {
  id: string; status: keyof typeof statuses; members: Participant[]; speaker: Provider | null
  turns: number; rounds: number; host: Provider; mode: "free" | "debate"
  messages: (({ kind: "human"; name: string; by: string } | { kind: "model" | "summary"; by: Provider }) & { text: string; at: number })[]
}
export type View = {
  task: Task | null; available: Provider[]; preview: string; active: string | null; viewer: string
  history: { id: string; started: number; topic: string }[]
}
function readView(data: unknown): View {
  if (!data || typeof data !== "object" || !("viewer" in data) || typeof data.viewer !== "string"
    || !("available" in data) || !Array.isArray(data.available) || !data.available.every(id => Object.hasOwn(names, id))
    || !("history" in data) || !Array.isArray(data.history) || !("task" in data)) throw new Error("unavailable")
  return data as View
}
function errorCode(data: unknown): keyof typeof statuses {
  return data && typeof data === "object" && "error" in data && typeof data.error === "string"
    && Object.hasOwn(statuses, data.error) ? data.error as keyof typeof statuses : "unavailable"
}
export type Send = (body: Record<string, unknown>) => Promise<boolean>

export function useModelDiscussion(room: string) {
  const [view, setView] = useState<View>()
  const [selected, select] = useState("")
  const [error, setError] = useState<keyof typeof statuses>()
  const [busy, setBusy] = useState(false)
  const [creating, setCreating] = useState(false)
  const version = useRef(0)
  const url = "/qunce/rooms/" + encodeURIComponent(room)
  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function refresh() {
      const current = version.current
      let ms = 4500
      try {
        const response = await fetch(url + (selected ? "?task=" + selected : ""), {
          headers: { "x-qunce-room": "1" }, cache: "no-store", signal: controller.signal,
        })
        const data = await response.json()
        if (controller.signal.aborted || current !== version.current) return
        if (!response.ok) {
          setView(undefined)
          setError(response.status === 403 ? "access" : "unavailable")
          return
        }
        const snapshot = readView(data)
        setView(snapshot)
        setError(previous => previous === "unavailable" || previous === "access" ? undefined : previous)
        if (snapshot.active) { ms = 850; setCreating(false) }
      } catch {
        if (!controller.signal.aborted && current === version.current) setError("unavailable")
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(() => { void refresh() }, ms)
      }
    }
    if (!busy) void refresh()
    return () => { clearTimeout(timer); controller.abort() }
  }, [busy, url, selected])
  const send: Send = async body => {
    version.current++
    setBusy(true)
    setError(undefined)
    try {
      const response = await fetch(url, {
        method: "POST", headers: { "x-qunce-room": "1", "content-type": "application/json" },
        body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
      })
      const data = await response.json()
      if (!response.ok) {
        if (response.status === 403) setView(undefined)
        setError(errorCode(data))
        return false
      }
      select("")
      setView(readView(data))
      if (body.action !== "pair" && body.action !== "disconnect") setCreating(false)
      return true
    } catch { setError("unavailable"); return false }
    finally { setBusy(false) }
  }
  return { view, error, selected, select, busy, creating, setCreating, setError, send }
}
