import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import type { SetupInput } from "@/lib/setup-validation";
import { hasAnyVideoSetting } from "@/lib/settings/video-settings-input";
import { saveVideoSettings } from "@/lib/settings/video-settings";
import { saveMailSettings } from "@/lib/settings/mail-settings";

/// The standalone edition runs exactly one organization. Setup is complete
/// once that organization exists; until then every visitor is sent to /setup.
export async function isSetupComplete(): Promise<boolean> {
  const count = await prisma.organization.count();
  return count > 0;
}

export class SetupAlreadyCompleteError extends Error {
  constructor() {
    super("Setup er allerede gennemført.");
  }
}

/// Creates the single organization and its first admin in one transaction.
/// Refuses to run once an organization exists, so /setup cannot be replayed.
export async function runInitialSetup(input: SetupInput): Promise<{ organizationId: string; userId: string }> {
  const passwordHash = await hash(input.password, 10);

  return prisma.$transaction(async (tx) => {
    if ((await tx.organization.count()) > 0) {
      throw new SetupAlreadyCompleteError();
    }

    const organization = await tx.organization.create({
      data: { name: input.organizationName },
      select: { id: true },
    });

    const user = await tx.user.upsert({
      where: { email: input.email },
      create: { email: input.email, name: input.email.split("@")[0], password: passwordHash, role: "admin" },
      update: { password: passwordHash, role: "admin" },
      select: { id: true, name: true, email: true },
    });

    await tx.organizationUser.create({
      data: { organizationId: organization.id, userId: user.id, role: "owner" },
    });

    if (input.mail.provider !== "none") {
      await saveMailSettings(input.mail, tx);
    }
    if (hasAnyVideoSetting(input.video)) {
      await saveVideoSettings(input.video, tx);
    }

    await tx.organizationActivation.create({
      data: { organizationId: organization.id },
    });

    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        userId: user.id,
        userName: user.name || user.email,
        action: "SETUP_COMPLETED",
        target: `Organisationen ${input.organizationName} blev oprettet`,
      },
    });

    return { organizationId: organization.id, userId: user.id };
  });
}
