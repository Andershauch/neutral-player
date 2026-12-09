import { describe, expect, it } from "vitest";
import { MIN_PASSWORD_LENGTH, validateSetupInput } from "@/lib/setup-validation";

describe("validateSetupInput", () => {
  const valid = { organizationName: "  Eksempel Kommune ", email: " Admin@Eksempel.DK ", password: "x".repeat(MIN_PASSWORD_LENGTH) };

  it("trims and normalizes valid input", () => {
    const result = validateSetupInput(valid);
    expect(result).toEqual({
      ok: true,
      value: {
        organizationName: "Eksempel Kommune",
        email: "admin@eksempel.dk",
        password: valid.password,
        video: { tokenId: undefined, tokenSecret: undefined, webhookSecret: undefined },
        mail: { provider: "none" },
      },
    });
  });

  it("rejects a missing or too short organization name", () => {
    expect(validateSetupInput({ ...valid, organizationName: " a " }).ok).toBe(false);
  });

  it("rejects an invalid email", () => {
    expect(validateSetupInput({ ...valid, email: "not-an-email" }).ok).toBe(false);
  });

  it("rejects a password below the minimum length", () => {
    expect(validateSetupInput({ ...valid, password: "x".repeat(MIN_PASSWORD_LENGTH - 1) }).ok).toBe(false);
  });

  it("rejects non-object bodies", () => {
    expect(validateSetupInput(null).ok).toBe(false);
    expect(validateSetupInput("text").ok).toBe(false);
  });

  it("caps the organization name length", () => {
    const result = validateSetupInput({ ...valid, organizationName: "x".repeat(200) });
    expect(result.ok && result.value.organizationName.length).toBe(80);
  });

  it("accepts optional Mux credentials", () => {
    const result = validateSetupInput({ ...valid, muxTokenId: "id", muxTokenSecret: "secret" });
    expect(result.ok && result.value.video).toEqual({ tokenId: "id", tokenSecret: "secret", webhookSecret: undefined });
  });

  it("rejects a Mux token id without a secret", () => {
    expect(validateSetupInput({ ...valid, muxTokenId: "id" }).ok).toBe(false);
  });
});
