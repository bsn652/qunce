// Modified by Qunce for bilingual local use.
"use client"
import { currentText } from "@/i18n/messages"
import { useLocale } from "@/i18n/locale"

import { useAtom, useCreateAtom } from "@tanstack/react-store";

import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  bugReportErrorMessage,
  type BugReportPhase,
  type BugReportUiErrorCode,
  useBotBugReport,
} from "@/hooks/community/use-bot-bug-report"
import { tid } from "@/lib/community/testids"
import { copyTextToClipboard } from "@/lib/clipboard"

type BugIdentity = { id: string; name: string }

type DialogViewProps = {
  bot: BugIdentity
  open: boolean
  phase: BugReportPhase
  isSubmitting: boolean
  reportId: string | null
  errorCode: BugReportUiErrorCode | null
  onConfirm: () => void | Promise<void>
  onOpenChange: (open: boolean) => void
}

type BugReportDialogProps =
  | (Pick<DialogViewProps, "bot" | "open" | "onOpenChange"> & { phase?: never })
  | DialogViewProps

function statusTitle(phase: BugReportPhase, errorCode: BugReportUiErrorCode | null): string {
  if (phase === "failed" && errorCode === "rate_limited") return currentText("A report was sent recently")
  if (phase === "collecting") return currentText("Gathering app logs")
  if (phase === "uploaded") return currentText("Report uploaded")
  if (phase === "timeout") return currentText("Collection timed out")
  return currentText("Report failed")
}

function ReportIdCopy({ reportId }: { reportId: string }) {
  const { t } = useLocale()
  const [copyStatus, setCopyStatus] = useAtom(useCreateAtom<"idle" | "copied" | "failed">("idle"))

  const copy = async () => {
    try {
      await copyTextToClipboard(reportId)
      setCopyStatus("copied")
    } catch {
      setCopyStatus("failed")
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-foreground">{t("Report ID")}</span>
      <code className="font-mono text-xs text-muted-foreground">{reportId}</code>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 px-2 text-xs"
        aria-label={t("Copy report ID")}
        onClick={() => void copy()}
      >
        {t("Copy")}
      </Button>
      {copyStatus === "copied" && <span className="text-xs text-muted-foreground">{t("Copied")}</span>}
      {copyStatus === "failed" && (
        <span className="text-xs text-muted-foreground">{t("Couldn’t copy. Select the ID instead.")}</span>
      )}
    </div>
  )
}

function BugReportDialogView(props: DialogViewProps) {
  const { t } = useLocale()
  const status = props.phase !== "confirm" && props.phase !== "submitting"
  const submitLabel = props.phase === "failed" || props.phase === "timeout"
    ? t("Try again")
    : props.isSubmitting
      ? t("Submitting…")
      : t("Send report")
  const showSubmit = props.phase !== "collecting"
    && props.phase !== "uploaded"
    && !(props.phase === "failed" && props.errorCode === "rate_limited")

  return (
    <AlertDialog open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialogContent data-testid={tid.botReportProblemDialog}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("Report a problem with")} {props.bot.name}?</AlertDialogTitle>
          <AlertDialogDescription className="space-y-3 text-left">
            <span className="block">
              {t("We’ll only send app logs to help figure out what went wrong.")}
            </span>
            <span className="block">
              {t("We won’t read or upload your agent’s local chat history or files.")}
            </span>
            <span className="block">{t("Reports are deleted after 7 days.")}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>

        {status && (
          <div
            data-testid={tid.botReportProblemStatus}
            className="rounded-md bg-muted/60 px-3 py-2 text-sm"
          >
            <p className="font-medium text-foreground">{statusTitle(props.phase, props.errorCode)}</p>
            {props.phase === "failed" && (
              <p className="mt-1 text-muted-foreground">
                {bugReportErrorMessage(props.errorCode)}
              </p>
            )}
            {props.reportId && (
              <ReportIdCopy key={props.reportId} reportId={props.reportId} />
            )}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel>{t("Close")}</AlertDialogCancel>
          {showSubmit && (
            <Button
              data-testid={tid.botReportProblemSubmit}
              disabled={props.isSubmitting}
              onClick={() => void props.onConfirm()}
            >
              {submitLabel}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function ConnectedBugReportDialog({
  bot,
  open,
  onOpenChange,
}: Pick<DialogViewProps, "bot" | "open" | "onOpenChange">) {
  const { state, confirm } = useBotBugReport({ agentId: bot.id, open })
  return (
    <BugReportDialogView
      bot={bot}
      open={open}
      phase={state.phase}
      isSubmitting={state.phase === "submitting"}
      reportId={state.reportId}
      errorCode={state.errorCode}
      onConfirm={confirm}
      onOpenChange={onOpenChange}
    />
  )
}

export function BugReportDialog(props: BugReportDialogProps) {
  if (props.phase !== undefined) return <BugReportDialogView {...props} />
  return <ConnectedBugReportDialog {...props} />
}
