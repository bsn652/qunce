// Modified by Qunce for bilingual local use.
"use client"
import { useLocale } from "@/i18n/locale"

import { ArrowRight } from "@/components/icons/lucide"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { trackPaywallUpgradeClick, useTrackPaywallHit } from "@/hooks/community/use-analytics-timer"
import type { MachineCapacitySummary } from "@alook/shared"
import {
  CAPACITY_USAGE_TRIGGER_CLASS,
  CapacityUsagePopoverBody,
  CapacityUsageTriggerContent,
} from "@/components/community/bots/bot-active-summary"
import {
  buildCapacityLimitCopy,
  CapacityLimitFooterActions,
  PlanUpgradeTierList,
  type CapacityLimitDialogProps,
} from "@/components/community/billing/plan-upgrade-prompts"

export function MachineCapacityUsage({ summary, onViewPlan }: { summary: MachineCapacitySummary | null; onViewPlan: () => void }) {
  const { t, label } = useLocale()
  const online = summary?.onlineCount ?? 0
  const owned = summary?.ownedCount ?? 0
  const limit = summary?.limit ?? 0
  const name = summary?.isFounder ? t("Founder") : label(summary?.plan.displayName ?? "")
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        render={
          <button
            type="button"
            data-testid="machine-plan-summary"
            disabled={!summary}
            aria-label={summary ? t("Online machines: {online} of {limit} allowed, {owned} owned, {plan} plan", { online, limit, owned, plan: name }) : t("Online machines loading")}
            className={CAPACITY_USAGE_TRIGGER_CLASS}
          >
            <CapacityUsageTriggerContent kind="machine" summary={summary} inUse={online} loadingLabel={t("Online machines")} />
          </button>
        }
      />
      <PopoverContent className="w-64 overflow-hidden p-0" side="bottom" align="start">
        <CapacityUsagePopoverBody
          heading={t("Online machines")}
          planName={name}
          inUse={online}
          limit={limit}
          inUseAriaLabel={t("{count} of {total} online machine slots used", { count: online, total: limit })}
          ownedLabel={t(owned === 1 ? "{count} machine owned" : "{count} machines owned", { count: owned })}
          footer={<PopoverClose onClick={onViewPlan} render={<Button variant="ghost" size="sm" className="-mx-2 min-h-11 justify-between sm:min-h-8" />}>{t("View plan")}<ArrowRight className="size-3.5" /></PopoverClose>}
        />
      </PopoverContent>
    </Popover>
  )
}

export function MachineLimitDialog({ open, onOpenChange, onViewPlan, reconnect = false, ...copyProps }: CapacityLimitDialogProps & { reconnect?: boolean }) {
  const { locale } = useLocale()
  useTrackPaywallHit(open, "machine_limit")
  const { tiers, upgradeable, title, description } = buildCapacityLimitCopy({ ...copyProps, kind: "machine", reconnect }, locale)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="machine-limit-modal">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <PlanUpgradeTierList kind="machine" tiers={tiers} />
        <DialogFooter>
          <CapacityLimitFooterActions upgradeable={upgradeable} onClose={() => onOpenChange(false)} onViewPlan={() => { trackPaywallUpgradeClick("machine_limit"); onViewPlan() }} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
