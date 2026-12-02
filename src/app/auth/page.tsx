"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function Auth() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  function sendCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!/^09\d{9}$/.test(phone)) {
      setError("شماره موبایل را به شکل 09123456789 وارد کن.");
      return;
    }
    setError("");
    // TODO: request a real OTP from the server. Until then no SMS is sent.
    setStep("code");
  }

  function verify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!/^\d{5,6}$/.test(code)) {
      setError("کد تأیید را درست وارد کن.");
      return;
    }
    setError("");
    // TODO: verify the code on the server before redirecting. Currently accepts any code.
    router.push("/dashboard");
  }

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
          <form onSubmit={sendCode} style={{ display: "grid", gap: 16 }}>
            <input
              className="input num"
              inputMode="numeric"
              placeholder="09123456789"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
              aria-label="شماره موبایل"
            />
            {error && <p role="alert" className="field-error">{error}</p>}
            <button type="submit" className="btn btn-primary btn-block">ارسال کد</button>
          </form>
        ) : (
          <form onSubmit={verify} style={{ display: "grid", gap: 16 }}>
            <input
              className="input num"
              inputMode="numeric"
              placeholder="------"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              aria-label="کد تأیید"
            />
            {error && <p role="alert" className="field-error">{error}</p>}
            <button type="submit" className="btn btn-primary btn-block">تأیید و ورود</button>
            <button
              type="button"
              className="btn btn-ghost btn-block"
              onClick={() => { setStep("phone"); setCode(""); setError(""); }}
            >
              تغییر شماره
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
