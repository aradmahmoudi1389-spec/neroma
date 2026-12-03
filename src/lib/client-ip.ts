import { isIP } from "node:net";

/**
 * Client IP for rate limiting. Forwarded headers are NOT trusted by default.
 *
 * An operator may name ONE header (TRUSTED_CLIENT_IP_HEADER, e.g. "x-real-ip") only after
 * verifying that the hosting proxy overwrites it on every request. Without that, this returns
 * null and IP-based limits are skipped; phone-based limits still apply. X-Forwarded-For is
 * never read here, because a client can set it to any value.
 */
export function trustedClientIp(req: Request): string | null {
  const name = process.env.TRUSTED_CLIENT_IP_HEADER?.trim().toLowerCase();
  if (!name) return null;
  if (!/^[a-z0-9-]{1,40}$/.test(name) || name === "x-forwarded-for") return null;
  const raw = req.headers.get(name);
  if (!raw) return null;
  const value = raw.trim();
  // A single address only. A comma-separated list means the header was appended to, not overwritten.
  if (value.includes(",") || value.includes(" ")) return null;
  return isIP(value) ? value : null;
}
