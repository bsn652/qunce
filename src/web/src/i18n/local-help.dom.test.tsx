// Qunce local help regression coverage.
import { afterEach, describe, expect, it } from "vitest"
import { act, fireEvent, render, screen } from "@/test/react-dom-harness"
import { LanguageProvider } from "./locale"
import { LocalHelp } from "./local-help"
import { storageKey } from "./messages"

afterEach(() => {
  localStorage.removeItem(storageKey)
  act(() => { window.dispatchEvent(new StorageEvent("storage", { key: storageKey })) })
})

describe("群策本地帮助", () => {
  it.each(["privacy", "terms", "download", "contact"] as const)("本地 %s 说明默认中文，支持英文切换", page => {
    const { container } = render(<LanguageProvider><LocalHelp page={page} /></LanguageProvider>)
    expect(container.textContent).not.toMatch(/[a-z]/i)
    expect(screen.getByRole("link", { name: "打开本地协作空间" })).toHaveAttribute("href", "/sign-in")
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "en" } })
    expect(screen.getByRole("link", { name: "Open local workspace" })).toBeVisible()
    expect(screen.getByRole("heading", { level: 1 }).textContent).not.toMatch(/\p{Script=Han}/u)
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "zh-CN" } })
    expect(container.textContent).not.toMatch(/[a-z]/i)
  })
})
