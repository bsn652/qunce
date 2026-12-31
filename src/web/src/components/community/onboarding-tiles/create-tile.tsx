// Modified by Qunce for bilingual local use.
"use client"
import { useLocale } from "@/i18n/locale"

import { cn } from "@/lib/utils"
import { TileAvatar, TileSvg } from "./tile-primitives"
import styles from "./onboarding-tiles.module.css"

export function CreateTile({ idPrefix = "ot-create" }: { idPrefix?: string }) {
  const { t } = useLocale()
  return (
    <TileSvg
      idPrefix={idPrefix}
      label={t("Create a bot and start chatting with it right away.")}
    >
      {(id) => (
        <>
          <g data-ot-anim="" data-ot-rm="hide" className={cn(styles.originCenter, styles.crPlaceholder)}>
            <rect className="ot-art" x="74" y="39" width="52" height="52" rx="16" strokeDasharray="7 7" opacity="0.65" />
            <g data-ot-anim="" className={cn(styles.originCenter, styles.crPlus)}>
              <line className="ot-art" x1="100" y1="55" x2="100" y2="75" />
              <line className="ot-art" x1="90" y1="65" x2="110" y2="65" />
            </g>
          </g>

          <g transform="translate(100 65)">
            <g data-ot-anim="" className={cn(styles.originCenter, styles.crAvatar)}>
              <TileAvatar
                discId={id.disc}
                faceId={id.faceB}
                size={52}
                ringFill="var(--card)"
                onlineClassName={cn(styles.originCenter, styles.crOnlineDot)}
              />
            </g>
          </g>

          <g data-ot-anim="" className={styles.crMessage}>
            <text x="86" y="60" fontSize="15" fontWeight="600" className={styles.ink}>
              {t("Alli")}
            </text>
            <text x="124" y="60" fontSize="12" className={styles.mutedInk}>
              {t("now")}
            </text>
            <text x="86" y="80" fontSize="15" className={styles.ink}>
              {t("Hello World")}
            </text>
          </g>
        </>
      )}
    </TileSvg>
  )
}
