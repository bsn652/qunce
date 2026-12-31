// Qunce local group discussions. No credentials, cookies or pending text in SQLite.
import { randomUUID } from "node:crypto"
import { DatabaseSync } from "node:sqlite"

const aliases = {
  deepseek: ["深度求索", "DeepSeek"],
  qwen: ["通义千问", "Qwen"],
  ark: ["豆包", "Doubao"],
  glm: ["智谱", "Zhipu GLM", "GLM", "Zhipu"],
  kimi: ["月之暗面", "Kimi", "Moonshot"],
  minimax: ["稀宇科技", "MiniMax"],
  hunyuan: ["腾讯混元", "Tencent Hunyuan", "混元", "Hunyuan"],
  qianfan: ["百度千帆", "Baidu Qianfan", "文心", "千帆", "Qianfan", "ERNIE"],
  siliconflow: ["硅基流动", "SiliconFlow"],
  bailian: ["百炼智能体", "Bailian Agent", "百炼", "阿里百炼", "Bailian"],
  qodercn: ["阿里编程助手", "Qoder CN", "Qoder", "Qder", "通义灵码", "灵码", "QoderCN"],
  codebuddy: ["腾讯编程助手", "CodeBuddy", "腾讯云代码助手", "腾讯代码助手"],
  workbuddy: ["腾讯工作助理", "WorkBuddy", "工作助理"],
  trae: ["字节编程助手", "TRAE", "字节跳动编程助手"],
  comate: ["文心快码", "Baidu Comate", "Comate"],
  codex: ["科德克斯", "Codex CLI", "Codex"],
  claude: ["克劳德编程助手", "Claude Code", "Claude", "克劳德"],
}
const roles = ["分析", "质疑", "核验"]
const modes = ["free", "debate"]
const providerErrors = new Set(["disconnected", "rate", "provider", "invalid", "incomplete", "credentials", "native", "program", "tool", "access"])
export class RoomError extends Error {}

function check(ok, code = "input") {
  if (!ok) throw new RoomError(code)
}

function textOf(input) {
  check(typeof input === "string" && input.trim() && input.length <= 2000)
  return input.trim()
}

function mention(text, candidates) {
  const lower = text.toLowerCase().replaceAll("＠", "@")
  let next, best = Infinity
  for (const id of candidates) {
    for (const name of aliases[id]) {
      const tag = "@" + name.toLowerCase()
      for (let pos = lower.indexOf(tag); pos >= 0 && pos < best; pos = lower.indexOf(tag, pos + 1)) {
        if (tag === "@文心" && lower.startsWith("@文心快码", pos)) continue
        // Chinese may abut a mention. Ignore email addresses and longer handles such as @QwenTeam.
        if (/[a-z0-9_.+-]/.test(lower[pos - 1] ?? "") || /[a-z0-9_-]/.test(lower[pos + tag.length] ?? "")) continue
        next = id
        best = pos
      }
    }
  }
  return next
}

