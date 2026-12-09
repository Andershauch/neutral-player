import type { ThemeTokens } from "@/lib/theme-schema";

/// WCAG 2.1 contrast checks for the colours a customer picks in the branding editor.
/// Only plain hex colours are checked; colours with transparency (rgba) depend on what
/// is behind them (e.g. the video) and cannot be judged here.

export const MIN_TEXT_CONTRAST = 4.5; // 1.4.3, normal text
export const MIN_NON_TEXT_CONTRAST = 3; // 1.4.11, icons and controls

function parseHex(color: unknown): [number, number, number] | null {
  if (typeof color !== "string") return null;
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return null;
  const hex = match[1].length === 3 ? match[1].replace(/./g, (c) => c + c) : match[1];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/// Contrast ratio between two hex colours (1 to 21), or null if either is not a hex colour.
export function contrastRatio(a: unknown, b: unknown): number | null {
  const ca = parseHex(a);
  const cb = parseHex(b);
  if (!ca || !cb) return null;
  const [light, dark] = [relativeLuminance(ca), relativeLuminance(cb)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

export interface ContrastWarning {
  /// What the pair is used for, in Danish, for the admin.
  label: string;
  ratio: number;
  required: number;
}

const WHITE = "#ffffff";

/// One problem as a Danish sentence, e.g. "Hvid tekst på knapper (Primary): 2,4:1 (skal være mindst 4,5:1)".
export function formatContrastProblem(problem: ContrastWarning): string {
  const ratio = problem.ratio.toLocaleString("da-DK");
  const required = problem.required.toLocaleString("da-DK");
  return `${problem.label}: ${ratio}:1 (skal være mindst ${required}:1)`;
}

export const CONTRAST_BLOCK_MESSAGE = "Farverne har for lav kontrast til WCAG 2.1 AA og kan ikke gemmes.";

export function findThemeContrastProblems(tokens: ThemeTokens): ContrastWarning[] {
  // Stored themes may be older and miss fields; a missing colour is simply not checked.
  const colors: Partial<ThemeTokens["colors"]> = tokens?.colors ?? {};
  const player: Partial<ThemeTokens["player"]> = tokens?.player ?? {};
  const checks: Array<[string, unknown, unknown, number]> = [
    ["Hvid tekst på knapper (Primary)", WHITE, colors.primary, MIN_TEXT_CONTRAST],
    ["Hvid tekst på knapper ved hover (Primary Strong)", WHITE, colors.primaryStrong, MIN_TEXT_CONTRAST],
    ["Tekst (Foreground) på Surface", colors.foreground, colors.surface, MIN_TEXT_CONTRAST],
    ["Tekst (Foreground) på Background", colors.foreground, colors.background, MIN_TEXT_CONTRAST],
    ["Dæmpet tekst (Muted) på Surface", colors.muted, colors.surface, MIN_TEXT_CONTRAST],
    ["Success FG på Success BG", colors.successFg, colors.successBg, MIN_TEXT_CONTRAST],
    ["Warning FG på Warning BG", colors.warningFg, colors.warningBg, MIN_TEXT_CONTRAST],
    ["Fejltekst (Danger) på Surface", colors.danger, colors.surface, MIN_TEXT_CONTRAST],
    ["Hvidt afspilningsikon på Play BG", WHITE, player.playButtonBg, MIN_NON_TEXT_CONTRAST],
  ];
  const problems: ContrastWarning[] = [];
  for (const [label, fg, bg, required] of checks) {
    const ratio = contrastRatio(fg, bg);
    if (ratio !== null && ratio < required) {
      problems.push({ label, ratio: Math.round(ratio * 100) / 100, required });
    }
  }
  return problems;
}
