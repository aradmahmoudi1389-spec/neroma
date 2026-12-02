import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readSmsConfig,
  sendFarazPatternSms,
  FARAZ_BASE_URL,
  FARAZ_PATTERN_PATH,
  SmsError,
  type SmsConfig,
} from "../src/lib/sms/farazsms.ts";

const CONFIG: SmsConfig = { apiKey: "TEST-KEY-DO-NOT-LEAK-12345", patternCode: "PATTERN_TEST", senderLine: "10000000" };
const PHONE = "09123456789";
const OTP = "481516";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

test("success: sends the documented request shape and resolves", async () => {
  let seenUrl = "";
  let seenInit: RequestInit | undefined;
  const fetchMock = async (url: string, init: RequestInit) => {
    seenUrl = url;
    seenInit = init;
    return jsonResponse(200, { status: "ok" });
  };
  await sendFarazPatternSms(PHONE, OTP, CONFIG, fetchMock as never);

  assert.equal(seenUrl, `${FARAZ_BASE_URL}${FARAZ_PATTERN_PATH}`);
  assert.equal(seenUrl, "https://api.iranpayamak.com/ws/v1/sms/pattern");
  assert.equal(seenInit?.method, "POST");
  const headers = seenInit?.headers as Record<string, string>;
  assert.equal(headers["Api-Key"], CONFIG.apiKey);
  assert.equal(headers["Content-Type"], "application/json");
  const body = JSON.parse(seenInit?.body as string);
  assert.deepEqual(body, {
    code: "PATTERN_TEST",
    attributes: { code: OTP },
    recipient: PHONE,
    line_number: "10000000",
    number_format: "english",
  });
});

test("HTTP error status: throws http_error with the status and no secrets", async () => {
  const fetchMock = async () => jsonResponse(401, { message: "unauthorized" });
  await assert.rejects(
    () => sendFarazPatternSms(PHONE, OTP, CONFIG, fetchMock as never),
    (e: unknown) => {
      assert.ok(e instanceof SmsError);
      assert.equal(e.code, "http_error");
      assert.equal(e.status, 401);
      assert.ok(!e.message.includes(CONFIG.apiKey), "error must not contain the API key");
      assert.ok(!e.message.includes(OTP), "error must not contain the OTP");
      return true;
    },
  );
});

test("invalid JSON body on a 200: throws invalid_response", async () => {
  const fetchMock = async () => new Response("<html>oops</html>", { status: 200 });
  await assert.rejects(
    () => sendFarazPatternSms(PHONE, OTP, CONFIG, fetchMock as never),
    (e: unknown) => e instanceof SmsError && e.code === "invalid_response",
  );
});

test("JSON array or scalar on a 200: throws invalid_response", async () => {
  for (const body of [[1, 2], "ok", 42, null]) {
    const fetchMock = async () => jsonResponse(200, body);
    await assert.rejects(
      () => sendFarazPatternSms(PHONE, OTP, CONFIG, fetchMock as never),
      (e: unknown) => e instanceof SmsError && e.code === "invalid_response",
    );
  }
});

test("timeout: aborted request throws timeout", async () => {
  const fetchMock = (_url: string, init: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => {
        const err = new Error("aborted");
        err.name = "AbortError";
        reject(err);
      });
    });
  await assert.rejects(
    () => sendFarazPatternSms(PHONE, OTP, CONFIG, fetchMock as never, 20),
    (e: unknown) => e instanceof SmsError && e.code === "timeout",
  );
});

test("network failure: throws network_error without leaking details", async () => {
  const fetchMock = async () => {
    throw new TypeError("fetch failed: getaddrinfo ENOTFOUND api.iranpayamak.com");
  };
  await assert.rejects(
    () => sendFarazPatternSms(PHONE, OTP, CONFIG, fetchMock as never),
    (e: unknown) => {
      assert.ok(e instanceof SmsError && e.code === "network_error");
      assert.ok(!(e as Error).message.includes("ENOTFOUND"));
      return true;
    },
  );
});

test("readSmsConfig: reads the three variables", () => {
  const cfg = readSmsConfig({ SMS_API_KEY: " k ", SMS_PATTERN_CODE: "p", SMS_SENDER_LINE: "l" });
  assert.deepEqual(cfg, { apiKey: "k", patternCode: "p", senderLine: "l" });
});

test("readSmsConfig: names every missing variable and never a value", () => {
  assert.throws(
    () => readSmsConfig({ SMS_API_KEY: "secret-value-xyz", SMS_PATTERN_CODE: "", SMS_SENDER_LINE: undefined }),
    (e: unknown) => {
      assert.ok(e instanceof SmsError && e.code === "config_missing");
      const msg = (e as Error).message;
      assert.ok(msg.includes("SMS_PATTERN_CODE"));
      assert.ok(msg.includes("SMS_SENDER_LINE"));
      assert.ok(!msg.includes("SMS_API_KEY"), "present variables are not listed");
      assert.ok(!msg.includes("secret-value-xyz"), "values are never included");
      return true;
    },
  );
});
