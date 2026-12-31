import { describe, expect, it } from "vitest"
import { filterPreviewError } from "./filter-feedback"

describe("local filter failure messages", () => {
  it.each(["PII_INVALID_RESULT", "PII_PLUGIN_TIMEOUT", "PII_INVALID_SOURCE", "PII_PLUGIN_FAILED"] as const)(
    "localizes %s without translating or interpolating the user's filter name",
    code => {
      const name = "Mail {target} $& 规则"
      const details = { code, name }
      const chinese = filterPreviewError("zh-CN", details)
      expect(chinese).toContain("过滤规则“" + name + "”")
      expect(chinese.replace(name, "")).not.toMatch(/[a-z]/i)
      expect(filterPreviewError("en", details)).toContain("Filter “" + name + "”")
      expect(filterPreviewError("zh-CN", { code })).not.toMatch(/[a-z]/i)
    },
  )
})
