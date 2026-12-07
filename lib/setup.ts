import { prisma } from "@/lib/prisma";

/// The standalone edition runs exactly one organization. Setup is complete
/// once that organization exists; until then every visitor is sent to /setup.
export async function isSetupComplete(): Promise<boolean> {
  const count = await prisma.organization.count();
  return count > 0;
}