function buildRequest(task, who, summary) {
  const english = task.locale === "en"
  const name = id => "@" + aliases[id][english ? 1 : 0]
  const human = english ? "User" : "用户"
  const duties = english ? ["Analyst", "Challenger", "Verifier"] : roles
  const roster = task.members.map(({ id, role }) => name(id) + (english ? " (" : "（") + duties[role] + (english ? ")" : "）"))
  const index = task.members.findIndex(member => member.id === who)
  const instructions = summary
    ? "请主持总结，列出共识、分歧、待核实的事实和下一步分工。不要再邀请其他成员发言。"
    : task.mode === "debate" ? "轮流辩论，核查上一位的论据并给出新证据。" : "自由讨论，可用 @成员名 邀请另一位成员回应。"
  const system = (english ? [
    "You are " + name(who) + ". Your role is " + duties[task.members[index].role] + ".",
    "Participants: " + roster.join(", ") + ". Host: " + name(task.host) + ".",
    summary ? "Summarize the consensus, disagreements, open facts and next assignments. Do not invite more replies."
      : task.mode === "debate" ? "Take turns. Check the last argument and give new evidence."
        : "Discuss freely. Mention another participant by @name to invite a response.",
    "Only speak for yourself. Follow the latest human correction first. Reply briefly in English.",
  ] : [
    "你是群聊成员 " + name(who) + "，职责为" + duties[task.members[index].role] + "。",
    "成员有" + roster.join("、") + "。主持人为 @" + aliases[task.host][0] + "。",
    instructions, "只代表自己发言，不模拟人类或其他成员。最新的人类调整优先。只输出简短的讨论正文。",
    "使用简体中文。",
  ]).join("\n")
  const messages = task.messages.map(m => ({
    author: m.kind === "human" ? human : name(m.by), text: m.text,
  }))
  // Pin the task and most recent human adjustment, bound context independently of time.
  const keep = new Set([0, messages.findLastIndex(m => m.author === human)])
  let budget = 24000
  for (let i = messages.length - 1; i >= 0 && budget > 0; i--) {
    keep.add(i)
    budget -= messages[i].text.length
  }
  return { system, text: JSON.stringify(messages.filter((_, i) => keep.has(i))) }
}

