import { test } from "node:test";
import assert from "node:assert/strict";
import {
  estimateTokens,
  checkInputBudget,
  costMicros,
  parsePriceTable,
  MAX_INPUT_TOKENS_ESTIMATE,
  MAX_OUTPUT_TOKENS,
} from "../src/lib/ai-cost.ts";

test("estimateTokens: over-counts (one token per two characters), never under-counts", () => {
  assert.equal(estimateTokens(""), 0);
  assert.equal(estimateTokens("a"), 1);
  assert.equal(estimateTokens("abcd"), 2);
  assert.equal(estimateTokens("abcde"), 3);
});

test("checkInputBudget: accepts up to the limit and refuses above it", () => {
  const atLimit = "x".repeat(MAX_INPUT_TOKENS_ESTIMATE * 2);
  assert.equal(checkInputBudget([atLimit]).ok, true);
  const over = checkInputBudget([atLimit, "x"]);
  assert.equal(over.ok, false);
  assert.ok(over.estimatedTokens > MAX_INPUT_TOKENS_ESTIMATE);
});

test("checkInputBudget: counts the system prompt and every message together", () => {
  // Each part is exactly half the budget, so one part fits and two together do not.
  const half = "x".repeat(MAX_INPUT_TOKENS_ESTIMATE);
  assert.equal(checkInputBudget([half]).ok, true);
  assert.equal(checkInputBudget([half, half]).ok, true, "exactly at the limit is allowed");
  assert.equal(checkInputBudget([half, half, "x"]).ok, false, "one extra character tips it over");
});

test("output cap is a positive, bounded constant", () => {
  assert.ok(MAX_OUTPUT_TOKENS > 0 && MAX_OUTPUT_TOKENS <= 8000);
});

test("costMicros: computes cost from a configured price and rounds up", () => {
  const prices = { "tars:m": { inputPerMillionMicros: 1_000_000, outputPerMillionMicros: 2_000_000 } };
  // 1,000 input tokens at 1 unit per million = 1,000 micro-units; 500 output at 2 per million = 1,000 micro-units.
  assert.equal(costMicros("tars:m", { inputTokens: 1000, outputTokens: 500 }, prices), 2000);
  // Fractions round up, so a tiny call is never recorded as free.
  assert.equal(costMicros("tars:m", { inputTokens: 1, outputTokens: 0 }, prices), 1);
  assert.equal(costMicros("tars:m", { inputTokens: 0, outputTokens: 0 }, prices), 0);
});

test("costMicros: an unpriced model returns null, never zero (no silent free calls)", () => {
  assert.equal(costMicros("unknown:model", { inputTokens: 10, outputTokens: 10 }, {}), null);
});

test("parsePriceTable: empty or invalid configuration yields no prices", () => {
  assert.deepEqual(parsePriceTable(undefined), {});
  assert.deepEqual(parsePriceTable(""), {});
  assert.deepEqual(parsePriceTable("not json"), {});
  assert.deepEqual(parsePriceTable("[]"), {});
  assert.deepEqual(parsePriceTable("null"), {});
});

test("parsePriceTable: drops entries with negative, fractional, or missing values", () => {
  const raw = JSON.stringify({
    good: { inputPerMillionMicros: 5, outputPerMillionMicros: 7 },
    negative: { inputPerMillionMicros: -1, outputPerMillionMicros: 7 },
    fraction: { inputPerMillionMicros: 1.5, outputPerMillionMicros: 7 },
    missing: { inputPerMillionMicros: 5 },
    text: "x",
  });
  assert.deepEqual(parsePriceTable(raw), { good: { inputPerMillionMicros: 5, outputPerMillionMicros: 7 } });
});
