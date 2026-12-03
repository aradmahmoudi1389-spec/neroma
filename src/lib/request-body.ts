/** Default body ceiling for JSON endpoints. Routes that carry file contents pass a larger limit. */
export const DEFAULT_BODY_BYTES = 64 * 1024;

/**
 * Reads a JSON object body. Returns null for invalid JSON, non-object bodies, or bodies larger than
 * `maxBytes`. The declared Content-Length is checked before the body is read; the decoded size is
 * checked again, so a missing or wrong header cannot bypass the limit.
 *
 * Kept free of framework imports so it can run under plain `node --test`. Routes import it via `@/lib/http`.
 */
export async function readBody(req: Request, maxBytes = DEFAULT_BODY_BYTES): Promise<Record<string, unknown> | null> {
  try {
    const declared = req.headers.get("content-length");
    if (declared !== null && Number(declared) > maxBytes) return null;
    const text = await req.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) return null;
    const data = JSON.parse(text) as unknown;
    return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
