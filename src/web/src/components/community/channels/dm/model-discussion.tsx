// Qunce local group discussions.
"use client"

import { useState } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useLocale } from "@/i18n/locale"
import { ModelGuide } from "@/i18n/local-help"
import { clients, apiModels, nativeAgents, names, roles, statuses, useModelDiscussion, type View, type Participant, type Provider, type Send } from "@/hooks/use-model-discussion"

const field = "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-sm"
const labelClass = "flex min-w-0 flex-col gap-1 text-xs text-muted-foreground"

export function ModelDiscussion({ room }: { room: string }) {
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  return <>
    <Button variant="outline" size="sm" onClick={() => setOpen(true)}>{t("Model discussion")}</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[94dvh] min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-3 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("Model discussion")}</DialogTitle>
          <DialogDescription>{t("Only this discussion is shared with the selected providers. Regular group messages stay separate.")}</DialogDescription>
        </DialogHeader>
        <ScrollArea className="min-h-0 min-w-0" viewportClassName="max-h-[calc(94dvh-9.5rem)] overscroll-contain" contentClassName="grid min-w-0 gap-3 py-1 pr-3 pl-1">
          {open && <DiscussionPanel key={room} room={room} />}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  </>
}

export function DiscussionPanel({ room }: { room: string }) {
  const { t, locale } = useLocale()
  const { view, error, selected, select, busy, creating, setCreating, setError, send } = useModelDiscussion(room)
  const task = view?.task
  const running = task?.status === "running"
  return <>
    {error && <p className="text-destructive" role="alert">{t(statuses[error])}</p>}
    {!view && !error && <p>{t("Loading discussion…")}</p>}
    {view && <>
      {view.history.length > 0 && <div className="flex min-w-0 items-center gap-2">
        <select aria-label={t("Discussion history")} className={field} value={selected} disabled={busy}
          onChange={e => { select(e.target.value); setCreating(false); setError(undefined) }}>
          <option value="">{t("Latest discussion")}</option>
          {view.history.map(item => <option key={item.id} value={item.id}>
            {new Date(item.started).toLocaleString(locale)} · {item.topic}
          </option>)}
        </select>
        {!view.active && <Button size="sm" variant="outline" disabled={busy} onClick={() => setCreating(!creating)}>
          {creating ? t("Discussion history") : t("New discussion")}
        </Button>}
      </div>}
      {task && !creating && <>
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-card px-1 py-1">
          <p role="status" className="font-medium">{t(statuses[task.status])}</p>
          <span className="text-xs text-muted-foreground">{t("{done} of {total} replies", { done: task.turns, total: task.rounds * task.members.length })}</span>
          {running && <Button size="sm" variant="destructive" disabled={busy}
            onClick={() => { void send({ action: "stop", id: task.id }) }}>{t("Stop discussion")}</Button>}
        </div>
        <p className="text-xs text-muted-foreground">{t(task.mode === "free" ? "Free discussion" : "Round-robin debate")} · {t("Discussion host")} {t(names[task.host])} · {task.members.map(m => t(names[m.id]) + " / " + t(roles[m.role])).join(" · ")}</p>
        <div className="min-w-0 space-y-3 rounded-xl bg-muted/50 p-3">
          {task.messages.map((m, i) => <div key={i}>
            <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
              <strong>{m.kind === "human" ? m.name : t(names[m.by])}</strong>
              {m.kind === "summary" && <strong>{t("Discussion summary")}</strong>}
              {new Date(m.at).toLocaleTimeString(locale)}
            </div>
            <p className="whitespace-pre-wrap wrap-anywhere">{m.text}</p>
          </div>)}
          {task.speaker && <p className="whitespace-pre-wrap wrap-anywhere">{t(clients.some(id => id === task.speaker) ? "Waiting for {name} to fetch the turn and reply…" : "{name} is responding…", { name: t(names[task.speaker]) })} {view.preview}</p>}
        </div>
      </>}
      {(creating || !task || running) && <DiscussionForm key={running ? task?.id : view.available.join("-")} view={view} busy={busy} send={send} />}
    </>}
  </>
}

