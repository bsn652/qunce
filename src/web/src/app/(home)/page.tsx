// Modified by Qunce to keep local metadata distinct from upstream.
import { Suspense } from "react";
import {
  LANDING_META_DESCRIPTION,
  LANDING_META_TITLE,
} from "@/components/home/landing-content";
import { ALOOK_WEBSITE } from "@/lib/seo/entities";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { buildPublicPageMetadata } from "@/lib/seo/public-page-metadata";

export const metadata = process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1"
  ? { title: { absolute: "群策" }, description: "人与智能体的本地协作空间", robots: { index: false, follow: false } }
  : buildPublicPageMetadata({
  title: LANDING_META_TITLE,
  description: LANDING_META_DESCRIPTION,
  path: "/",
  alternateTypes: { "text/markdown": "/index.md" },
});

const WEBSITE_SCHEMA_JSON = serializeJsonLd(ALOOK_WEBSITE);

export default async function Page() {
  // Keep the public marketing tree out of the local sign-in route and vice versa.
  if (process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1") {
    const { default: LocalSignIn } = await import("@/app/(auth)/sign-in/sign-in-client")
    return <Suspense fallback={null}><LocalSignIn /></Suspense>
  }
  const { SessionLandingPage } = await import("@/components/home/session-landing-page")
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: WEBSITE_SCHEMA_JSON }}
      />
      <SessionLandingPage />
    </>
  );
}
