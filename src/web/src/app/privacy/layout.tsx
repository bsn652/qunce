// Modified by Qunce for local bilingual help.
import { ThemeToggle } from "@/components/theme/theme-toggle";
import "@/app/public-utilities.css";
import { PublicLayout } from "@/components/layout/public-layout";

export default function PrivacyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (process.env.NEXT_PUBLIC_QUNCE_LOCAL === "1") return <>{children}</>
  return (
    <PublicLayout rightSlot={<ThemeToggle />} footer="simple">
      {children}
    </PublicLayout>
  );
}
