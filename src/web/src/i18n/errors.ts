// Qunce. Only translate errors at presentation boundaries, never arbitrary conversation text.
import { translate, zh, type Locale, type Message } from "./messages"

type StatusMessage = Exclude<Message, `${string}{${string}}${string}`>
const statusLabel = new Map<number, StatusMessage>([
  [0, "Failed to fetch"], [401, "Sign in again to continue."],
  [403, "You do not have permission to perform this action."],
  [404, "The requested item is no longer available."],
  [408, "This request timed out. Try again."],
  [429, "Too many requests. Try again later."],
  [504, "This request timed out. Try again."],
])

const sensitive = /(?:\b(?:bearer|basic)\s+\S+|\bsk-[\w-]{8,}|\b(?:api[_-]?key|access[_-]?token|password|cookie|authorization)\s*[:=]|-----BEGIN .*PRIVATE KEY-----)/i

export function presentError(locale: Locale, reason: string | undefined, fallback: string, status?: number) {
  const code = reason?.trim() ?? ""
  const safe = !sensitive.test(code) && code.length <= 240 && !/[\r\n]/.test(code)
  if (locale === "en") {
    if (safe && code) return code
    return sensitive.test(fallback) ? "Could not complete this action. Try again." : fallback
  }
  if (safe && Object.hasOwn(zh, code)) return zh[code as Message]
  const statusKey = status === undefined ? undefined : statusLabel.get(status)
  if (statusKey) return translate(locale, statusKey)
  if (Object.hasOwn(zh, fallback)) return zh[fallback as Message]
  if (!sensitive.test(fallback) && /\p{Script=Han}/u.test(fallback) && !/[a-z]/i.test(fallback)) return fallback
  if (status && status >= 500) return translate(locale, "The service is temporarily unavailable. Try again later.")
  return translate(locale, "Could not complete this action. Try again.")
}
