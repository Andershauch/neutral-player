/// Pure setup/account validation, shared by the server routes and the client forms.
export const MIN_PASSWORD_LENGTH = 8;

export interface SetupInput {
  organizationName: string;
  email: string;
  password: string;
}

export type SetupValidation =
  | { ok: true; value: SetupInput }
  | { ok: false; error: string };

export function validateSetupInput(raw: unknown): SetupValidation {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const organizationName = typeof body.organizationName === "string" ? body.organizationName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (organizationName.length < 2) {
    return { ok: false, error: "Organisationens navn skal være mindst 2 tegn." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Skriv en gyldig email." };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: `Adgangskoden skal være mindst ${MIN_PASSWORD_LENGTH} tegn.` };
  }

  return { ok: true, value: { organizationName: organizationName.slice(0, 80), email, password } };
}
