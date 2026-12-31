// Modified by Qunce for bilingual local use.
import { describe, expect, it } from "vitest"
import { systemSummary, knownLabel, parseLocale, translate, zh } from "./messages"

describe("Qunce messages", () => {
  it("defaults to Simplified Chinese for missing and unsupported preferences", () => {
    for (const value of [undefined, null, "", "en-US", "__proto__", "zh-CN"]) {
      expect(parseLocale(value)).toBe("zh-CN")
    }
    expect(parseLocale("en")).toBe("en")
  })

  it("keeps parameters identical and every translation nonempty", () => {
    const slots = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort()
    for (const [key, value] of Object.entries(zh)) {
      expect(value.trim(), key).not.toBe("")
      expect(slots(value), key).toEqual(slots(key))
      expect(knownLabel("en", key)).toBe(key)
    }
  })

  it("interpolates once and preserves names, braces and replacement symbols", () => {
    const name = "Friends $& {name} 群"
    expect(translate("zh-CN", "Add members to {name}", { name })).toBe("邀请成员加入「Friends $& {name} 群」")
    expect(translate("en", "Create Group ({count})", { count: 2 })).toBe("Create Group (2)")
    expect(translate("zh-CN", "Friends and your bots ({count} / {max}).", { count: 0, max: 8 })).toBe("好友和我的智能体（0 / 8）。")
  })

  it("localizes a group creation receipt without changing member names", () => {
    const text = "Created the group and added Friends, My Bots"
    expect(systemSummary("zh-CN", text)).toBe("创建了群聊，并邀请了 Friends, My Bots")
    expect(systemSummary("en", text)).toBe(text)
    expect(systemSummary("zh-CN", "Other event")).toBe("Other event")
  })

  it("only maps known interface errors", () => {
    expect(knownLabel("zh-CN", "Forbidden")).toContain("权限")
    expect(knownLabel("zh-CN", "constructor")).toBe("constructor")
    expect(knownLabel("zh-CN", "Provider unavailable")).toBe("Provider unavailable")
  })
})
