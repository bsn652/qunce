// Modified by Qunce for bilingual local use.
"use client";
import { useLocalMissingPage, useLocale } from "@/i18n/locale"

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isTauri } from "@alook/shared/mode";
import technostalgia from "@/components/brand/technostalgia";
import { buttonVariants } from "@/components/ui/button";
import { TypewriterVisual } from "@/components/brand/typewriter-visual";
import { useHydratedClient } from "@/hooks/use-hydrated-client";
import { resolveErrorHomeHref } from "@/lib/native-app-routes";

export function NotFoundContent({
	hardHomeNavigation = false,
	homeHref,
}: {
	hardHomeNavigation?: boolean;
	homeHref?: string;
}) {
  const { t } = useLocale()
  useLocalMissingPage()
	const pathname = usePathname();
	const hydrated = useHydratedClient();
	const resolvedHomeHref = resolveErrorHomeHref(homeHref, pathname, hydrated && isTauri());
	const className = buttonVariants({ size: "lg", className: "mt-8 h-11 px-5" });
	const content = (
		<>
			<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
				<path d="M19 12H5M12 19l-7-7 7-7" />
			</svg>
			{t("Go home")}
		</>
	);

	return (
		<div className={`${technostalgia.theme} landing flex min-w-0 w-full flex-1 flex-col items-center justify-center overflow-x-clip px-6`} style={{ backgroundColor: "var(--background)" }}>
			<div className="w-full max-w-md">
				<TypewriterVisual
					entranceDelay={0.3}
					paper={
						<>
							<div
								className="tw-email-headers"
								style={{
									fontFamily: "var(--font-sans)",
									fontSize: "15px",
									color: "var(--tn-ink, #1f1a15)",
									lineHeight: 1.7,
									borderBottom: "1px solid oklch(0.15 0.01 55 / 10%)",
									paddingBottom: "10px",
									marginBottom: "12px",
								}}
							>
								<div className="tw-email-line"><span style={{ color: "var(--tn-ink, #1f1a15)" }}>{t("From:")}</span>{" "}{t("Qunce")}</div>
								<div className="tw-email-line"><span style={{ color: "var(--tn-ink, #1f1a15)" }}>{t("To:")}</span>{" "}{t("you")}</div>
								<div className="tw-email-line"><span style={{ color: "var(--tn-ink, #1f1a15)" }}>{t("Subject:")}</span>{" "}{t("Undeliverable — page not found")}</div>
							</div>
							<div className="tw-email-body" style={{ fontFamily: "var(--font-sans)", color: "var(--tn-ink, #1f1a15)", fontSize: "17px", lineHeight: 1.6 }}>
								{t("The page you're looking for doesn't exist or has been moved. Check the address and try again.")}
							</div>
						</>
					}
				/>
			</div>
			{hardHomeNavigation || process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1" ? (
				<a href={resolvedHomeHref} data-variant="default" data-size="lg" className={className}>{content}</a>
			) : (
				<Link href={resolvedHomeHref} data-variant="default" data-size="lg" className={className}>{content}</Link>
			)}
		</div>
	);
}
