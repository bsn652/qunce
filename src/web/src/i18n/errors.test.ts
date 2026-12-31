// Qunce. Localized API failures do not expose server diagnostics.
import { describe, expect, it } from "vitest"
import { presentError } from "./errors"
import { errorMessages } from "./error-messages"

describe("群策错误提示", () => {
  it("所有新增提示都有中文和英文版本", () => {
    for (const [key, value] of Object.entries(errorMessages)) {
      expect(presentError("zh-CN", key, "Failed")).toBe(value)
      expect(presentError("en", key, "Failed")).toBe(key)
      expect(value).not.toMatch(/[a-z]/i)
    }
  })
  it("优先使用明确错误，再使用状态码与操作说明", () => {
    expect(presentError("zh-CN", "Invalid email or password", "Failed", 401)).toBe("邮箱或密码错误")
    expect(presentError("zh-CN", "weird text", "Failed", 403)).toContain("权限")
    expect(presentError("zh-CN", "Fetch failed before reply", "Failed to send message")).toBe("无法发送消息")
    expect(presentError("zh-CN", undefined, "网络连接失败")).toBe("网络连接失败")
    expect(presentError("zh-CN", "constructor", "__proto__")).toContain("重试")
    expect(presentError("en", "Current failure", "Failed")).toBe("Current failure")
  })
  it("两种语言均不会显示密钥或认证头", () => {
    for (const locale of ["zh-CN", "en"] as const) {
      for (const raw of ["Bearer synthetic-marker", "api_key=synthetic-marker", "sk-synthetic-marker"]) {
        expect(presentError(locale, raw, "Failed to send message")).not.toContain("synthetic-marker")
      }
    }
  })
})
