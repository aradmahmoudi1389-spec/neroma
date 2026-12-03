import { test } from "node:test";
import assert from "node:assert/strict";
import { readBody, DEFAULT_BODY_BYTES } from "../src/lib/request-body.ts";

function jsonRequest(text: string, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/test", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: text,
  });
}

test("readBody: parses a JSON object within the limit", async () => {
  assert.deepEqual(await readBody(jsonRequest('{"a":1}')), { a: 1 });
});

test("readBody: refuses bodies over the limit, judged by actual bytes", async () => {
  const big = JSON.stringify({ s: "x".repeat(DEFAULT_BODY_BYTES) });
  assert.equal(await readBody(jsonRequest(big)), null);
});

test("readBody: refuses when the declared Content-Length is over the limit, even if the body is small", async () => {
  const req = jsonRequest('{"a":1}', { "Content-Length": String(DEFAULT_BODY_BYTES + 1) });
  assert.equal(await readBody(req), null);
});

test("readBody: a custom limit lets a larger body through", async () => {
  const text = JSON.stringify({ s: "x".repeat(100_000) });
  assert.equal(await readBody(jsonRequest(text)), null);
  assert.ok(await readBody(jsonRequest(text), 200_000));
});

test("readBody: rejects arrays, scalars, and invalid JSON", async () => {
  assert.equal(await readBody(jsonRequest("[1,2]")), null);
  assert.equal(await readBody(jsonRequest("42")), null);
  assert.equal(await readBody(jsonRequest("{not json")), null);
});
