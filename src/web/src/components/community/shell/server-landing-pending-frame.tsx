// Modified by Qunce for bilingual local use.
import { useLocale } from "@/i18n/locale"
import { UnresolvedMainSkeleton } from "./unresolved-main-skeleton"

export function ServerLandingPendingFrame() {
  const { t } = useLocale()
  return (
    <main
      aria-busy="true"
      aria-label={t("Loading server")}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <UnresolvedMainSkeleton />
    </main>
  )
}
