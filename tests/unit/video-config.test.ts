import { describe, expect, it } from "vitest";
import { resolveMuxConfig } from "@/lib/video/config";
import { SETTING_KEYS } from "@/lib/settings/store";

describe("resolveMuxConfig", () => {
  it("prefers values saved in the app over environment variables", () => {
    const config = resolveMuxConfig(
      { [SETTING_KEYS.muxTokenId]: "db-id", [SETTING_KEYS.muxTokenSecret]: "db-secret" },
      { MUX_TOKEN_ID: "env-id", MUX_TOKEN_SECRET: "env-secret", MUX_WEBHOOK_SECRET: "env-hook" }
    );
    expect(config.tokenId).toEqual({ value: "db-id", source: "database" });
    expect(config.tokenSecret).toEqual({ value: "db-secret", source: "database" });
    expect(config.webhookSecret).toEqual({ value: "env-hook", source: "env" });
  });

  it("falls back to environment variables", () => {
    const config = resolveMuxConfig({}, { MUX_TOKEN_ID: "env-id", MUX_TOKEN_SECRET: "env-secret" });
    expect(config.tokenId.source).toBe("env");
    expect(config.tokenSecret.source).toBe("env");
    expect(config.webhookSecret).toEqual({ value: null, source: "none" });
  });

  it("reports missing values", () => {
    const config = resolveMuxConfig({}, {});
    expect(config.tokenId).toEqual({ value: null, source: "none" });
  });
});
