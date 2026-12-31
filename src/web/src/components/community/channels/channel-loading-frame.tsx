// Modified by Qunce for bilingual local use.
import { useLocale } from "@/i18n/locale"
import { UnresolvedMainSkeleton } from "../shell/unresolved-main-skeleton"

export function ChannelLoadingFrame() {
  const { t } = useLocale()
  return (
    <div
      aria-busy="true"
      aria-label={t("Loading conversation")}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <UnresolvedMainSkeleton />
      <span className="sr-only">{t("Loading conversation")}</span>
    </div>
  )
}
