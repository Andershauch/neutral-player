import { headers } from "next/headers";
import { notFound } from "next/navigation";
import MuxPlayerClient from "@/components/player/MuxPlayerClient";
import { prisma } from "@/lib/prisma";
import { resolveThemeForOrganization } from "@/lib/theme";
import { buildThemeCssVars } from "@/lib/theme-css";
import { DEFAULT_THEME_TOKENS } from "@/lib/theme-schema";
import { readStoredTranscript } from "@/lib/transcript";
import { evaluateEmbedAccess, formatSourceHost, type SourceHost } from "@/lib/embed-access";
import { getVariantVideoSource } from "@/lib/video/direct-url";
import { signVariantsForInternalEmbed } from "@/lib/video/internal-playback";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EmbedPage({ params }: PageProps) {
  const resolvedParams = await params;
  const embedId = resolvedParams.id;

  const embed = await prisma.embed.findUnique({
    where: { id: embedId },
    select: {
      id: true,
      name: true,
      organizationId: true,
      allowedDomains: true,
      isInternal: true,
      groups: {
        select: {
          variants: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              lang: true,
              title: true,
              muxPlaybackId: true,
              sourceUrl: true,
              muxAssetId: true,
              muxSignedPlaybackId: true,
              posterFrameUrl: true,
              transcript: true,
              subtitles: {
                // Mux-genererede spor er allerede en del af HLS-manifestet og
                // surfacer selv i afspillerens CC-menu — kun kundens egen
                // upload skal hentes her og gives videre som <track>.
                where: { status: "ready", enabled: true, source: "uploaded" },
                select: { languageCode: true, name: true, source: true },
              },
            },
          },
        },
      },
    },
  });

  if (!embed) return notFound();

  const reqHeaders = await headers();
  const { allowed: isDomainAllowed, source } = evaluateEmbedAccess({
    allowedDomains: embed.allowedDomains,
    isInternal: embed.isInternal,
    headers: reqHeaders,
  });

  const resolvedTheme = embed.organizationId
    ? await resolveThemeForOrganization(embed.organizationId)
    : { tokens: DEFAULT_THEME_TOKENS, source: "default" as const };

  if (!isDomainAllowed) {
    await createEmbedBlockAudit({
      organizationId: embed.organizationId ?? null,
      embedId: embed.id,
      source,
    });

    return (
      <div className="flex items-center justify-center w-screen h-screen bg-black text-white font-sans p-6 text-center">
        <p className="opacity-80 text-sm">Afspilning er ikke tilladt fra dette domæne.</p>
      </div>
    );
  }

  const allVariants = embed.groups.flatMap((g) => g.variants);
  // Validate the stored JSON before it reaches the client; bad data simply means no text version.
  const playableVariants = allVariants
    .filter((v) => getVariantVideoSource(v) !== null)
    .map((v) => ({ ...v, transcript: readStoredTranscript(v.transcript) }));
  // Internal projects only ever hand the player short-lived signed sources.
  const readyVariants = embed.isInternal
    ? await signVariantsForInternalEmbed(playableVariants)
    : playableVariants.map((v) => ({
        id: v.id,
        lang: v.lang,
        title: v.title,
        muxPlaybackId: v.muxPlaybackId,
        sourceUrl: v.sourceUrl,
        posterFrameUrl: v.posterFrameUrl,
        transcript: v.transcript,
        subtitles: v.subtitles,
        playbackToken: null,
      }));

  if (readyVariants.length === 0) {
    return (
      <div className="flex items-center justify-center w-screen h-screen bg-black text-white font-sans">
        <p className="opacity-50 text-sm">Videoen behandles eller er ikke uploadet endnu.</p>
      </div>
    );
  }

  return (
    <main className="np-themed w-screen h-screen bg-black overflow-hidden m-0 p-0" style={buildThemeCssVars(resolvedTheme.tokens)}>
      <MuxPlayerClient
        initialVariant={readyVariants[0]}
        allVariants={readyVariants}
        embedName={embed.name}
      />
    </main>
  );
}

async function createEmbedBlockAudit(input: {
  organizationId: string | null;
  embedId: string;
  source: SourceHost | null;
}): Promise<void> {
  if (!input.organizationId) return;

  const sourceLabel = formatSourceHost(input.source);

  try {
    await prisma.auditLog.create({
      data: {
        organizationId: input.organizationId,
        userId: null,
        userName: null,
        action: "BLOCKERET_EMBED_DOMAIN",
        target: `Embed ${input.embedId} blokeret (domain) fra ${sourceLabel}`,
      },
    });
  } catch {
    // Embed-response må ikke fejle hvis audit-log ikke kan skrives.
  }
}
