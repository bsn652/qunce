import { describe, it, expect } from "vitest"
import {
  formatAwakeDuration,
  formatExpiryTime,
  formatInviteExpiry,
  formatRelativeTime,
} from "./format-time"

describe("formatExpiryTime", () => {
  const now = Date.parse("2026-12-10T12:00:00.000Z")

  it("returns 'expired' for past timestamps and 'in\u00A0<1m' for imminent expirations", () => {
    expect(formatExpiryTime("2026-12-10T11:59:59.000Z", now)).toBe("expired")
    expect(formatExpiryTime("2026-12-10T12:00:00.000Z", now)).toBe("expired")
    expect(formatExpiryTime("2026-12-10T12:00:30.000Z", now)).toBe("in\u00A0<1m")
  })

  it("formats future minutes, hours, and days cleanly with non-breaking spaces", () => {
    expect(formatExpiryTime("2026-12-10T12:30:00.000Z", now)).toBe("in\u00A030m")
    expect(formatExpiryTime("2026-12-10T18:00:00.000Z", now)).toBe("in\u00A06h")
    expect(formatExpiryTime("2026-12-11T12:00:00.000Z", now)).toBe("in\u00A01d")
    expect(formatExpiryTime("2026-12-17T12:00:00.000Z", now)).toBe("in\u00A07d")
    expect(formatExpiryTime("2027-01-09T11:58:00.000Z", now)).toBe("in\u00A030d")
  })

  it("returns original input string for invalid timestamps", () => {
    expect(formatExpiryTime("not-a-date", now)).toBe("not-a-date")
  })

  it("formats invite expiry labels for permanent, expired, and active links", () => {
    expect(formatInviteExpiry(null, now)).toBe("never expires")
    expect(formatInviteExpiry(undefined, now)).toBe("never expires")
    expect(formatInviteExpiry("2026-12-10T11:59:59.000Z", now)).toBe("expired")
    expect(formatInviteExpiry("2026-12-17T12:00:00.000Z", now)).toBe("expires in\u00A07d")
  })
})

describe("群策的时间和邀请提示", () => {
  it("同一次调用可以独立指定界面语言", () => {
    const now = Date.UTC(2026, 11, 29)
    const next = new Date(now + 2 * 3600_000).toISOString()
    expect(formatInviteExpiry(next, now, "zh-CN")).toBe("2 小时后到期")
    expect(formatInviteExpiry(next, now, "en")).toBe("expires in\u00A02h")
    expect(formatInviteExpiry(next, now + 86400_000, "zh-CN")).toBe("已过期")
    expect(formatInviteExpiry(null, now, "zh-CN")).toBe("永不过期")
    expect(formatRelativeTime(new Date(Date.now() - 65 * 60_000).toISOString(), "zh-CN")).toBe("1 小时前")
    expect(formatAwakeDuration(new Date(Date.now() - 4 * 60_000).toISOString(), "zh-CN")).toBe("已运行 4 分钟")
    expect(formatRelativeTime(new Date(now - 365 * 86400_000).toISOString(), "zh-CN")).not.toMatch(/[a-z]/i)
  })
})

describe("formatRelativeTime", () => {
  it("handles invalid, recent, and elapsed timestamps with non-breaking spaces", () => {
    expect(formatRelativeTime("invalid-date")).toBe("invalid-date")
    expect(formatRelativeTime(new Date(Date.now() - 5_000).toISOString())).toBe("now")
    expect(formatRelativeTime(new Date(Date.now() - 5 * 60_000).toISOString())).toBe("5m\u00A0ago")
    expect(formatRelativeTime(new Date(Date.now() - 2 * 3_600_000).toISOString())).toBe("2h\u00A0ago")
    expect(formatRelativeTime(new Date(Date.now() - 3 * 86_400_000).toISOString())).toBe("3d\u00A0ago")
  })
})

describe("formatAwakeDuration", () => {
  it("binds Awake and duration values with a non-breaking space", () => {
    expect(formatAwakeDuration("invalid-date")).toBe("")
    expect(formatAwakeDuration(new Date(Date.now() - 10_000).toISOString())).toBe("Awake\u00A0<1m")
    expect(formatAwakeDuration(new Date(Date.now() - 7 * 60_000).toISOString())).toBe("Awake\u00A07m")
    expect(formatAwakeDuration(new Date(Date.now() - 2 * 3_600_000).toISOString())).toBe("Awake\u00A02h")
    expect(formatAwakeDuration(new Date(Date.now() - 3 * 86_400_000).toISOString())).toBe("Awake\u00A03d")
  })
})
