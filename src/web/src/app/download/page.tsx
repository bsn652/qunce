// Modified by Qunce for local bilingual help.
import { LocalHelp } from "@/i18n/local-help"
import { DownloadPageClient } from "@/components/download/download-page-client"
import { BRAND_SLOGAN } from "@/lib/brand-copy"
import { buildPublicPageMetadata } from "@/lib/seo/public-page-metadata"

export const metadata = process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1"
  ? { title: { absolute: "群策电脑版 · 群策" }, robots: { index: false, follow: false } }
  : buildPublicPageMetadata({
  title: `Download Alook | ${BRAND_SLOGAN}`,
  description: "Download the Alook app for macOS, Windows, Linux, iOS, and Android. Chat with your team, friends, and AI agents like Claude Code and Codex in one place.",
  path: "/download",
})

export default function DownloadPage() {
  if (process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1") return <LocalHelp page="download" />
  return <DownloadPageClient />
}
