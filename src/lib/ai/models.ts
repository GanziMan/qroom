/**
 * The only place that names model IDs, prices and effort levels.
 * Checked 2026-12-20 against the provider pages listed in DECISIONS.md.
 * Re-check before launch and whenever a provider announces a change.
 */

export const MODELS = {
  /** Pass A: appliance understanding + original-text OCR + steps. */
  understand: { provider: "anthropic", id: "claude-sonnet-5-5", effort: "medium" },
  /** Pass B: precise bounding boxes (0-1000, [ymin, xmin, ymax, xmax]). Optional: the pipeline keeps Pass A boxes if it fails. */
  localize: { provider: "google", id: "gemini-3.1-pro-preview", thinkingLevel: "LOW" },
  /** Pass C: crop contact-sheet verification. */
  verify: { provider: "anthropic", id: "claude-sonnet-5-5", effort: "low" },
  /** danger/caution labels, steps, warnings + back-translation check. */
  translateRisky: { provider: "anthropic", id: "claude-sonnet-5-5", effort: "low" },
  /** Short "safe" button labels. */
  translateShort: { provider: "anthropic", id: "claude-haiku-5-5", effort: "low" },
  draftGuide: { provider: "anthropic", id: "claude-sonnet-5-5", effort: "medium" },
  translateGuide: { provider: "anthropic", id: "claude-sonnet-5-5", effort: "low" },
} as const;

export type ModelRole = keyof typeof MODELS;

/** USD per 1M tokens. Haiku price applies up to 100k input tokens, Gemini up to 200k. */
export const PRICES: Record<string, { input: number; output: number; cacheRead?: number }> = {
  "claude-sonnet-5-5": { input: 2.0, output: 10.0, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  /** Server-side refusal fallback target for claude-sonnet-5-5 (fallbacks: "default"). */
  "claude-sonnet-5": { input: 2.0, output: 10.0 },
  "gemini-3.1-pro-preview": { input: 2.0, output: 12.0 },
};

export const PRICES_CHECKED_AT = "2026-12-20";

/** Vision limits for Claude 4.7 and later models (used by imageSize.ts). */
export const CLAUDE_IMAGE_LIMITS = { maxEdge: 2576, maxVisualTokens: 4784 } as const;

export function costUsd(
  modelId: string,
  usage: { inputTokens: number; outputTokens: number; cacheReadTokens?: number },
): number {
  const p = PRICES[modelId];
  if (!p) return 0;
  const cached = usage.cacheReadTokens ?? 0;
  return (
    (usage.inputTokens * p.input + usage.outputTokens * p.output + cached * (p.cacheRead ?? p.input)) /
    1_000_000
  );
}
