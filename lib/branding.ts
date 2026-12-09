import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { readSettings, SETTING_KEYS } from "@/lib/settings/store";

/// White-label: public pages, page titles, the favicon and the admin show the
/// organisation's own name. The product name only appears when an admin
/// turns on "Drevet af Neutralplayer" under Indstillinger.

/// Used before /setup has created the organisation.
export const FALLBACK_SITE_NAME = "Video";

export interface InstallationBranding {
  name: string;
  showProductName: boolean;
}

export const getInstallationBranding = cache(async (): Promise<InstallationBranding> => {
  try {
    const [organization, settings] = await Promise.all([
      // The installation's organisation is the first one created (by /setup).
      prisma.organization.findFirst({ orderBy: { createdAt: "asc" }, select: { name: true } }),
      readSettings([SETTING_KEYS.brandingShowProductName]),
    ]);
    return {
      name: organization?.name?.trim() || FALLBACK_SITE_NAME,
      showProductName: settings[SETTING_KEYS.brandingShowProductName] === "true",
    };
  } catch {
    // Branding must never take a page down (e.g. while the database starts).
    return { name: FALLBACK_SITE_NAME, showProductName: false };
  }
});

export function brandInitial(name: string): string {
  const first = Array.from(name.trim())[0];
  return first ? first.toLocaleUpperCase("da-DK") : "V";
}
