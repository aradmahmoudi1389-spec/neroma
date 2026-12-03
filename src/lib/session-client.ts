"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api-client";

export type SessionUser = { id: string; phone: string; name: string | null };

export type SessionState =
  | { status: "loading" }
  | { status: "authenticated"; user: SessionUser }
  | { status: "anonymous" }
  | { status: "error"; message: string };

/** One check of the session cookie. 401 means signed out; other failures are reported as errors, not sign-out. */
export async function fetchSession(signal?: AbortSignal): Promise<SessionState> {
  const r = await apiRequest<{ user: SessionUser }>("/api/auth/me", { signal });
  if (r.ok) return { status: "authenticated", user: r.data.user };
  if (r.status === 401) return { status: "anonymous" };
  return { status: "error", message: r.message };
}

/** Session state for a page. `retry` runs the check again after a failure. */
export function useSession(): { state: SessionState; retry: () => void } {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchSession(controller.signal).then((next) => {
      if (!controller.signal.aborted) setState(next);
    });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  return { state, retry };
}

/**
 * Ends the server session (revoked in the database and the cookie cleared). Local project data in this
 * browser is not deleted. Returns false when the server could not be reached, so the caller can say so.
 */
export async function signOut(): Promise<boolean> {
  const r = await apiRequest("/api/auth/logout", { method: "POST" });
  return r.ok;
}

/** Only same-site relative paths are accepted as a post-login destination. */
export function safeNextPath(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (raw === "/auth" || raw.startsWith("/auth?") || raw.startsWith("/auth/")) return fallback;
  return raw;
}
