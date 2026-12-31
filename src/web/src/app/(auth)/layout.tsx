// Modified by Qunce for bilingual local use.
import "@/app/public-utilities.css"
import type { Metadata } from "next"
import { BRAND_SLOGAN } from "@/lib/brand-copy"

export const metadata: Metadata = {
  title: { absolute: "登录 · 群策" },
  ...(process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1"
    ? { description: "登录群策本地协作空间" }
    : { description: BRAND_SLOGAN }),
  robots: { index: false, follow: true },
  alternates: { canonical: "/sign-in" },
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
