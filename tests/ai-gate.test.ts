import { test } from "node:test";
import assert from "node:assert/strict";
import { chatEnabled, providerCallsDisabled, CHAT_RATE_PER_MINUTE } from "../src/lib/ai-gate.ts";

test("provider kill switch: only the exact value \"true\" blocks provider calls", () => {
  assert.equal(providerCallsDisabled({ NEROMA_DISABLE_PROVIDER_CALLS: "true" }), true);
  assert.equal(providerCallsDisabled({}), false);
  assert.equal(providerCallsDisabled({ NEROMA_DISABLE_PROVIDER_CALLS: "false" }), false);
  assert.equal(providerCallsDisabled({ NEROMA_DISABLE_PROVIDER_CALLS: "TRUE" }), false);
});

test("chat gate: only the exact string \"true\" opens the endpoint", () => {
  assert.equal(chatEnabled({ AI_CHAT_ENABLED: "true" }), true);
  for (const v of [undefined, "", "TRUE", "True", "1", "yes", "false", " true", "true "]) {
    assert.equal(chatEnabled({ AI_CHAT_ENABLED: v }), false, `value ${JSON.stringify(v)} must keep the endpoint closed`);
  }
  assert.equal(chatEnabled({}), false, "a missing variable must keep the endpoint closed");
});

test("chat rate limit constant is bounded", () => {
  assert.ok(CHAT_RATE_PER_MINUTE >= 1 && CHAT_RATE_PER_MINUTE <= 60);
});
