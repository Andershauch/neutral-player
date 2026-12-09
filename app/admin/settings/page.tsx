import { redirect } from "next/navigation";
import AppPageHeader from "@/components/navigation/AppPageHeader";
import VideoSettingsCard from "@/components/admin/VideoSettingsCard";
import SigningKeyCard from "@/components/admin/SigningKeyCard";
import { getOrgContextForSettings } from "@/lib/authz";
import { getVideoSettingsView } from "@/lib/settings/video-settings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const orgCtx = await getOrgContextForSettings();
  if (!orgCtx) {
    redirect("/unauthorized");
  }

  const videoSettings = await getVideoSettingsView();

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
    </div>
  );
}