export function openDiscussions(path, accounts, { now = Date.now, schedule = setTimeout } = {}) {
  const db = new DatabaseSync(path)
  db.exec("CREATE TABLE IF NOT EXISTS discussions (room TEXT, id TEXT PRIMARY KEY, state TEXT NOT NULL)")
  db.exec("CREATE INDEX IF NOT EXISTS by_room ON discussions(room)")
  const save = db.prepare("INSERT INTO discussions VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET state=excluded.state")
  const latest = db.prepare("SELECT state FROM discussions WHERE room=? ORDER BY rowid DESC LIMIT 1")
  const get = db.prepare("SELECT state FROM discussions WHERE room=? AND id=?")
  const history = db.prepare("SELECT id, json_extract(state,'$.started') AS started, substr(json_extract(state,'$.messages[0].text'),1,60) AS topic FROM discussions WHERE room=? ORDER BY rowid DESC LIMIT 50")
  const jobs = new Map()
  const closing = new Set()
  function dispose(job) {
    for (const session of job.sessions.values()) {
      const done = Promise.resolve().then(() => session.close?.()).catch(() => {}).finally(() => closing.delete(done))
      closing.add(done)
    }
    job.sessions.clear()
  }
  // An interrupted process cannot safely replay a potentially billed request.
  db.exec("UPDATE discussions SET state=json_set(state,'$.status','restarted','$.speaker',null) WHERE json_extract(state,'$.status')='running'")

  function persist(task) {
    save.run(task.room, task.id, JSON.stringify(task))
  }
  function finish(job, status) {
    if (jobs.get(job.task.room) !== job) return
    clearTimeout(job.timer)
    jobs.delete(job.task.room)
    job.controller?.abort()
    dispose(job)
    Object.assign(job.task, { status, speaker: null, ended: now() })
    persist(job.task)
  }
  function run(job, target) {
    const { task } = job
    if (now() >= task.deadline) return finish(job, "timeout")
    const ids = task.members.map(m => m.id)
    const summary = task.turns === task.rounds * ids.length
    if (summary && !task.summarize) return finish(job, "completed")
    const who = summary ? task.host : target || ids[job.next]
    const controller = new AbortController()
    job.controller = controller
    job.preview = ""
    task.speaker = who
    persist(task)
    const current = () => jobs.get(task.room) === job && job.controller === controller && !controller.signal.aborted
    async function step() {
      if (!await job.permitted()) throw new RoomError("access")
      if (!current()) return
      if (now() >= task.deadline) return finish(job, "timeout")
      if (!job.sessions.has(who)) {
        const model = job.models.get(who)
        job.sessions.set(who, typeof model === "function" ? { reply: model } : model.createSession())
      }
      const text = await job.sessions.get(who).reply({
        permitted: job.permitted,
        ...buildRequest(task, who, summary), signal: controller.signal,
        onDelta(delta) { if (current()) job.preview += delta },
      })
      if (!current()) return
      if (now() >= task.deadline) return finish(job, "timeout")
      if (!await job.permitted()) throw new RoomError("access")
      if (!current()) return
      if (now() >= task.deadline) return finish(job, "timeout")
      const normalized = s => s.normalize("NFKC").replace(/[\s\p{P}]/gu, "").toLowerCase()
      const recent = task.messages.filter(m => m.kind === "model").slice(-6)
      if (!summary && recent.filter(m => normalized(m.text) === normalized(text)).length >= 2) {
        return finish(job, "loop")
      }
      task.messages.push({ by: who, kind: summary ? "summary" : "model", text, at: now() })
      if (summary) return finish(job, "completed")
      task.turns++
      job.next = (ids.indexOf(who) + 1) % ids.length
      const invited = task.mode === "free" ? mention(text, ids.filter(id => id !== who)) : undefined
      run(job, invited)
    }
    void step().catch(error => {
      if (current()) finish(job, error instanceof RoomError ? error.message :
        providerErrors.has(error?.message) ? error.message : "provider")
    })
  }

  function change(room, actor, body, permitted) {
    check(body && typeof body === "object")
    const job = jobs.get(room)
    const human = () => ({ kind: "human", by: actor.id, name: actor.name, text: textOf(body.text), at: now() })
    if (body.action === "start") {
      check(!job, "busy")
      const models = accounts.get(actor.id)
      check(models?.size, "unconfigured")
      const { rounds, seconds, mode, host, members, summarize } = body
      check(Number.isInteger(rounds) && rounds >= 1 && rounds <= 8 && [30, 60, 120, 300].includes(seconds))
      check(modes.includes(mode) && typeof summarize === "boolean" && body.consent === true)
      check(Array.isArray(members) && members.length >= (mode === "debate" ? 2 : 1) && members.length <= Object.keys(aliases).length)
      const selected = members.map(member => {
        check(member && Object.hasOwn(aliases, member.id) && models.has(member.id), "unconfigured")
        check(Number.isInteger(member.role) && member.role >= 0 && member.role < roles.length)
        return { id: member.id, role: member.role }
      })
      const ids = selected.map(member => member.id)
      check(ids.includes(host) && new Set(ids).size === ids.length)
      check(![...jobs.values()].some(other => other.task.owner === actor.id), "busy")
      const task = {
        id: randomUUID(), room, owner: actor.id, members: selected, mode, host, rounds, summarize,
        locale: body.locale === "en" ? "en" : "zh-CN", started: now(), deadline: now() + seconds * 1000,
        messages: [human()], turns: 0, status: "running", speaker: null,
      }
      const entry = { task, models: new Map(models), permitted, next: 0, sessions: new Map() }
      entry.timer = schedule(() => finish(entry, "timeout"), seconds * 1000)
      jobs.set(room, entry)
      run(entry, mention(task.messages[0].text, ids) || host)
      return
    }
    check(job && job.task.id === body.id, "stale")
    if (body.action === "stop") return finish(job, "stopped")
    check(body.action === "interrupt" && body.consent === true)
    const task = job.task
    check(task.messages.filter(m => m.kind === "human").length <= 4, "limit")
    const update = human()
    task.messages.push(update)
    job.controller.abort()
    run(job, mention(update.text, task.members.map(m => m.id)) || task.speaker)
  }
  return {
    change,
    view(room, actor, id) {
      const job = jobs.get(room)
      const row = id ? get.get(room, id) : latest.get(room)
      if (id && !row) throw new RoomError("stale")
      const task = row ? JSON.parse(row.state) : null
      return {
        task, history: history.all(room), active: job?.task.id ?? null, viewer: actor.id,
        preview: task && job?.task.id === task.id ? job.preview : "",
        available: [...(accounts.get(actor.id)?.keys() ?? [])],
      }
    },
    close() {
      for (const job of jobs.values()) finish(job, "restarted")
      db.close()
      return Promise.all([...closing])
    },
  }
}
