// Modified by Qunce for local bilingual help.
import { LocalHelp } from "@/i18n/local-help"
import { buildPublicPageMetadata } from "@/lib/seo/public-page-metadata"
import { TERMS_OF_SERVICE } from "@/lib/terms"
import { TermsContent } from "@/components/terms/terms-content"

export const metadata = process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1"
  ? { title: { absolute: "本地使用说明 · 群策" }, robots: { index: false, follow: false } }
  : buildPublicPageMetadata({
  title: `${TERMS_OF_SERVICE.title} — Alook`,
  description: "Read Alook’s Terms of Service, including your account responsibilities, content rights and acceptable use.",
  path: "/terms",
})

export default function TermsPage() {
  if (process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1") return <LocalHelp page="terms" />
  return (
    <main className="mx-auto max-w-3xl px-6 pt-12 pb-28 sm:pt-24">
      <h1 className="mb-4 text-4xl font-semibold tracking-tight sm:text-5xl">{TERMS_OF_SERVICE.title}</h1>
      <TermsContent />
    </main>
  )
}
