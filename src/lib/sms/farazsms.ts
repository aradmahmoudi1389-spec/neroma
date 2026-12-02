/**
 * FarazSMS (iranpayamak) pattern-SMS adapter for OTP delivery.
 *
 * Contract (as provided by the account owner):
 *   POST https://api.iranpayamak.com/ws/v1/sms/pattern
 *   Headers: Api-Key: <SMS_API_KEY>, Content-Type: application/json
 *   Body: { code: <SMS_PATTERN_CODE>, attributes: { code: <otp> }, recipient, line_number: <SMS_SENDER_LINE>, number_format: "english" }
 *
 * Secrets: the API key is read only from the environment and is never included in any error,
 * log line, or return value. The OTP is never logged. Success is accepted only when the
 * provider answers with an HTTP 2xx status and a JSON object.
 */

export const FARAZ_BASE_URL = "https://api.iranpayamak.com";
export const FARAZ_PATTERN_PATH = "/ws/v1/sms/pattern";
export const FARAZ_TIMEOUT_MS = 10_000;

export const SMS_ENV_NAMES = ["SMS_API_KEY", "SMS_PATTERN_CODE", "SMS_SENDER_LINE"] as const;

export type SmsErrorCode = "config_missing" | "http_error" | "invalid_response" | "timeout" | "network_error";

export class SmsError extends Error {
  readonly code: SmsErrorCode;
  readonly status?: number;
  constructor(code: SmsErrorCode, message: string, status?: number) {
    super(message);
    this.name = "SmsError";
    this.code = code;
    this.status = status;
  }
}

export type SmsConfig = { apiKey: string; patternCode: string; senderLine: string };

/** Reads the three required variables. Throws listing only the NAMES that are missing. */
export function readSmsConfig(env: Record<string, string | undefined> = process.env): SmsConfig {
  const missing = SMS_ENV_NAMES.filter((n) => !env[n]?.trim());
  if (missing.length) {
    throw new SmsError("config_missing", `متغیرهای محیطی پیامک تنظیم نشده‌اند: ${missing.join(", ")}`);
  }
  return {
    apiKey: env.SMS_API_KEY!.trim(),
    patternCode: env.SMS_PATTERN_CODE!.trim(),
    senderLine: env.SMS_SENDER_LINE!.trim(),
  };
}

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/**
 * Sends one OTP. `recipient` must already be a validated 09xxxxxxxxx number.
 * Resolves only when the provider accepted the request; otherwise throws SmsError.
 */
export async function sendFarazPatternSms(
  recipient: string,
  code: string,
  config: SmsConfig,
  fetchImpl: FetchLike = fetch,
  timeoutMs: number = FARAZ_TIMEOUT_MS,
): Promise<void> {
  const body = JSON.stringify({
    code: config.patternCode,
    attributes: { code },
    recipient,
    line_number: config.senderLine,
    number_format: "english",
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetchImpl(`${FARAZ_BASE_URL}${FARAZ_PATTERN_PATH}`, {
      method: "POST",
      headers: { "Api-Key": config.apiKey, "Content-Type": "application/json" },
      body,
      signal: controller.signal,
    });
  } catch (e) {
    const aborted = (e as { name?: string })?.name === "AbortError";
    throw aborted
      ? new SmsError("timeout", "سرویس پیامک در مهلت مقرر پاسخ نداد.")
      : new SmsError("network_error", "ارتباط با سرویس پیامک برقرار نشد.");
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    throw new SmsError("http_error", `سرویس پیامک خطا برگرداند (HTTP ${res.status}).`, res.status);
  }

  let parsed: unknown;
  try {
    parsed = await res.json();
  } catch {
    throw new SmsError("invalid_response", "پاسخ سرویس پیامک معتبر نبود.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new SmsError("invalid_response", "پاسخ سرویس پیامک معتبر نبود.");
  }
}
