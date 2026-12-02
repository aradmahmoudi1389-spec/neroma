import { test } from "node:test";
import assert from "node:assert/strict";
import { generateOtpCode, hashOtp, otpMatches, OTP_MAX_ATTEMPTS, OTP_TTL_MS } from "../src/lib/auth/otp.ts";
import { newSessionToken, hashSessionToken, sessionExpiry, SESSION_DAYS } from "../src/lib/auth/session.ts";
import { normalizePhone } from "../src/lib/auth/phone.ts";
import { roleAtLeast, asRole } from "../src/lib/auth/access.ts";
import { isValidPath, validateFiles, MAX_FILE_BYTES, parseProjectName } from "../src/lib/validation.ts";

const KEY = "k".repeat(40);

test("OTP is six digits, zero-padded, and never the same format as a password", () => {
  for (let i = 0; i < 200; i++) {
    const c = generateOtpCode();
    assert.match(c, /^\d{6}$/);
  }
});

test("OTP hash verifies only the right phone and code", () => {
  const h = hashOtp("09120000000", "123456", KEY);
  assert.equal(otpMatches("09120000000", "123456", h, KEY), true);
  assert.equal(otpMatches("09120000000", "123457", h, KEY), false);
  assert.equal(otpMatches("09120000001", "123456", h, KEY), false, "same code on another phone must not match");
  assert.equal(otpMatches("09120000000", "123456", hashOtp("09120000000", "123456", "x".repeat(40)), KEY), false);
});

test("OTP hash is not the code itself and is hex", () => {
  const h = hashOtp("09120000000", "654321", KEY);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.ok(!h.includes("654321"));
});

test("OTP policy constants", () => {
  assert.equal(OTP_MAX_ATTEMPTS, 5);
  assert.equal(OTP_TTL_MS, 120_000);
});

test("session token is random, url-safe, and stored only as a hash", () => {
  const a = newSessionToken();
  const b = newSessionToken();
  assert.notEqual(a, b);
  assert.match(a, /^[A-Za-z0-9_-]{43}$/);
  const h = hashSessionToken(a);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.notEqual(h, a);
  assert.equal(hashSessionToken(a), h, "hash is deterministic");
});

test("session expiry is about SESSION_DAYS ahead", () => {
  const now = 1_000_000_000_000;
  const exp = sessionExpiry(now).getTime();
  assert.equal(exp - now, SESSION_DAYS * 24 * 60 * 60 * 1000);
});

test("phone normalization accepts common Iranian forms and rejects the rest", () => {
  assert.equal(normalizePhone("09123456789"), "09123456789");
  assert.equal(normalizePhone("0912 345 6789"), "09123456789");
  assert.equal(normalizePhone("+989123456789"), "09123456789");
  assert.equal(normalizePhone("00989123456789"), "09123456789");
  assert.equal(normalizePhone("۰۹۱۲۳۴۵۶۷۸۹"), "09123456789");
  assert.equal(normalizePhone("0812345678"), null);
  assert.equal(normalizePhone("0912345678"), null, "too short");
  assert.equal(normalizePhone("09123456789x"), null);
  assert.equal(normalizePhone(""), null);
});

test("role ordering: owner > editor > viewer; missing role denied", () => {
  assert.equal(roleAtLeast("owner", "viewer"), true);
  assert.equal(roleAtLeast("editor", "editor"), true);
  assert.equal(roleAtLeast("viewer", "editor"), false);
  assert.equal(roleAtLeast(null, "viewer"), false);
  assert.equal(asRole("owner"), "owner");
  assert.equal(asRole("admin"), null, "unknown role strings are rejected");
  assert.equal(asRole(undefined), null);
});

test("file paths: safe relative paths only", () => {
  assert.equal(isValidPath("index.html"), true);
  assert.equal(isValidPath("src/app/page.tsx"), true);
  assert.equal(isValidPath("../etc/passwd"), false);
  assert.equal(isValidPath("a/../b"), false);
  assert.equal(isValidPath("/abs/path"), false);
  assert.equal(isValidPath("a//b"), false);
  assert.equal(isValidPath("a b.txt"), false, "spaces are not allowed");
  assert.equal(isValidPath(""), false);
  assert.equal(isValidPath("x".repeat(201)), false);
});

test("validateFiles rejects bad paths and oversize content", () => {
  assert.deepEqual(validateFiles({ "a.txt": "ok" }), []);
  assert.equal(validateFiles({ "../x": "ok" }).length, 1);
  assert.equal(validateFiles({ "big.txt": "x".repeat(MAX_FILE_BYTES + 1) }).length, 1);
  assert.equal(validateFiles(["not", "an", "object"]).length, 1);
});

test("project names are trimmed and bounded", () => {
  assert.equal(parseProjectName("  کافه  "), "کافه");
  assert.equal(parseProjectName("   "), null);
  assert.equal(parseProjectName("x".repeat(61)), null);
  assert.equal(parseProjectName(42), null);
});
