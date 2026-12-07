import { describe, expect, it } from "vitest";
import { decryptSettingValue, encryptSettingValue } from "@/lib/settings/crypto";

describe("settings encryption", () => {
  const secret = "test-installation-secret";

  it("round-trips a value", () => {
    const payload = encryptSettingValue("mux-token-secret", secret);
    expect(decryptSettingValue(payload, secret)).toBe("mux-token-secret");
  });

  it("does not store the plain value", () => {
    const payload = encryptSettingValue("mux-token-secret", secret);
    expect(payload).not.toContain("mux-token-secret");
    expect(payload.startsWith("v1:")).toBe(true);
  });

  it("uses a fresh IV for every encryption", () => {
    expect(encryptSettingValue("same", secret)).not.toBe(encryptSettingValue("same", secret));
  });

  it("refuses to decrypt with another secret", () => {
    const payload = encryptSettingValue("value", secret);
    expect(() => decryptSettingValue(payload, "another-secret")).toThrow();
  });

  it("detects tampering", () => {
    const [version, iv, tag, ciphertext] = encryptSettingValue("value", secret).split(":");
    const tampered = Buffer.from(ciphertext, "base64");
    tampered[0] ^= 0xff;
    expect(() => decryptSettingValue([version, iv, tag, tampered.toString("base64")].join(":"), secret)).toThrow();
  });

  it("rejects unknown formats", () => {
    expect(() => decryptSettingValue("plain-text", secret)).toThrow();
  });
});
