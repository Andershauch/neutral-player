import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import NextStepCard from "@/components/activation/NextStepCard";
import ProfileAvatarCard from "@/components/admin/ProfileAvatarCard";
import AppPageHeader from "@/components/navigation/AppPageHeader";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import StatTile from "@/components/ui/StatTile";
import { canManageBrandingRole } from "@/lib/authz";
import { getCurrentOrgContext } from "@/lib/org-context";
import { getActivationState } from "@/lib/activation";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Profil" };

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const [session, orgCtx] = await Promise.all([getServerSession(authOptions), getCurrentOrgContext()]);
  if (!session?.user?.email || !orgCtx) {
    redirect("/login");
  }

  const activation = await getActivationState({ orgId: orgCtx.orgId });

  const canManageBranding = canManageBrandingRole(orgCtx.role);
  const isAuditAdmin = orgCtx.role === "admin";

  return (
    <div className="space-y-6 md:space-y-7">
      <AppPageHeader
        kicker="Indstillinger"
        title="Min konto"
        description="Her finder du kontooplysninger og de vigtigste kontoindstillinger."
        actions={
          <>
            <Link href="/admin/profile/branding" className="np-btn-ghost inline-flex px-4 py-3">
              Åbn branding
            </Link>
            {isAuditAdmin ? (
              <Link href="/admin/audit" className="np-btn-ghost inline-flex px-4 py-3">
                Åbn audit
              </Link>
            ) : null}
          </>
        }
      />

      <Card className="bg-gradient-to-br from-white via-white to-blue-50/30">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <StatTile label="Navn" value={session.user.name || "Ikke angivet"} />
          <StatTile label="Email" value={session.user.email} />
          <StatTile label="Rolle" value={orgCtx.role} />
        </div>
      </Card>

      <ProfileAvatarCard initialName={session.user.name || "Bruger"} initialImage={session.user.image || null} />

      {isAuditAdmin && (
        <Card className="p-5 md:p-6">
          <SectionHeader
            kicker="Sikkerhed"
            kickerClassName="text-blue-600"
            title="Audit log"
            description="Som admin kan du se historik over administrative hændelser."
            actions={
              <Link href="/admin/audit" className="np-btn-ghost inline-flex px-4 py-3">
                Åbn audit
              </Link>
            }
          />
        </Card>
      )}

      {!activation.isComplete && (
        <section className="space-y-3">
          <p className="np-kicker text-blue-600">Kom i gang</p>
          <NextStepCard activation={activation} />
        </section>
      )}

      <Card className="p-5 md:p-6">
        <SectionHeader
          kicker="Branding"
          kickerClassName="text-blue-600"
          title="Tema og design"
          description="Administrér farver, font og player-stil på en dedikeret side."
          actions={
            <Link href="/admin/profile/branding" className="np-btn-ghost inline-flex px-4 py-3">
              Åbn branding
            </Link>
          }
        />
        {!canManageBranding ? (
          <div className="np-status-banner np-status-banner-warning mt-3">
            Du har ikke rettigheder til at redigere branding.
          </div>
        ) : null}
      </Card>
    </div>
  );
}
