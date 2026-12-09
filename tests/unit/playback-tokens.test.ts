import { generateKeyPairSync } from "crypto";
import { describe, expect, it } from "vitest";
import { pickPublicPlaybackId, MuxVideoProvider } from "@/lib/video/mux";
import { buildLinkPlaybackPath, signLinkPlayback, verifyLinkPlayback } from "@/lib/video/playback-tokens";
import { parseSigningKeyInput } from "@/lib/settings/video-settings-input";
import { resolveMuxConfig } from "@/lib/video/config";
import { SETTING_KEYS } from "@/lib/settings/store";

const SECRET = "test-secret";
const NOW = 1_800_000_000;

describe("link playback signatures", () => {
  it("verifies a fresh signature for the same version", () => {
    const { exp, sig } = signLinkPlayback("v1", NOW, SECRET, 60);
    expect(verifyLinkPlayback("v1", String(exp), sig, NOW + 59, SECRET)).toBe(true);
  });

  it("rejects expired, tampered, foreign and malformed signatures", () => {
    const { exp, sig } = signLinkPlayback("v1", NOW, SECRET, 60);
    expect(verifyLinkPlayback("v1", String(exp), sig, NOW + 61, SECRET)).toBe(false);
    expect(verifyLinkPlayback("v2", String(exp), sig, NOW, SECRET)).toBe(false);
    expect(verifyLinkPlayback("v1", String(exp + 3600), sig, NOW, SECRET)).toBe(false);
    expect(verifyLinkPlayback("v1", String(exp), sig, NOW, "other-secret")).toBe(false);
    expect(verifyLinkPlayback("v1", null, sig, NOW, SECRET)).toBe(false);
    expect(verifyLinkPlayback("v1", "12abc", sig, NOW, SECRET)).toBe(false);
  });

  it("builds a path whose extension matches the format", () => {
    expect(buildLinkPlaybackPath("v1", "hls", NOW, SECRET)).toMatch(/^\/api\/play\/v1\/video\.m3u8\?exp=\d+&sig=/);
    expect(buildLinkPlaybackPath("v1", "file", NOW, SECRET)).toMatch(/^\/api\/play\/v1\/video\.mp4\?/);
  });
});

describe("pickPublicPlaybackId", () => {
  it("skips signed ids", () => {
    expect(
      pickPublicPlaybackId([
        { id: "signed1", policy: "signed" },
        { id: "public1", policy: "public" },
      ])
    ).toBe("public1");
    expect(pickPublicPlaybackId([{ id: "legacy" }])).toBe("legacy");
    expect(pickPublicPlaybackId([{ id: "signed1", policy: "signed" }])).toBeNull();
    expect(pickPublicPlaybackId(undefined)).toBeNull();
  });
});

function makeMuxStyleKey(): string {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs1", format: "pem" }).toString();
  return Buffer.from(pem).toString("base64");
}

describe("Mux signed playback tokens", () => {
  it("signs a short-lived video token for the signed playback id", async () => {
    const provider = new MuxVideoProvider({
      tokenId: "id",
      tokenSecret: "secret",
      signingKey: { keyId: "key123", privateKey: makeMuxStyleKey() },
    });
    const token = await provider.signPlaybackToken("signedPlayback1", 600);
    const [header, payload] = token.split(".").slice(0, 2).map((part) => JSON.parse(Buffer.from(part, "base64url").toString()));
    expect(header).toMatchObject({ alg: "RS256" });
    expect(payload).toMatchObject({ sub: "signedPlayback1", aud: "v", kid: "key123" });
    const nowSeconds = Math.floor(Date.now() / 1000);
    expect(payload.exp).toBeGreaterThan(nowSeconds + 500);
    expect(payload.exp).toBeLessThanOrEqual(nowSeconds + 601);
  });

  it("refuses to sign without a signing key", async () => {
    const provider = new MuxVideoProvider({ tokenId: "id", tokenSecret: "secret" });
    expect(provider.canSignPlayback).toBe(false);
    await expect(provider.signPlaybackToken("p", 600)).rejects.toThrow(/signeringsnøgle/);
  });
});

describe("parseSigningKeyInput", () => {
  it("accepts a Mux-style key and rejects junk", () => {
    const privateKey = makeMuxStyleKey();
    expect(parseSigningKeyInput({ keyId: "abc123", privateKey }).ok).toBe(true);
    expect(parseSigningKeyInput({ keyId: "abc123", privateKey: "not base64!" }).ok).toBe(false);
    expect(parseSigningKeyInput({ keyId: "abc123", privateKey: Buffer.from("hello").toString("base64") }).ok).toBe(false);
    expect(parseSigningKeyInput({ keyId: "", privateKey }).ok).toBe(false);
  });
});

describe("resolveMuxConfig signing key", () => {
  it("resolves the key id and private key as a pair", () => {
    const fromDb = resolveMuxConfig(
      { [SETTING_KEYS.muxSigningKeyId]: "db-key", [SETTING_KEYS.muxSigningKeyPrivate]: "db-private" },
      { MUX_SIGNING_KEY: "env-key", MUX_PRIVATE_KEY: "env-private" }
    );
    expect(fromDb.signingKey).toEqual({ value: { keyId: "db-key", privateKey: "db-private" }, source: "database" });

    const mixed = resolveMuxConfig(
      { [SETTING_KEYS.muxSigningKeyId]: "db-key" },
      { MUX_SIGNING_KEY: "env-key", MUX_PRIVATE_KEY: "env-private" }
    );
    expect(mixed.signingKey).toEqual({ value: { keyId: "env-key", privateKey: "env-private" }, source: "env" });

    expect(resolveMuxConfig({}, {}).signingKey).toEqual({ value: null, source: "none" });
  });
});
