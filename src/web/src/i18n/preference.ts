// Qunce locale state shared by React and the non-UI API client.
import { defaultLocale, documentLocale, parseLocale, storageKey, type Locale } from "./messages"

const changed = "qunce:locale"
let volatileLocale: Locale | undefined

export function readLocale(fallback: Locale = defaultLocale): Locale {
  if (typeof window === "undefined") return documentLocale()
  if (volatileLocale) return volatileLocale
  try {
    return parseLocale(window.localStorage.getItem(storageKey) ?? fallback)
  } catch {
    return fallback
  }
}

export function selectLocale(locale: Locale) {
  try {
    window.localStorage.setItem(storageKey, locale)
    volatileLocale = undefined
  } catch {
    volatileLocale = locale
  }
  document.documentElement.lang = locale
  window.dispatchEvent(new Event(changed))
}

export function subscribe(update: () => void) {
  function sync(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) {
      volatileLocale = undefined
      document.documentElement.lang = readLocale()
      update()
    }
  }
  window.addEventListener("storage", sync)
  window.addEventListener(changed, update)
  return () => {
    window.removeEventListener("storage", sync)
    window.removeEventListener(changed, update)
  }
}
