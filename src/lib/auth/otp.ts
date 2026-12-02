import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

/**
 * OTP helpers. The code is never stored: only an HMAC of (phone, code) is kept,
 * keyed with OTP_SECRET, so a leaked database row cannot be brute-forced offline
 * without that secret.
 */

export const OTP_TTL_MS = 2 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export class OtpSecretMissingError extends Error {
  constructor() {
    super("OTP_SECRET is not set.");
  }
}

function secret(): string {
  const s = process.env.OTP_SECRET;
  if (!s || s.length < 32) throw new OtpSecretMissingError();
  return s;
}

/** Six digits, uniformly random (crypto.randomInt, not Math.random). */
export function generateOtpCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashOtp(phone: string, code: string, key: string = secret()): string {
  return createHmac("sha256", key).update(`${phone}:${code}`).digest("hex");
}

/** Constant-time comparison of two hex digests. */
export function otpMatches(phone: string, code: string, storedHash: string, key?: string): boolean {
  const a = Buffer.from(hashOtp(phone, code, key), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
