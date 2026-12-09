import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { brandInitial, getInstallationBranding } from "@/lib/branding";
import { resolveThemeForOrganization } from "@/lib/theme";
import { DEFAULT_THEME_TOKENS } from "@/lib/theme-schema";

/// Favicon: the first letter of the organisation's name on its primary colour
/// (white-label; replaces the default Next.js favicon).

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

async function primaryColor(): Promise<string> {
  try {
    const organization = await prisma.organization.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
    if (!organization) return DEFAULT_THEME_TOKENS.colors.primary;
    return (await resolveThemeForOrganization(organization.id)).tokens.colors.primary;
  } catch {
    return DEFAULT_THEME_TOKENS.colors.primary;
  }
}

export default async function Icon() {
  await connection();
  const [{ name }, background] = await Promise.all([getInstallationBranding(), primaryColor()]);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background,
          color: "#ffffff",
          fontSize: 40,
          fontWeight: 800,
          borderRadius: 14,
        }}
      >
        {brandInitial(name)}
      </div>
    ),
    size
  );
}
