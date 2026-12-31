// Modified by Qunce for bilingual interface copy.
"use client"
import { readLocale } from "@/i18n/preference"
import { defaultLocale, knownLabel, type Message } from "@/i18n/messages"

import { isTauri } from "@alook/shared/mode"
import { useReportClientError } from "@/hooks/use-client-error-telemetry"
import { useHydratedClient } from "@/hooks/use-hydrated-client"
import { reloadForLatestDocument } from "@/lib/business-schema-lifecycle"
import { reportClientError } from "@/lib/client-errors"
import { resolveErrorHomeHref } from "@/lib/native-app-routes"

function reloadSafely(error?: Error & { digest?: string }) {
  reportClientError(error ?? "Global error reload clicked", {
    kind: "ui_retry",
    boundary: "global_error",
    code: "reload",
    noStack: !error,
    force: true,
  })
  try {
    void Promise.resolve(reloadForLatestDocument()).catch((err: unknown) => {
      reportClientError(err, { kind: "sw_update_failed", boundary: "global_error", code: "probe", force: true })
      window.location.reload()
    })
  } catch (err) {
    reportClientError(err, { kind: "sw_update_failed", boundary: "global_error", code: "probe", force: true })
    window.location.reload()
  }
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useReportClientError(error, "global_error", { defaultKind: "react_boundary" })
  const hydrated = useHydratedClient()
  const locale = hydrated ? readLocale() : defaultLocale
  const t = (key: Message) => knownLabel(locale, key)
  const pathname = hydrated && typeof window !== "undefined" ? window.location.pathname : null
  const homeHref = resolveErrorHomeHref(undefined, pathname, hydrated && isTauri())
  return (
    <html lang={locale}>
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          backgroundColor: "#f7f5f2",
          color: "#1f1a15",
        }}
      >
        <main
          role="alert"
          style={{
            width: "100%",
            maxWidth: "420px",
            borderRadius: "16px",
            border: "1px solid rgba(31, 26, 21, 0.12)",
            backgroundColor: "#ffffff",
            padding: "24px",
            boxShadow: "0 8px 24px rgba(31, 26, 21, 0.08)",
          }}
        >
          <h1 style={{ margin: "0 0 8px", fontSize: "18px", fontWeight: 600, lineHeight: 1.35 }}>
            {t("Something went wrong")}
          </h1>
          <p style={{ margin: "0 0 20px", fontSize: "14px", lineHeight: 1.55, color: "#5c534a" }}>
            {t("An unexpected error occurred while loading the application. You can try again or return home.")}
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button
              type="button"
              onClick={() => {
                reportClientError(error ?? "Global error retry clicked", {
                  kind: "ui_retry",
                  boundary: "global_error",
                  code: "try_again",
                  noStack: !error,
                  force: true,
                })
                reset()
              }}
              style={{
                height: "40px",
                padding: "0 16px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: "#1f1a15",
                color: "#ffffff",
                fontSize: "14px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              {t("Try again")}
            </button>
            <button
              type="button"
              onClick={() => reloadSafely(error)}
              style={{
                height: "40px",
                padding: "0 16px",
                borderRadius: "10px",
                border: "1px solid rgba(31, 26, 21, 0.16)",
                backgroundColor: "transparent",
                color: "#1f1a15",
                fontSize: "14px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              {t("Reload")}
            </button>
            {/* Hard navigation is intentional in global-error because RootLayout/Router context may be unavailable. */}
            <a
              href={homeHref}
              style={{
                display: "inline-flex",
                alignItems: "center",
                height: "40px",
                padding: "0 16px",
                borderRadius: "10px",
                border: "1px solid rgba(31, 26, 21, 0.16)",
                backgroundColor: "transparent",
                color: "#1f1a15",
                fontSize: "14px",
                fontWeight: 500,
                textDecoration: "none",
              }}
            >
              {t("Go home")}
            </a>
          </div>
        </main>
      </body>
    </html>
  )
}
