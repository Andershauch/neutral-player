import { redirect } from "next/navigation";
import dynamicImport from "next/dynamic";
import { prisma } from "@/lib/prisma";
import CreateProjectButton from "@/components/admin/CreateProjectButton";
import AppPageHeader from "@/components/navigation/AppPageHeader";
import Card from "@/components/ui/Card";
import { getOrgContextForContentEdit } from "@/lib/authz";
import { PLAYABLE_VARIANT_WHERE } from "@/lib/video/direct-url";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Projekter" };

const ProjectListClient = dynamicImport(() => import("@/components/admin/ProjectListClient"), {
  loading: () => (
    <Card>
      <p className="text-xs font-semibold text-gray-500">Indlæser projekter...</p>
    </Card>
  ),
});

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const orgCtx = await getOrgContextForContentEdit();
  if (!orgCtx) {
    redirect("/unauthorized");
  }

  const projects = await prisma.embed.findMany({
    where: { organizationId: orgCtx.orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      groups: {
        select: {
          variants: {
            where: PLAYABLE_VARIANT_WHERE,
            orderBy: { sortOrder: "asc" },
            take: 6,
            select: {
              muxPlaybackId: true,
              sourceUrl: true,
              posterFrameUrl: true,
            },
          },
        },
      },
    },
  });

  return (
    <div className="space-y-6 md:space-y-7">
      <AppPageHeader
        kicker="Projektoversigt"
        title="Projekter"
        description="Opret, redigér og administrer alle projekter fra samme arbejdsområde."
        actions={<CreateProjectButton />}
      />

      {projects.length > 0 ? (
        <ProjectListClient initialProjects={projects} />
      ) : (
        <Card className="text-center py-20">
          <p className="text-gray-600 font-bold uppercase text-xs tracking-widest">Ingen projekter endnu</p>
          <p className="text-gray-500 text-sm mt-1">Klik på Nyt projekt for at komme i gang.</p>
        </Card>
      )}
    </div>
  );
}
