// Qunce. Preserve the filter name verbatim when rendering structured failures.
import type { PiiResult } from "@alook/shared"
import { translate, type Locale } from "./messages"

export type FilterFailure = {
  name?: string
  code: Extract<PiiResult, { status: "error" }>["code"]
}

export function filterPreviewError(locale: Locale, { name, code }: FilterFailure): string {
  const target = name ? translate(locale, "Filter “{name}”", { name }) : translate(locale, "A privacy filter")
  switch (code) {
    case "PII_INVALID_RESULT":
      return translate(locale, "{target} isn't working properly. Turn it off or edit it, then try again.", { target })
    case "PII_PLUGIN_TIMEOUT":
      return translate(locale, "{target} timed out. Disable or simplify it and try again.", { target })
    case "PII_INVALID_SOURCE":
      return translate(locale, "{target} has a setup error. Turn it off or fix it, then try again.", { target })
    default:
      return name
        ? translate(locale, "{target} failed while checking this message. Disable or update it and try again.", { target })
        : translate(locale, "The filters could not process this message. Check the filters and try again.")
  }
}
