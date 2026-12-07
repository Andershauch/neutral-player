import { cache } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type OrgRole = "owner" | "admin" | "editor" | "viewer";

export interface OrgContext {
  orgId: string;
  role: OrgRole;
  userId: string;
}

function isOrgRole(value: string): value is OrgRole {
  return value === "owner" || value === "admin" || value === "editor" || value === "viewer";
}

async function getCurrentOrgContextUncached(): Promise<OrgContext | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return null;
  }

  // Session may occasionally miss id on older tokens, so resolve by email when needed.
  let userId = session.user.id;
  if (!userId) {
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });
    if (!user) {
      return null;
    }
    userId = user.id;
  }

  // Standalone: there is exactly one organization, and users only join it via
  // setup or an accepted invite. A user without membership has no access.
  const membership = await prisma.organizationUser.findUnique({
    where: { userId },
    select: {
      organizationId: true,
      role: true,
    },
  });

  if (!membership || !isOrgRole(membership.role)) {
    return null;
  }

  return {
    orgId: membership.organizationId,
    role: membership.role,
    userId,
  };
}

// Hver admin-side kalder en getOrgContextFor*-helper oven i at layoutet selv
// slaar op — uden request-scoped memoization koerer session+DB-opslaget
// derfor to gange for hver eneste navigation. React sin cache() gendeler
// resultatet paa tvaers af alle kald inden for samme request.
export const getCurrentOrgContext = cache(getCurrentOrgContextUncached);
