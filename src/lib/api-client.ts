/**
 * Browser-side wrapper around the NEROMA JSON API. Every call returns a result object, never throws,
 * so callers handle 401, 403, 404, 409, 429, and server errors explicitly.
 */

export type ApiOk<T> = { ok: true; status: number; data: T };
export type ApiErr = {
  ok: false;
  /** 0 when the request never reached the server. */
  status: number;
  /** Stable machine code from the server (for example "cooldown", "conflict"), or "network". */
  code: string;
  /** Persian message safe to show to the user. */
  message: string;
  retryAfterSec?: number;
  /** Raw parsed body, for endpoints that return extra fields (for example a revision on 409). */
  data?: unknown;
};
export type ApiResult<T> = ApiOk<T> | ApiErr;

export const NETWORK_MESSAGE = "اتصال به سرور برقرار نشد. اتصال اینترنت را بررسی کن و دوباره تلاش کن.";

export function fallbackMessage(status: number): string {
  if (status === 401) return "برای ادامه وارد حساب خود شوید.";
  if (status === 403) return "این کار با نقش شما مجاز نیست.";
  if (status === 404) return "موردی پیدا نشد.";
  if (status === 409) return "تغییرات همزمان ثبت شده است.";
  if (status === 429) return "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید.";
  if (status >= 500) return "خطای سرور. کمی بعد دوباره تلاش کنید.";
  return "درخواست انجام نشد.";
}

export type ApiInit = { method?: string; body?: unknown; signal?: AbortSignal };

export async function apiRequest<T = unknown>(path: string, init: ApiInit = {}): Promise<ApiResult<T>> {
  const hasBody = init.body !== undefined;
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? (hasBody ? "POST" : "GET"),
      headers: hasBody ? { "Content-Type": "application/json" } : undefined,
      body: hasBody ? JSON.stringify(init.body) : undefined,
      credentials: "same-origin",
      cache: "no-store",
      signal: init.signal,
    });
  } catch {
    return { ok: false, status: 0, code: "network", message: NETWORK_MESSAGE };
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (res.ok) return { ok: true, status: res.status, data: data as T };

  const body = (data && typeof data === "object" ? data : {}) as { error?: unknown; message?: unknown };
  const retry = Number(res.headers.get("Retry-After"));
  return {
    ok: false,
    status: res.status,
    code: typeof body.error === "string" ? body.error : `http_${res.status}`,
    message: typeof body.message === "string" ? body.message : fallbackMessage(res.status),
    retryAfterSec: Number.isFinite(retry) && retry > 0 ? retry : undefined,
    data,
  };
}
