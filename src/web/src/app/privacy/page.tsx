// Modified by Qunce for local bilingual help.
import { LocalHelp } from "@/i18n/local-help"
import { buildPublicPageMetadata } from "@/lib/seo/public-page-metadata"
import {
  PRIVACY_POLICY,
  PrivacyPolicyContent,
} from "@/components/privacy/privacy-policy-content"

export const metadata = process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1"
  ? { title: { absolute: "本地隐私说明 · 群策" }, robots: { index: false, follow: false } }
  : buildPublicPageMetadata({
  title: `${PRIVACY_POLICY.title} — Alook`,
  description: "Read how Alook collects, uses, stores, and protects personal information, including account data, cookies, analytics choices, and your privacy rights.",
  path: "/privacy",
})

export default function PrivacyPage() {
  if (process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1") return <LocalHelp page="privacy" />
  return (
    <main className="mx-auto max-w-3xl px-6 pt-12 pb-28 sm:pt-24">
      <h1 className="mb-4 text-4xl font-semibold tracking-tight sm:text-5xl">
        {PRIVACY_POLICY.title}
      </h1>
      <PrivacyPolicyContent showAnalyticsChoices />
    </main>
  )
}
