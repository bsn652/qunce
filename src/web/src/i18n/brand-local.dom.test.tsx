// Qunce local brand and recovery labels.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@/test/react-dom-harness"
import { Logo } from "@/components/brand/logo"
import { AlookLoading } from "@/components/brand/alook-loading/alook-loading"
import { AnimatedAlookLogo } from "@/components/brand/animated-alook-logo"
import { LanguagePicker, LanguageProvider, useLocalMissingPage } from "./locale"
import { storageKey } from "./messages"

function MissingPage() {
  useLocalMissingPage()
  return <LanguagePicker />
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_QUNCE_LOCAL", "1")
  localStorage.removeItem(storageKey)
})

afterEach(() => {
  localStorage.removeItem(storageKey)
  act(() => { window.dispatchEvent(new StorageEvent("storage", { key: storageKey })) })
  vi.unstubAllEnvs()
})

describe("群策本地品牌与恢复页面", () => {
  it("uses the local mark and translates both visible labels and accessible names", () => {
    const { container } = render(<LanguageProvider>
      <LanguagePicker />
      <Logo />
      <AnimatedAlookLogo className="size-10" characterOnly />
      <AlookLoading paused />
    </LanguageProvider>)
    expect(screen.getByRole("button", { name: "群策 — 切换主题" })).toHaveTextContent("群策")
    expect(screen.getByRole("img", { name: "群策" }).tagName).toBe("svg")
    expect(screen.getByRole("status", { name: "正在加载" })).toBeVisible()
    expect(container.querySelector("img")).toHaveAttribute("src", "/qunce.svg")
    expect(container.textContent).not.toMatch(/[A-Za-z]/)
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "en" } })
    expect(screen.getByRole("button", { name: "Qunce — Toggle theme" })).toBeVisible()
    expect(screen.getByRole("img", { name: "Qunce" })).toBeVisible()
    expect(screen.getByRole("status", { name: "Loading" })).toBeVisible()
  })

  it("keeps the preferred home title when the static export replaces the head", async () => {
    const url = location.pathname
    const original = document.title
    history.replaceState({}, "", "/")
    try {
      const view = render(<LanguageProvider><LanguagePicker /></LanguageProvider>)
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "en" } })
      document.title = "群策"
      await Promise.resolve()
      expect(document.title).toBe("Qunce")
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "zh-CN" } })
      document.title = "Qunce"
      await Promise.resolve()
      expect(document.title).toBe("群策")
      view.unmount()
      document.title = "after unmount"
      await Promise.resolve()
      expect(document.title).toBe("after unmount")
    } finally {
      history.replaceState({}, "", url)
      document.title = original
    }
  })

  it("updates the missing-page tab title and description in both languages", async () => {
    const meta = document.createElement("meta")
    meta.name = "description"
    meta.content = "previous"
    document.head.insertBefore(meta, document.head.firstChild)
    const url = location.pathname
    history.replaceState({}, "", "/nonexistent")
    try {
      const view = render(<LanguageProvider><MissingPage /></LanguageProvider>)
      expect(document.title).toBe("页面不存在 · 群策")
      expect(meta.content).not.toMatch(/[a-z]/i)
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "en" } })
      expect(document.title).toBe("Page Not Found · Qunce")
      expect(meta.content).toContain("doesn't exist")
      document.title = "页面不存在 · 群策"
      meta.content = "后加载的默认说明"
      await Promise.resolve()
      expect(document.title).toBe("Page Not Found · Qunce")
      expect(meta.content).toContain("doesn't exist")
      view.unmount()
      expect(meta.content).toBe("previous")
    } finally {
      meta.remove()
      history.replaceState({}, "", url)
    }
  })
})
