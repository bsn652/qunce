// Modified by Qunce for bilingual local use.
"use client"
import { useLocale } from "@/i18n/locale"

import { AlertCircle } from "@/components/icons/lucide";
import { tid } from "@/lib/community/testids"
import { Button } from "@/components/ui/button"
import {
  reportOnlineRetryAction,
  useOnlineErrorSurfaceTelemetry,
} from "@/hooks/use-client-error-telemetry"

export function ConversationResolutionErrorFrame({
  retrying,
  onRetry,
  as: Element = "main",
  title = "Couldn't load this conversation",
  error,
  source,
  endpoint,
}: {
  retrying: boolean
  onRetry: () => void
  as?: "main" | "div"
  title?: string
  error?: unknown
  source?: string
  endpoint?: string
}) {
  const { t, label } = useLocale()
  useOnlineErrorSurfaceTelemetry(true, "conversation_resolution_error", "load_failed", {
    detail: title,
    error,
    source,
    endpoint,
  })
  const handleRetry = () => {
    reportOnlineRetryAction("conversation_resolution_error", "retry", {
      detail: title,
      error,
      source,
      endpoint,
    })
    onRetry()
  }
  return (
    <Element data-testid={tid.conversationLoadError} data-slot="conversation-load-error" className="flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-4 p-4 text-center">
      <div role="alert" className="flex w-full max-w-sm flex-col items-center gap-2">
        <div data-slot="empty-state-icon" className="mb-1 grid size-14 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><AlertCircle className="size-7" aria-hidden /></div>
        <p className="text-sm leading-snug font-medium">{label(title)}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{t("Check your connection and try again.")}</p>
      </div>
      <Button data-testid={tid.conversationLoadRetry} variant="outline" size="lg" className="min-w-24 px-4" onClick={handleRetry} disabled={retrying}>
        {retrying ? t("Retrying…") : t("Retry")}
      </Button>
    </Element>
  )
}
