// Modified by Qunce for bilingual local use.
import type { Translator } from "@/i18n/locale"
import { currentText } from "@/i18n/messages"
import type { SlugPreview } from "@/lib/community/channels/slug-preview"

export function SlugHint({ slug, invalid, changed, t = currentText }: SlugPreview & { t?: Translator }) {
  if (invalid) {
    return (
      <p className="mt-1.5 text-xs text-destructive">
        {t("Include at least one letter or number (spaces, -, /, and # alone can't be saved).")}
      </p>
    )
  }
  if (!changed) return null
  return (
    <p className="mt-1.5 text-xs text-muted-foreground">
      {t("Will be saved as") + " "}<span className="font-medium text-foreground">{slug}</span>
    </p>
  )
}
