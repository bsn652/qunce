// Modified by Qunce for bilingual interface copy.
"use client"
import { useLocale } from "@/i18n/locale"

import type { ReactNode } from "react"
import type { LoadControl } from "./lazy-feedback"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

export function LoadingOverlay({ dismiss, children }: { dismiss: () => void; children: ReactNode }) {
  const { t } = useLocale()
  return (
    <Dialog open onOpenChange={open => { if (!open) dismiss() }}>
      <DialogContent showCloseButton={false} className="p-1">
        <DialogTitle className="sr-only">{t("Couldn't load")}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  )
}

export function overlayLoad(dismiss: () => void, active = true): LoadControl {
  return {
    active,
    dismiss,
    wrapStatus: status => <LoadingOverlay dismiss={dismiss}>{status}</LoadingOverlay>,
  }
}
