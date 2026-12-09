import { Suspense } from "react";
import PublicSiteHeader from "@/components/public/PublicSiteHeader";
import VerifyEmailClient from "@/components/public/VerifyEmailClient";
import PublicPageShell from "@/components/public/PublicPageShell";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Bekræft e-mail" };

export const revalidate = 300;

export default function VerifyEmailPage() {
  return (
    <PublicPageShell>
      <PublicSiteHeader />
      <div className="np-form-shell">
        <Suspense
          fallback={<div className="np-form-card text-center text-sm text-gray-500">Indlæser verificering...</div>}
        >
          <VerifyEmailClient />
        </Suspense>
      </div>
    </PublicPageShell>
  );
}
