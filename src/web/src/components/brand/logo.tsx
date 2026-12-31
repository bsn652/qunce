// Modified by Qunce for the local sign-in and verification screens.
"use client";

import Image from "next/image";
import { useLocale } from "@/i18n/locale";
import { useThemeRippleTrigger } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";

export function Logo({
  size = "sm",
  className,
  iconOnly = false,
}: {
  size?: "sm" | "lg";
  className?: string;
  iconOnly?: boolean;
}) {
  const { t } = useLocale();
  const local = process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1";
  const name = local ? t("Qunce") : "Alook";
  const isLarge = size === "lg";
  const icon = isLarge ? 36 : 28;
  const [, rippleTrigger] = useThemeRippleTrigger();

  return (
    <button
      type="button"
      data-slot="brand-logo"
      {...rippleTrigger}
      aria-label={iconOnly ? t("Toggle theme") : `${name} — ${t("Toggle theme")}`}
      className={cn(
        "alook-control-touch relative flex items-center gap-2 rounded-md cursor-pointer select-none outline-none transition-opacity hover:opacity-70 focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <Image
        src={local ? "/qunce.svg" : "/alook.svg"}
        alt=""
        width={icon}
        height={icon}
      />
      {!iconOnly && (
        <span
          className={`${isLarge ? "text-4xl" : "text-2xl"} font-black tracking-tight`}
          style={{ fontFamily: "var(--font-brand)" }}
        >
          {name}
        </span>
      )}
    </button>
  );
}