function ClientPairing({ view, busy, send }: { view: View; busy: boolean; send: Send }) {
  const { t } = useLocale()
  const [provider, choose] = useState<string>(clients[0])
  const [code, setCode] = useState("")
  const [open, toggle] = useState(false)
  return <div className="space-y-2 rounded-lg border p-3 text-sm">
    <p className="font-medium">{t("Desktop clients")}</p>
    <p>{clients.map(id => t(names[id])).join(" · ")}</p>
    {clients.filter(id => view.available.includes(id)).map(id =>
      <Button key={id} variant="outline" size="xs" disabled={busy}
        onClick={() => { void send({ action: "disconnect", provider: id }) }}>{t("Disconnect {name}", { name: t(names[id]) })}</Button>)}
    <Button variant="secondary" size="sm" aria-expanded={open} onClick={() => toggle(!open)}>{t("Pair client")}</Button>
    {open && <>
      <p className="text-xs text-muted-foreground">{t("In your client, load the matching configuration from the connectors folder and request a pairing code. Pair within two minutes. Ask the client to fetch its turns and send text replies. Clients are not woken automatically.")}</p>
      <div className="flex flex-wrap gap-2">
        <select className={field + " max-w-40"} aria-label={t("Desktop clients")} value={provider}
          onChange={e => choose(e.target.value)}>
          {clients.map(id => <option key={id} value={id}>{t(names[id])}</option>)}
        </select>
        <input className={field + " max-w-32"} aria-label={t("Pairing code")} placeholder={t("Pairing code")}
          autoComplete="off" inputMode="numeric" value={code} maxLength={8} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} />
        <Button disabled={busy || code.length !== 8 || view.available.some(id => id === provider)}
          onClick={async () => { if (await send({ action: "pair", provider, code })) { setCode(""); toggle(false) } }}>{t("Pair")}</Button>
      </div>
    </>}
  </div>
}

