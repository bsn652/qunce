// Modified by Qunce for bilingual local use.
"use client"
import { useLocale } from "@/i18n/locale"

import { handleMessageExternalLinkClick } from "@/components/community/messages/markdown/message-external-link"

export function SignInTermsNotice() {
  const { t } = useLocale()
  const linkClass =
    "rounded-xs underline underline-offset-3 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

  return (
    <p
      className="mt-4 text-left text-xs leading-relaxed text-muted-foreground"
      data-testid="sign-in-terms"
    >
      {t("By continuing, you agree to our")}{" "}
      <a
        href="/terms"
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
        onClick={(event) => {
          void handleMessageExternalLinkClick(event, event.currentTarget.href)
        }}
      >
        {t("Terms of Service")}
      </a>{" "}
      {t("and")}{" "}
      <a
        href="/privacy"
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
        onClick={(event) => {
          void handleMessageExternalLinkClick(event, event.currentTarget.href)
        }}
      >
        {t("Privacy Policy")}
      </a>{"."}
    </p>
  )
}
