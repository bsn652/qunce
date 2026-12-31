import { afterEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { LanguagePicker, LanguageProvider, useLocale } from "./locale"
import { storageKey } from "./messages"
import { QuickGuide } from "./quick-guide"

function Example() {
  const { t } = useLocale()
  return (
    <>
      <LanguagePicker />
      <input aria-label={t("Group name")} />
      <button>{t("Create Group ({count})", { count: 3 })}</button>
      <QuickGuide />
    </>
  )
}

const app = <LanguageProvider><Example /></LanguageProvider>

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.removeItem(storageKey)
  act(() => { window.dispatchEvent(new StorageEvent("storage", { key: storageKey })) })
})

describe("Qunce language preference", () => {
  it("switches without discarding drafts and restores the selection after remount", () => {
    const first = render(app)
    expect(document.documentElement.lang).toBe("zh-CN")
    expect(screen.getByRole("heading", { name: "群策" })).toBeVisible()
    fireEvent.change(screen.getByLabelText("群名称"), { target: { value: "Friends" } })
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "en" } })
    expect(screen.getByLabelText("Group name")).toHaveValue("Friends")
    expect(screen.getByRole("button")).toHaveTextContent("Create Group (3)")
    expect(screen.getByText("Open a group chat")).toBeVisible()
    expect(document.documentElement.lang).toBe("en")
    first.unmount()
    render(app)
    expect(screen.getByRole("combobox")).toHaveValue("en")
  })

  it("responds to another tab changing and clearing its preference", () => {
    render(app)
    localStorage.setItem(storageKey, "en")
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: storageKey })) })
    expect(screen.getByLabelText("Group name")).toBeVisible()
    localStorage.removeItem(storageKey)
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: null })) })
    expect(screen.getByLabelText("群名称")).toBeVisible()
  })

  it("can still change language when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied") })
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied") })
    render(app)
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "en" } })
    expect(screen.getByLabelText("Group name")).toBeVisible()
  })
})
