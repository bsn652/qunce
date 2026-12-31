// Modified by Qunce to preserve error context across language changes.
import { filterPreviewError } from "@/i18n/filter-feedback"
import type { PiiResult } from "@alook/shared"
import { communityKeys } from "@/lib/query-keys"
import type { BotPiiState } from "@/hooks/community/use-bot-pii"
import type { PresenceMachineEventContext } from "./handler-context"

export function handleBotPii(event: { machineId: string; botId: string; requestId: string; result: PiiResult }, { queryClient }: PresenceMachineEventContext) {
  const key = communityKeys.botPii(event.machineId, event.botId)
  const pending = queryClient.getQueryData<BotPiiState>(key)
  if (pending?.status !== "pending" || pending.requestId !== event.requestId) return
  const result = event.result
  const preview = pending.operation === "preview"
  if (result.status === "complete") {
    const hasVerdict = result.output !== undefined || result.triggeredFilters !== undefined
    queryClient.setQueryData<BotPiiState>(key, {
      requestId: event.requestId, operation: pending.operation, snapshot: result.snapshot,
      status: preview && !hasVerdict ? "error" : "complete",
      output: preview ? result.output : undefined,
      triggeredFilters: preview && hasVerdict ? result.triggeredFilters : undefined,
      error: preview && !hasVerdict ? "Could not read the test result. Run it again." : undefined,
    })
    return
  }
  const snapshot = result.snapshot ?? pending.snapshot
  const filterName = snapshot?.plugins.find(plugin => plugin.id === result.pluginId)?.name
  const failure = preview && result.code !== "PII_CONFLICT" && result.code !== "PII_PLUGIN_NOT_FOUND"
    ? { code: result.code, name: filterName } : undefined
  queryClient.setQueryData<BotPiiState>(key, {
    requestId: event.requestId, operation: pending.operation, status: "error", snapshot,
    previewFailure: failure,
    uncertain: !preview && !result.snapshot,
    error: result.code === "PII_CONFLICT" ? "Filters changed elsewhere. Review the updated list and try again."
      : result.code === "PII_PLUGIN_NOT_FOUND" ? "This filter was removed. Reload to refresh the list."
      : failure ? filterPreviewError("en", failure)
      : "Filters are unavailable. Reload to try again.",
  })
}
