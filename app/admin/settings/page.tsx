import { redirect } from "next/navigation";
import AppPageHeader from "@/components/navigation/AppPageHeader";
import VideoSettingsCard from "@/components/admin/VideoSettingsCard";
import SigningKeyCard from "@/components/admin/SigningKeyCard";
import MailSettingsCard from "@/components/admin/MailSettingsCard";
import ProductNameCard from "@/components/admin/ProductNameCard";
import { getInstallationBranding } from "@/lib/branding";
import { prisma } from "@/lib/prisma";
import { getOrgContextForSettings } from "@/lib/authz";
import { getVideoSettingsView } from "@/lib/settings/video-settings";
import { getMailSettingsView } from "@/lib/settings/mail-settings";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Indstillinger" };

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const orgCtx = await getOrgContextForSettings();
  if (!orgCtx) {
    redirect("/unauthorized");
  }

  const [videoSettings, mailSettings, branding, admin] = await Promise.all([
    getVideoSettingsView(),
    getMailSettingsView(),
    getInstallationBranding(),
    prisma.user.findUnique({ where: { id: orgCtx.userId }, select: { email: true } }),
  ]);

  return (
    <div className="space-y-6 md:space-y-7">
      <AppPageHeader
        kicker="Indstillinger"
        title="Installation"
        description="Indstillinger for hele installationen. Hemmelige nøgler gemmes krypteret i databasen."
      />
      <VideoSettingsCard initial={videoSettings} />
      <SigningKeyCard
        initial={videoSettings.signingKey}
        muxConfigured={videoSettings.tokenId.source !== "none" && videoSettings.tokenSecret.source !== "none"}
      />
      <MailSettingsCard initial={mailSettings} adminEmail={admin?.email ?? ""} />
      <ProductNameCard initial={branding.showProductName} />
    </div>
  );
}
