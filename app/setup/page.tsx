import { redirect } from "next/navigation";
import PublicPageShell from "@/components/public/PublicPageShell";
import PublicSiteHeader from "@/components/public/PublicSiteHeader";
import { isSetupComplete } from "@/lib/setup";
import SetupForm from "./SetupForm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Opsætning" };

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  // Setup only exists until the organization has been created.
  if (await isSetupComplete()) {
    redirect("/login");
  }

  return (
    <PublicPageShell>
      <PublicSiteHeader />
      <div className="np-form-shell">
        <div className="np-form-layout">
          <aside className="np-form-aside">
            <div className="space-y-4">
              <p className="np-form-kicker">Første opstart</p>
              <h1 className="np-form-title">Opret jeres organisation og den første administrator.</h1>
              <p className="np-form-copy">
                Denne side vises kun én gang. Når organisationen er oprettet, logger du ind som administrator og kan
                invitere resten af teamet.
              </p>
            </div>
          </aside>
          <SetupForm />
        </div>
      </div>
    </PublicPageShell>
  );
}
