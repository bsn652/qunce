// Qunce. Keep upstream marketing, pricing and legal claims out of the local preview.
"use client"

import Image from "next/image"
import { LanguagePicker, useLocale } from "./locale"
import { LocalNotice } from "./local-notices"

const pages = {
  download: "Qunce for Windows",
  contact: "Help and support",
  privacy: "Local privacy notice",
  terms: "Local use guide",
} as const

export function ModelGuide({ viewer }: { viewer?: string }) {
  const { t } = useLocale()
  return (
    <details className="space-y-2 text-sm">
      <summary className="cursor-pointer font-medium">{t("Model setup guide")}</summary>
      {viewer && <p className="my-2">{t("Local account ID")} <code className="select-all wrap-anywhere">{viewer}</code></p>}
      <p>{t("Open the Windows launcher, choose Configure models and enter your local account ID. Choose a provider and an enabled model. For Qwen, use a Beijing workspace.")}</p>
      <p>{t("Enter the key only at the hidden prompt in the launcher. Restart Qunce to load it. Never paste it in a chat.")}</p>
      <p>{t("Only the account that configured a model can start a discussion with it. Other members of the group can read the discussion, interrupt or stop it.")}</p>
      <h3 className="font-medium">{t("Availability")}</h3>
      <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
        <li>{t("For Codex CLI or Claude Code, choose the official program you installed and a model enabled for your own API key. These participants only discuss text. They do not reuse your desktop account.")}</li>
        <li>{t("Native participants are experimental. If you update a program, configure it again to verify the new file.")}</li>
        <li>{t("Use a standard Zhipu API key, not a coding subscription. Enter the model ID authorized for your account.")}</li>
        <li>{t("For Bailian, use a published Beijing application ID and its own key. Only connect a text agent without external actions.")}</li>
        <li>{t("Qoder CN and CodeBuddy China require a trusted local executable and their own token or key. Program versions and accounts need verification.")}</li>
        <li>{t("In your client, load the matching configuration from the connectors folder and request a pairing code. Pair within two minutes. Ask the client to fetch its turns and send text replies. Clients are not woken automatically.")}</li>
        <li>{t("Kimi Code is pending verification.")}</li>
      </ul>
    </details>
  )
}

export function LocalHelp({ page }: { page: keyof typeof pages }) {
  const { t, locale } = useLocale()
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-6 py-12 leading-relaxed text-foreground sm:py-20">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <span className="flex items-center gap-2 text-xl font-semibold">
          <Image alt="" src="/qunce.svg" width={36} height={36} />
          {locale === "zh-CN" ? "群策" : "Qunce"}
        </span>
        <LanguagePicker />
      </header>
      <h1 className="font-heading text-3xl font-semibold">{t(pages[page])}</h1>
      {page === "privacy" || page === "terms" ? <LocalNotice privacy={page === "privacy"} /> : (
        <article className="space-y-4">
          {page === "download" ? <>
            <p>{t("This independent preview has not been publicly released. Use the package built from this project. Upstream downloads cannot install or update this preview.")}</p>
            <p>{t("After installing the dependencies, open the launcher and choose Start. Keep its window open while you work. Close the service before moving the project folder.")}</p>
            <p>{t("Use the Windows launcher to configure a participant. Then open Model discussion in a group.")}</p>
          </> : <>
            <p>{t("Check that you opened the local address shown by the launcher. If a discussion fails, verify your group membership, model access and network settings.")}</p>
            <p>{t("Report problems to the maintainer of this copy. Include the screen name and steps to reproduce. Remove conversation text, account details, keys and tokens from screenshots.")}</p>
          </>}
          <ModelGuide />
        </article>
      )}
      <a className="inline-block rounded-lg bg-primary px-4 py-2 text-primary-foreground" href="/sign-in">{t("Open local workspace")}</a>
    </main>
  )
}
