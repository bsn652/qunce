// Modified by Qunce for bilingual feedback and controls.
import { documentLocale, translate, type Locale } from "@/i18n/messages"


function formats(locale: Locale) {
  const date = { month: "short", day: "numeric", year: "numeric" } as const
  const time = { hour: "numeric", minute: "2-digit" } as const
  return {
    time: new Intl.DateTimeFormat(locale, time),
    date: new Intl.DateTimeFormat(locale, date),
    full: new Intl.DateTimeFormat(locale, { ...date, ...time }),
  }
}
const byLocale = { en: formats("en"), "zh-CN": formats("zh-CN") }

function isToday(d: Date) {
  const now = new Date()
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
}

function isYesterday(d: Date) {
  const y = new Date()
  y.setDate(y.getDate() - 1)
  return d.getFullYear() === y.getFullYear() && d.getMonth() === y.getMonth() && d.getDate() === y.getDate()
}

export function formatMessageTime(iso: string | undefined, locale: Locale = documentLocale()): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  if (isToday(d)) return byLocale[locale].time.format(d)
  if (isYesterday(d)) return translate(locale, "Yesterday {time}", { time: byLocale[locale].time.format(d) })
  return byLocale[locale].full.format(d)
}

export function formatDateLabel(iso: string, locale: Locale = documentLocale()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  if (isToday(d)) return translate(locale, "Today")
  if (isYesterday(d)) return translate(locale, "Yesterday")
  return byLocale[locale].date.format(d)
}

export function formatRelativeTime(iso: string, locale: Locale = documentLocale()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const diffMs = Date.now() - d.getTime()
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 1) return translate(locale, "now")
  if (mins < 60) return translate(locale, "{count}m\u00A0ago", { count: mins })
  const hours = Math.floor(mins / 60)
  if (hours < 24) return translate(locale, "{count}h\u00A0ago", { count: hours })
  const days = Math.floor(hours / 24)
  if (days < 7) return translate(locale, "{count}d\u00A0ago", { count: days })
  return byLocale[locale].date.format(d)
}

/**
 * Format a future expiration timestamp (e.g., server invite expiry) as a
 * human-readable remaining duration ("in 30m", "in 7d", "in 30d") or
 * "expired" once past.
 */
export function formatExpiryTime(iso: string, nowMs = Date.now(), locale: Locale = documentLocale()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const diffMs = d.getTime() - nowMs
  if (diffMs <= 0) return translate(locale, "expired")
  const mins = Math.ceil(diffMs / 60_000)
  if (mins < 60) return mins <= 1 ? translate(locale, "in\u00A0<1m") : translate(locale, "in\u00A0{count}m", { count: mins })
  const hours = Math.round(diffMs / 3_600_000)
  if (hours < 24) return translate(locale, "in\u00A0{count}h", { count: hours })
  const days = Math.round(diffMs / 86_400_000)
  if (days <= 30) return translate(locale, "in\u00A0{count}d", { count: days })
  return translate(locale, "on {date}", { date: byLocale[locale].date.format(d) })
}

export function formatInviteExpiry(
  expiresAt: string | null | undefined,
  nowMs?: number,
  locale: Locale = documentLocale(),
): string {
  if (!expiresAt) return translate(locale, "never expires")
  const label = formatExpiryTime(expiresAt, nowMs, locale)
  return label === translate(locale, "expired") ? label : translate(locale, "expires {time}", { time: label })
}

// How long the agent has been awake since it last refreshed its context (nap /
// session reset), as a magnitude — "Awake 5m" / "Awake 17h" / "Awake 3d" (Gus
// #672/#674: the awake concept reads clearer than "Refreshed X ago"). Unlike
// formatRelativeTime this has no "ago" and no date fallback — it's an elapsed
// duration, so long-awake agents still read as a running count, not a date.
export function formatAwakeDuration(iso: string, locale: Locale = documentLocale()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const mins = Math.floor((Date.now() - d.getTime()) / 60_000)
  if (mins < 1) return translate(locale, "Awake\u00A0<1m")
  if (mins < 60) return translate(locale, "Awake\u00A0{count}m", { count: mins })
  const hours = Math.floor(mins / 60)
  if (hours < 24) return translate(locale, "Awake\u00A0{count}h", { count: hours })
  const days = Math.floor(hours / 24)
  return translate(locale, "Awake\u00A0{count}d", { count: days })
}

export function dateKey(iso: string | undefined): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
