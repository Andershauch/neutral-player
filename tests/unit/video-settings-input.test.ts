import { describe, expect, it } from "vitest";
import { hasAnyVideoSetting, parseVideoSettingsInput } from "@/lib/settings/video-settings-input";

describe("parseVideoSettingsInput", () => {
  it("accepts a full set of credentials", () => {
    const result = parseVideoSettingsInput({ tokenId: " id ", tokenSecret: " secret ", webhookSecret: "hook" });
    expect(result).toEqual({ ok: true, value: { tokenId: "id", tokenSecret: "secret", webhookSecret: "hook" } });
  });

  it("keeps stored secrets when the secret fields are left empty", () => {
    const result = parseVideoSettingsInput({ tokenId: "id", tokenSecret: "", webhookSecret: "" }, { hasTokenSecret: true });
    expect(result).toEqual({ ok: true, value: { tokenId: "id", tokenSecret: undefined, webhookSecret: undefined } });
  });

  it("requires a token secret when none is stored", () => {
    expect(parseVideoSettingsInput({ tokenId: "id" }).ok).toBe(false);
  });

  it("requires a token id when a secret is given", () => {
    expect(parseVideoSettingsInput({ tokenSecret: "secret" }).ok).toBe(false);
  });

  it("treats an empty token id as removal", () => {
    const result = parseVideoSettingsInput({ tokenId: "" });
    expect(result.ok && result.value.tokenId).toBeNull();
  });

  it("leaves everything unchanged for an empty body", () => {
    const result = parseVideoSettingsInput({});
    expect(result.ok && hasAnyVideoSetting(result.value)).toBe(false);
    expect(result.ok && result.value.tokenId).toBeUndefined();
  });
});
