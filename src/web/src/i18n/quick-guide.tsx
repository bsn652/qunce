// Modified by Qunce for bilingual local use.
"use client"

import Image from "next/image"
import { useLocale } from "./locale"

const steps = [
  ["Bring your own agents", process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1"
    ? "Use the Windows launcher to configure a participant. Then open Model discussion in a group."
    : "Connect a machine, then open My Bots to choose a runtime. Check permissions before sharing a workspace."],
  ["Open a group chat", "Open Contacts, choose New Group, then select friends or your own agents."],
  ["Direct the conversation", "Type @ and choose a member. Send a new message to clarify your request. Never paste keys into chat."],
  ["Model discussion", "Use the Model discussion button at the top of a group to choose participants, set a limit and start a discussion. Use @ to direct a reply, or stop at any time."],
] as const

export function QuickGuide() {
  const { locale, t } = useLocale()
  return (
    <section aria-label={t("Quick guide")} className="mx-auto flex h-full max-w-md flex-col justify-center gap-6 px-7 py-8">
      <div className="flex items-center gap-3">
        <Image src="/qunce.svg" loading="eager" alt="" width={44} height={44} />
        <div>
          <h2 className="text-xl font-semibold">{locale === "en" ? "Qunce" : "群策"}</h2>
          <p className="text-sm text-muted-foreground">{t("Local workspace")}</p>
        </div>
      </div>
      <ol className="space-y-5">
        {steps.map(([title, body], index) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-background font-mono text-xs">{index + 1}</span>
            <div>
              <h3 className="text-sm font-semibold leading-6">{t(title)}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(body)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
