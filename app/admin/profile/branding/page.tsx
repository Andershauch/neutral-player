import Link from "next/link";
import { redirect } from "next/navigation";
import BrandingSettingsCard from "@/components/admin/BrandingSettingsCard";
import AppPageHeader from "@/components/navigation/AppPageHeader";
import { canManageBrandingRole } from "@/lib/authz";
import { getCurrentOrgContext } from "@/lib/org-context";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Branding" };

export const dynamic = "force-dynamic";

export default async function BrandingProfilePage() {
  const orgCtx = await getCurrentOrgContext();
  if (!orgCtx) {
    redirect("/login");
  }

  const canManageBranding = canManageBrandingRole(orgCtx.role);

  return (
    <div className="space-y-6 md:space-y-7">
      <AppPageHeader
        kicker="Branding"
        title="Tema og designprofil"
        description="Tilpas farver, font og player-knap for din organisation. Gælder alle sider efter login samt embed-player."
        breadcrumbs={[
          { label: "Indstillinger", href: "/admin/profile" },
          { label: "Branding" },
        ]}
        actions={
          <Link href="/admin/profile" className="np-btn-ghost inline-flex px-4 py-3">
            Til kontoindstillinger
          </Link>
        }
      />

      <BrandingSettingsCard
        canManageBranding={canManageBranding}
        editorMode="customer_limited"
      />
    </div>
  );
}

