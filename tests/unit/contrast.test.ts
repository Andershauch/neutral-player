import { describe, expect, it } from "vitest";
import { contrastRatio, findThemeContrastProblems } from "@/lib/contrast";
import { DEFAULT_THEME_TOKENS } from "@/lib/theme-schema";

describe("contrastRatio", () => {
  it("matches the WCAG extremes", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#fff", "#ffffff")).toBeCloseTo(1, 5);
  });

  it("matches known values", () => {
    expect(contrastRatio("#9ca3af", "#ffffff")).toBeCloseTo(2.54, 2);
    expect(contrastRatio("#4b5563", "#ffffff")).toBeCloseTo(7.56, 2);
  });

  it("ignores colours it cannot judge", () => {
    expect(contrastRatio("rgba(0,0,0,0.5)", "#ffffff")).toBeNull();
  });
});

describe("findThemeContrastProblems", () => {
  it("finds nothing wrong with the default theme", () => {
    expect(findThemeContrastProblems(DEFAULT_THEME_TOKENS)).toEqual([]);
  });

  it("warns about a light primary colour under white button text", () => {
    const tokens = { ...DEFAULT_THEME_TOKENS, colors: { ...DEFAULT_THEME_TOKENS.colors, primary: "#87a9f4" } };
    const problems = findThemeContrastProblems(tokens);
    expect(problems.map((p) => p.label)).toContain("Hvid tekst på knapper (Primary)");
    expect(problems[0].required).toBe(4.5);
  });
});