function DiscussionForm({ view, busy, send }: { view: View; busy: boolean; send: Send }) {
  const { locale, t } = useLocale()
  const current = view.task?.status === "running" ? view.task : null
  const [members, setMembers] = useState<Participant[]>(() => current?.members ?? view.available
    .filter(id => id === "deepseek" || id === "qwen").map((id, role) => ({ id, role })))
  const [host, setHost] = useState<Provider | undefined>(members[0]?.id)
  const [mode, setMode] = useState("free")
  const [rounds, setRounds] = useState(2)
  const [seconds, setSeconds] = useState(120)
  const [summarize, setSummarize] = useState(true)
  const [consent, setConsent] = useState(false)
  const [text, setText] = useState("")
  const invalid = mode === "debate" && members.length < 2
  const moderator = members.find(m => m.id === host)?.id ?? members[0]?.id
  const submit = async () => {
    const success = await send(current ? { action: "interrupt", id: current.id, text, consent }
      : { action: "start", members, host: moderator, mode, rounds, seconds, summarize, consent, text, locale })
    if (success) { setText(""); setConsent(false) }
  }
  if (!current && !view.available.length) return <div className="space-y-3 rounded-xl border p-4">
    <h3 className="font-medium">{t("No models configured")}</h3>
    <p className="text-muted-foreground">{t("Use the local setup guide to bind a model to this account. Group members can still follow and interrupt active discussions.")}</p>
    <p><strong>{t("API models")}</strong> · {apiModels.map(id => t(names[id])).join(" · ")}</p>
    <p><strong>{t("Native agents")}</strong> · {nativeAgents.map(id => t(names[id])).join(" · ")}</p>
    <p><strong>{t("Cloud agents")}</strong> · {t(names.bailian)}</p>
    <><ClientPairing view={view} busy={busy} send={send} /><ModelGuide viewer={view.viewer} /></>
  </div>
  return <div className="min-w-0 space-y-2.5">
    {!current && <>
      <fieldset className="space-y-2">
        <legend className="mb-1 font-medium">{t("Participant roles")}</legend>
        <p className="text-xs text-muted-foreground">{t("Check each additional participant before sending. Each turn may incur charges.")}</p>
        {nativeAgents.some(id => view.available.includes(id)) &&
          <p className="text-xs text-muted-foreground">{t("Native participants are experimental. If you update a program, configure it again to verify the new file.")}</p>}
        {view.available.map(id => {
          const member = members.find(m => m.id === id)
          return <div key={id} className="flex items-center justify-between gap-3">
            <label className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={!!member}
              onChange={() => setMembers(member ? members.filter(m => m.id !== id) : [...members, { id, role: 0 }])} />
              {t(names[id])}</label>
            <select className={field + " max-w-36"} aria-label={t("Role for {name}", { name: t(names[id]) })}
              value={member?.role ?? 0} disabled={!member}
              onChange={e => setMembers(members.map(m => m.id === id ? { id, role: Number(e.target.value) } : m))}>
              {roles.map((role, i) => <option key={role} value={i}>{t(role)}</option>)}
            </select>
          </div>
        })}
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        <label className={labelClass}>{t("Discussion format")}<select className={field} value={mode} onChange={e => setMode(e.target.value)}>
          <option value="free">{t("Free discussion")}</option><option value="debate">{t("Round-robin debate")}</option>
        </select></label>
        <label className={labelClass}>{t("Discussion host")}<select className={field} value={moderator ?? ""} onChange={e => setHost(e.target.value as Provider)}>
          {members.map(m => <option key={m.id} value={m.id}>{t(names[m.id])}</option>)}
        </select></label>
        <label className={labelClass}>{t("Round limit")}<select className={field} value={rounds} onChange={e => setRounds(Number(e.target.value))}>
          {[1,2,3,4,5,6,7,8].map(n => <option key={n}>{n}</option>)}
        </select></label>
        <label className={labelClass}>{t("Time limit")}<select className={field} value={seconds} onChange={e => setSeconds(Number(e.target.value))}>
          {[30,60,120,300].map(n => <option key={n} value={n}>{t("{count} seconds", { count: n })}</option>)}
        </select></label>
      </div>
      <label className="flex items-center gap-2"><input type="checkbox" checked={summarize} onChange={e => setSummarize(e.target.checked)} />{t("Ask the host to summarize")}</label>
      <p className="text-xs text-muted-foreground">{t("One round allows one reply per selected model. The host may add a final summary.")}</p>
      {invalid && <p role="alert">{t("Select two or more models for a debate.")}</p>}
    </>}
    <div className="flex flex-wrap gap-1">
      {members.map(m => <Button key={m.id} size="xs" variant="secondary" disabled={busy}
        onClick={() => setText("@" + t(names[m.id]) + " " + text.slice(0, 2000 - t(names[m.id]).length - 2))}>@{t(names[m.id])}</Button>)}
    </div>
    <textarea className="block min-h-16 w-full resize-y rounded-lg border border-input bg-background p-2"
      maxLength={2000} value={text} disabled={busy} onChange={e => setText(e.target.value)}
      aria-label={t("Discussion topic")} placeholder={current ? t("What should change?") : t("Describe a task or @ a participant")} />
    <label className="flex items-start gap-2 py-1 text-xs text-muted-foreground"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
      {current ? t("This cancels the current reply and sends your update to the models.") : t("I agree to send this discussion to the selected providers. Charges may apply.")}</label>
    <div className="sticky bottom-0 z-10 rounded-lg bg-card p-1">
      <Button className="h-9 w-full" disabled={busy || invalid || (!current && members.some(m => !view.available.includes(m.id))) || !consent || !text.trim() || !members.length}
        onClick={() => { void submit() }}>{current ? t("Interrupt and send") : t("Start discussion")}</Button>
    </div>
    {!current && <><ClientPairing view={view} busy={busy} send={send} /><ModelGuide viewer={view.viewer} /></>}
    {current && <p className="text-xs text-muted-foreground">{t("Close this panel to keep the discussion running in the background.")}</p>}
  </div>
}
