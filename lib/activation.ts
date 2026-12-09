import { prisma } from "@/lib/prisma";
import { PLAYABLE_VARIANT_WHERE } from "@/lib/video/direct-url";

/// Trinnene i aktiveringsrejsen, i den rækkefølge de skal tages.
export type ActivationStepKey = "create_project" | "upload_video" | "share_embed";

export interface ActivationStep {
  key: ActivationStepKey;
  /// Nummeret brugeren ser. Samme tal overalt i appen.
  number: number;
  title: string;
  detail: string;
  done: boolean;
  href: string;
  actionLabel: string;
}

export interface ActivationState {
  steps: ActivationStep[];
  completedCount: number;
  totalCount: number;
  progressPercent: number;
  /// Det ene næste skridt. Null når alt er klaret.
  nextStep: ActivationStep | null;
  isComplete: boolean;
  isDismissed: boolean;
}

export async function getActivationState({ orgId }: { orgId: string }): Promise<ActivationState> {
  const [record, projectCount, readyVariantCount, firstProject] = await Promise.all([
    prisma.organizationActivation.findUnique({
      where: { organizationId: orgId },
    }),
    prisma.embed.count({ where: { organizationId: orgId } }),
    prisma.variant.count({
      where: { organizationId: orgId, ...PLAYABLE_VARIANT_WHERE },
    }),
    prisma.embed.findFirst({
      where: { organizationId: orgId },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    }),
  ]);

  const hasProject = projectCount > 0 || Boolean(record?.projectCreated);
  const hasUpload = readyVariantCount > 0 || Boolean(record?.variantUploaded);
  const hasShared = Boolean(record?.embedCopied);

  const projectHref = firstProject ? `/admin/embed/${firstProject.id}` : "/admin/projects";

  const steps: ActivationStep[] = [
    {
      key: "create_project",
      number: 1,
      title: "Opret det første projekt",
      detail: "Et projekt samler alle sprogversioner af den samme video.",
      done: hasProject,
      href: "/admin/projects",
      actionLabel: "Opret projekt",
    },
    {
      key: "upload_video",
      number: 2,
      title: "Upload den første video",
      detail: "Læg mindst én sprogversion op, så afspilleren har indhold.",
      done: hasUpload,
      href: projectHref,
      actionLabel: "Upload video",
    },
    {
      key: "share_embed",
      number: 3,
      title: "Sæt afspilleren på jeres side",
      detail: "Kopiér embed-koden og indsæt den, hvor videoen skal vises.",
      done: hasShared,
      href: projectHref,
      actionLabel: "Hent embed-kode",
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const nextStep = steps.find((s) => !s.done) ?? null;

  return {
    steps,
    completedCount,
    totalCount: steps.length,
    progressPercent: Math.round((completedCount / steps.length) * 100),
    nextStep,
    isComplete: completedCount === steps.length,
    isDismissed: Boolean(record?.dismissedAt),
  };
}

export async function markActivationStep(
  orgId: string,
  step: "project_created" | "variant_uploaded" | "embed_copied" | "completed" | "dismissed"
): Promise<void> {
  const now = new Date();
  const field =
    step === "project_created"
      ? { projectCreated: now }
      : step === "variant_uploaded"
        ? { variantUploaded: now }
        : step === "embed_copied"
          ? { embedCopied: now }
          : step === "completed"
            ? { completedAt: now }
            : { dismissedAt: now };

  await prisma.organizationActivation.upsert({
    where: { organizationId: orgId },
    create: { organizationId: orgId, ...field },
    update: field,
  });
}
