"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Auth() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if (!/^09\d{9}$/.test(phone)) {
      setError("شماره موبایل را به شکل 09123456789 وارد کن.");
      return;
    }
    setError("");
    // TODO: connect to the real OTP service (server-side).
    setStep("code");
  }

  function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{5,6}$/.test(code)) {
      setError("کد تأیید را درست وارد کن.");
      return;
    }
    setError("");
    // TODO: verify code on the server before redirecting.
    router.push("/studio");
  }

  const input =
    "num w-full rounded-xl border border-white/10 bg-background px-4 py-3 text-center text-lg outline-none focus:border-primary";

  return (
    <section className="mx-auto max-w-md px-4 pt-16">
      <div className="rounded-2xl border border-white/10 bg-card p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold">ورود یا ثبت‌نام</h1>
        <p className="mb-6 mt-2 text-sm text-muted">
          {step === "phone" ? "شماره موبایلت را وارد کن تا کد تأیید بفرستیم." : `کد ارسال‌شده به ${phone} را وارد کن.`}
        </p>

        {step === "phone" ? (
          <form onSubmit={sendCode} className="space-y-4">
            <input
              className={input}
              inputMode="numeric"
              placeholder="09123456789"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
              aria-label="شماره موبایل"
            />
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            <button className="w-full rounded-full bg-primary py-3 text-sm font-medium text-white hover:bg-primary-strong">
              ارسال کد
            </button>
          </form>
        ) : (
          <form onSubmit={verify} className="space-y-4">
            <input
              className={input}
              inputMode="numeric"
              placeholder="------"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              aria-label="کد تأیید"
            />
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            <button className="w-full rounded-full bg-primary py-3 text-sm font-medium text-white hover:bg-primary-strong">
              تأیید و ورود
            </button>
            <button
              type="button"
              onClick={() => { setStep("phone"); setCode(""); setError(""); }}
              className="w-full text-sm text-muted hover:text-foreground"
            >
              تغییر شماره
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
