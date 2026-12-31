// Modified by Qunce to localize the exported missing-page document.
import "@/app/public-utilities.css";
import type { Metadata } from "next";
import { defaultLocale, translate } from "@/i18n/messages";
import { NotFoundContent } from "@/components/layout/not-found-content";

const language = process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1" ? defaultLocale : "en";

export const metadata: Metadata = {
  title: translate(language, "Page Not Found"),
  description: translate(language, "The page you're looking for doesn't exist or has been moved."),
  robots: { index: false, follow: true },
};

export default function NotFound() {
	return <NotFoundContent />;
}
