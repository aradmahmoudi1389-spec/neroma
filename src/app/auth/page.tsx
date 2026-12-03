"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api-client";
import { fetchSession, safeNextPath } from "@/lib/session-client";

/** Mirrors the server's resend cooldown (60 s) so the button is not offered before the server would accept it. */
const RESEND_COOLDOWN_SEC = 60;
const DEFAULT_EXPIRY_SEC = 120;

type SendResponse = { ok: true; expiresInSeconds: number };
type VerifyResponse = { ok: true; user: { id: string; phone: string; name: string | null } };

function formatSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function Auth() {
  const router = useRouter();
  // Read once from the URL on the client; only used inside handlers, never rendered.
  const [next] = useState<string>(() =>
    typeof window === "undefined" ? "/dashboard" : safeNextPath(new URLSearchParams(window.location.search).get("next")),
  );
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"" | "send" | "verify">("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [expiresIn, setExpiresIn] = useState(0);
  const [checking, setChecking] = useState(true);

  // A visitor who is already signed in goes straight to the destination.
  useEffect(() => {
    const controller = new AbortController();
    fetchSession(controller.signal).then((s) => {
      if (controller.signal.aborted) return;
      if (s.status === "authenticated") router.replace(next);
      else setChecking(false);
    });
    return () => controller.abort();
  }, [router, next]);

  // One ticking timer for both the resend cooldown and the code expiry.
  const ticking = cooldown > 0 || expiresIn > 0;
  useEffect(() => {
    if (!ticking) return;
    const t = setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
      setExpiresIn((e) => Math.max(0, e - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [ticking]);

  async function requestCode(): Promise<boolean> {
    setBusy("send");
    setError("");
    const r = await apiRequest<SendResponse>("/api/auth/send-otp", { body: { phone } });
    setBusy("");
    if (r.ok) {
      setCooldown(RESEND_COOLDOWN_SEC);
      setExpiresIn(r.data.expiresInSeconds ?? DEFAULT_EXPIRY_SEC);
      setInfo("کد تأیید ارسال شد. تا چند دقیقه اعتبار دارد.");
      return true;
    }
    // The server's cooldown and hourly limits come back as 429; keep the timer in step with them.
    if (r.status === 429 && r.retryAfterSec) setCooldown(r.retryAfterSec);
    setError(r.message);
    return false;
  }

  async function sendCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!/^09\d{9}$/.test(phone)) {
      setError("شماره موبایل را به شکل 09123456789 وارد کن.");
      return;
    }
    if (await requestCode()) {
      setCode("");
      setStep("code");
    }
  }

  async function resend() {
    if (cooldown > 0 || busy) return;
    setCode("");
    await requestCode();
  }

  async function verify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError("کد تأیید ۶ رقمی را درست وارد کن.");
      return;
    }
    setBusy("verify");
    setError("");
    setInfo("");
    const r = await apiRequest<VerifyResponse>("/api/auth/verify-otp", { body: { phone, code } });
    setBusy("");
    if (r.ok) {
      router.replace(next);
      return;
    }
    if (r.status === 429 && r.retryAfterSec) setCooldown(r.retryAfterSec);
    // An expired or used code cannot be retried; the user must request a new one.
    if (r.code === "code_expired" || r.code === "code_used" || r.code === "too_many_attempts") {
      setExpiresIn(0);
      setCode("");
    }
    setError(r.message);
  }

  function changeNumber() {
    setStep("phone");
    setCode("");
    setError("");
    setInfo("");
    setCooldown(0);
    setExpiresIn(0);
  }

  if (checking) {
    return (
      <section className="container page-head section" style={{ paddingTop: 48, maxWidth: 480 }}>
        <p className="muted" role="status">در حال بررسی ورود…</p>
      </section>
    );
  }

  const sendLabel = busy === "send" ? "در حال ارسال…" : "ارسال کد";
  const verifyLabel = busy === "verify" ? "در حال بررسی…" : "تأیید و ورود";

  return (
    <section className="container page-head section" style={{ paddingTop: 48, maxWidth: 480 }}>
      <div className="card" style={{ padding: 32 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800 }}>ورود یا ثبت‌نام</h1>
        <p className="muted" style={{ marginTop: 10, marginBottom: 24, fontSize: 14 }}>
          {step === "phone"
            ? "شماره موبایلت را وارد کن تا کد تأیید بفرستیم."
            : `کد ارسال‌شده به ${phone} را وارد کن.`}
        </p>

        {step === "phone" ? (
          <form onSubmit={sendCode} style={{ display: "grid", gap: 16 }} noValidate>
            <input
              className="input num"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="09123456789"
              value={phone}
              disabled={busy !== ""}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
              aria-label="شماره موبایل"
            />
            {error && <p role="alert" className="field-error">{error}</p>}
            {info && <p role="status" className="muted small">{info}</p>}
            <button type="submit" className="btn btn-primary btn-block" disabled={busy !== "" || cooldown > 0}>
              {sendLabel}
            </button>
            {cooldown > 0 && <p className="muted small num" aria-live="polite">ارسال دوباره تا {formatSeconds(cooldown)}</p>}
          </form>
        ) : (
          <form onSubmit={verify} style={{ display: "grid", gap: 16 }} noValidate>
            <input
              className="input num"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="------"
              value={code}
              disabled={busy !== ""}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              aria-label="کد تأیید"
            />
            {error && <p role="alert" className="field-error">{error}</p>}
            {info && <p role="status" className="muted small">{info}</p>}
            {expiresIn > 0 ? (
              <p className="muted small num" aria-live="polite">اعتبار کد تا {formatSeconds(expiresIn)}</p>
            ) : (
              <p className="muted small">کد منقضی شده است. کد جدید بگیر.</p>
            )}
            <button type="submit" className="btn btn-primary btn-block" disabled={busy !== "" || code.length !== 6}>
              {verifyLabel}
            </button>
            <button type="button" className="btn btn-ghost btn-block" disabled={busy !== "" || cooldown > 0} onClick={resend}>
              {cooldown > 0 ? `ارسال مجدد تا ${formatSeconds(cooldown)}` : "ارسال مجدد کد"}
            </button>
            <button type="button" className="btn btn-ghost btn-block" disabled={busy !== ""} onClick={changeNumber}>
              تغییر شماره
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
