// Modified by Qunce for bilingual local use.
"use client"
import { useLocale } from "@/i18n/locale"

import type { BillingSummary } from "@alook/shared"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

export function FounderPlanChangeDialog({ offer, busy, confirmDisabled = false, onCancel, onConfirm }: {
  offer: BillingSummary["offers"][number] | null
  busy: boolean
  confirmDisabled?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t, label } = useLocale()
  return <Dialog open={offer !== null} onOpenChange={(open) => { if (!open && !busy) onCancel() }}>
    <DialogContent className="sm:max-w-md" showCloseButton={!busy}>
      <DialogHeader>
        <DialogTitle>{t("Leave Founder for")} {label(offer?.plan.displayName ?? "")}?</DialogTitle>
        <DialogDescription>{t("Completing this purchase permanently ends your Founder access. You can’t restore it, even if you later cancel your subscription. If you leave checkout without paying, you keep Founder.")}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" disabled={busy} onClick={onCancel}>{t("Keep Founder")}</Button>
        <Button disabled={busy || confirmDisabled} onClick={onConfirm}>{busy ? t("Opening…") : t("Continue to checkout")}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
