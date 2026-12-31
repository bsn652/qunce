// Qunce. Check rendered names and numbers with real language changes.
import { afterEach, describe, expect, it } from "vitest"
import { act, fireEvent, render, screen } from "@/test/react-dom-harness"
import { BotAvatarPickerDialog } from "@/components/avatar/bot-avatar-picker-dialog"
import { formatActiveDuration, formatCompactTokens, formatUsageDayLabel } from "@/components/community/bots/bot-token-usage-format"
import { formatCycleUnit } from "@/components/community/bots/plan-token-capacity-view"
import { LanguagePicker, LanguageProvider } from "./locale"
import { storageKey } from "./messages"

afterEach(() => {
  localStorage.removeItem(storageKey)
  act(() => { window.dispatchEvent(new StorageEvent("storage", { key: storageKey })) })
})

describe("中文界面与英文界面", () => {
  it("uses the selected language on the actual avatar picker button", () => {
    render(<LanguageProvider>
      <LanguagePicker />
      <BotAvatarPickerDialog image={null} onChange={() => {}} />
    </LanguageProvider>)
    expect(screen.getByRole("button", { name: "选择智能体头像" })).toBeVisible()
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "en" } })
    expect(screen.getByRole("button", { name: "Choose bot avatar" })).toBeVisible()
  })

  it("keeps usage dates, compact amounts and durations independent of machine settings", () => {
    render(<LanguageProvider><LanguagePicker /></LanguageProvider>)
    expect(formatUsageDayLabel("2026-12-11")).toBe("12月11日")
    expect(formatActiveDuration(0)).toBe("0分钟")
    expect(formatActiveDuration(5000)).toBe("5秒")
    expect(formatActiveDuration(3660000)).toBe("1小时1分钟")
    expect(formatCycleUnit("7 days")).toBe("/周")
    expect(formatCycleUnit("2 hours")).toBe("/2小时")
    expect(formatCompactTokens(145000)).toBe("14.5万")
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "en" } })
    expect(formatUsageDayLabel("2026-12-11")).toBe("Dec 11")
    expect(formatActiveDuration(3660000)).toBe("1h 1m")
    expect(formatCycleUnit("7 days")).toBe("/wk")
    expect(formatCompactTokens(145000)).toBe("145K")
  })
})
