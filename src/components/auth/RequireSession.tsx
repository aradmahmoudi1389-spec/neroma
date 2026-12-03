"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/lib/session-client";

/**
 * Shows its children only to a signed-in user. Signed-out visitors go to /auth with the current path
 * as `next`. A failed session check is shown with a retry button, never treated as signed out.
 * The API routes enforce the same rule on every request; this only controls what the page shows.
 */
export default function RequireSession({ children }: { children: ReactNode }) {
  const { state, retry } = useSession();
  const router = useRouter();
  const pathname = usePathname() ?? "/dashboard";

  useEffect(() => {
    if (state.status === "anonymous") {
      router.replace(`/auth?next=${encodeURIComponent(pathname)}`);
    }
  }, [state.status, router, pathname]);

  if (state.status === "authenticated") return <>{children}</>;

  if (state.status === "error") {
    return (
      <div className="page section" style={{ padding: 32 }}>
        <p role="alert" className="field-error">{state.message}</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={retry} style={{ marginTop: 12 }}>
          تلاش دوباره
        </button>
      </div>
    );
  }

  return (
    <div className="page section" style={{ padding: 32 }} role="status" aria-live="polite">
      <p className="muted">{state.status === "anonymous" ? "در حال انتقال به صفحه‌ی ورود…" : "در حال بررسی ورود…"}</p>
    </div>
  );
}
