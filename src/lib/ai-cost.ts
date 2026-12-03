/**
 * Pure cost-control helpers for AI provider calls. No I/O, no prices.
 *
 * Prices are never hardcoded here: callers pass a price table that comes from configuration.
 * Token counts are estimates until a provider returns real usage; the estimate is deliberately
 * conservative (it over-counts) so a budget check never under-reserves.
 */

/** Hard ceilings applied before any provider call. */
export const MAX_INPUT_TOKENS_ESTIMATE = 6_000;
/** Sent to providers as `max_tokens` so a single reply cannot exceed this many output tokens. */
export const MAX_OUTPUT_TOKENS = 1_500;
/** Largest provider response body accepted, in characters. Larger replies are treated as provider errors. */
export const MAX_PROVIDER_RESPONSE_CHARS = 1_000_000;

/**
 * Conservative token estimate: one token per two characters. Persian and mixed text usually
 * tokenizes to fewer characters per token, so this over-counts, which is the safe direction.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 2);
}

export type InputBudget = { ok: true; estimatedTokens: number } | { ok: false; estimatedTokens: number };

/** Checks the estimated input size of a full provider payload (system prompt plus messages). */
export function checkInputBudget(texts: string[], limit = MAX_INPUT_TOKENS_ESTIMATE): InputBudget {
  const estimatedTokens = texts.reduce((sum, t) => sum + estimateTokens(t), 0);
  return estimatedTokens <= limit ? { ok: true, estimatedTokens } : { ok: false, estimatedTokens };
}

/** Price per one million tokens, in the smallest currency unit used by the billing layer (micro-units). */
export type ModelPrice = { inputPerMillionMicros: number; outputPerMillionMicros: number };

/** Keyed by provider and model, e.g. "tars:claude-haiku-5-5". Supplied by configuration. */
export type PriceTable = Record<string, ModelPrice>;

export type Usage = { inputTokens: number; outputTokens: number };

/**
 * Cost in micro-units for one call. Returns null when no price is configured for the model, so the
 * caller can record "unpriced" rather than assume a free call.
 */
export function costMicros(priceKey: string, usage: Usage, prices: PriceTable): number | null {
  const price = prices[priceKey];
  if (!price) return null;
  const input = (usage.inputTokens * price.inputPerMillionMicros) / 1_000_000;
  const output = (usage.outputTokens * price.outputPerMillionMicros) / 1_000_000;
  return Math.ceil(input + output);
}

/**
 * Parses a price table from a JSON string in configuration. Invalid input yields an empty table,
 * which makes every call "unpriced" (fail-safe: no cost is silently assumed).
 */
export function parsePriceTable(raw: string | undefined): PriceTable {
  if (!raw) return {};
  try {
    const data = JSON.parse(raw) as unknown;
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    const out: PriceTable = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      const v = value as Partial<ModelPrice> | null;
      if (
        v &&
        Number.isSafeInteger(v.inputPerMillionMicros) &&
        Number.isSafeInteger(v.outputPerMillionMicros) &&
        (v.inputPerMillionMicros as number) >= 0 &&
        (v.outputPerMillionMicros as number) >= 0
      ) {
        out[key] = { inputPerMillionMicros: v.inputPerMillionMicros as number, outputPerMillionMicros: v.outputPerMillionMicros as number };
      }
    }
    return out;
  } catch {
    return {};
  }
}
