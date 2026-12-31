// Modified by Qunce for bilingual local use.
"use client"

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react"
import { defaultLocale, knownLabel, parseLocale, translate, type Locale, type Message, type Params } from "./messages"
import { readLocale, selectLocale, subscribe } from "./preference"

function translator(locale: Locale) {
  function t<K extends Message>(key: K, ...args: Params<K>) {
    return translate<K>(locale, key, ...args)
  }
  return { locale, t, label: (value: string) => knownLabel(locale, value) }
}

const languages = { en: translator("en"), "zh-CN": translator("zh-CN") }
export const english = languages.en
export type Translator = typeof english.t
const Language = createContext(english)
export function useLocale() {
  return useContext(Language)
}

const MissingPage = createContext<((active: boolean) => void) | null>(null)

function watchLocalHead(locale: Locale, missing: boolean) {
  const { t } = languages[locale]
  const titles = new Map([
    ["/privacy", t("Local privacy notice")],
    ["/terms", t("Local use guide")],
    ["/download", t("Qunce for Windows")],
    ["/contact", t("Help and support")],
    ["/sign-in", locale === "en" ? "Sign In" : "登录"],
  ])
  const previousTitle = document.title
  const original = new Map<HTMLMetaElement, string>()
  const description = missing
    ? t("The page you're looking for doesn't exist or has been moved.")
    : t("A local workspace for people and agents")
  const manifestHref = locale === "en" ? "/qunce.en.webmanifest" : "/qunce.webmanifest"
  let title: string | undefined
  function sync() {
    const page = missing ? t("Page Not Found") : titles.get(location.pathname)
    title = page ? page + " · " + t("Qunce") : t("Qunce")
    if (document.title !== title) document.title = title
    const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    if (manifest && manifest.getAttribute("href") !== manifestHref) manifest.href = manifestHref
    for (const meta of document.head.querySelectorAll<HTMLMetaElement>('meta[name="description"]')) {
      if (!original.has(meta)) original.set(meta, meta.content)
      if (meta.content !== description) meta.content = description
    }
  }
  // Next can insert route metadata after hydration and replace the user's selected language.
  const observer = new MutationObserver(sync)
  observer.observe(document.head, {
    childList: true, subtree: true, characterData: true, attributeFilter: ["content", "href"],
  })
  sync()
  return () => {
    observer.disconnect()
    if (document.title === title) document.title = previousTitle
    for (const [meta, value] of original) {
      if (meta.isConnected && meta.content === description) meta.content = value
    }
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribe, readLocale, () => defaultLocale)
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    document.documentElement.lang = locale
    if (process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1") return watchLocalHead(locale, missing)
    if (location.pathname.startsWith("/c/") || location.pathname === "/c" || location.pathname === "/") {
      document.title = locale === "zh-CN" ? "群策" : "Qunce"
    } else if (location.pathname === "/sign-in") {
      document.title = locale === "zh-CN" ? "登录 · 群策" : "Sign In · Qunce"
    }
  }, [locale, missing])
  return (
    <Language.Provider value={languages[locale]}>
      <MissingPage.Provider value={setMissing}>{children}</MissingPage.Provider>
    </Language.Provider>
  )
}

export function useLocalMissingPage() {
  const setMissing = useContext(MissingPage)
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_QUNCE_LOCAL !== "1" || !setMissing) return
    setMissing(true)
    return () => setMissing(false)
  }, [setMissing])
}

export function LanguagePicker() {
  const { locale, t } = useLocale()
  return (
    <label className="flex items-center justify-between gap-3 text-sm font-medium text-foreground">
      {t("Language")}
      <select className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
        value={locale} onChange={event => selectLocale(parseLocale(event.target.value))}>
        <option lang="zh-CN" value="zh-CN">简体中文</option>
        <option lang="en" value="en">{t("English")}</option>
      </select>
    </label>
  )
}

export function Localized({ message }: { message: Message }) {
  return useLocale().label(message)
}
