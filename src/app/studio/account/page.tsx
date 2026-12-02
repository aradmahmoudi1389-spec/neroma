"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export default function AccountPage() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saved, setSaved] = useState(false);

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Not sent anywhere yet; this only confirms the form on this page.
    setSaved(true);
  }

  return (
    <div className="page">
      <div>
        <h1 className="page-title">حساب کاربری</h1>
        <p className="page-sub">اطلاعات حساب و پلن فعال خودت را این‌جا می‌بینی. برای مشکلات، از بخش پشتیبانی استفاده کن.</p>
      </div>

      <div className="grid2" style={{ alignItems: "start" }}>
        <section className="panel">
          <h2>اطلاعات حساب</h2>
          <form onSubmit={save} style={{ display: "grid", gap: 12 }}>
            <label className="field">
              نام
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            </label>
            <label className="field">
              شماره موبایل
              <input dir="ltr" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))} placeholder="09123456789" />
            </label>
            <div className="inline-row">
              <button type="submit" className="btn btn-primary btn-sm">ذخیره</button>
              {saved && <span className="ok-text small">ذخیره شد (فعلاً فقط روی این صفحه).</span>}
            </div>
          </form>
        </section>

        <section className="panel">
          <h2>پلن فعال</h2>
          <p className="stat" style={{ fontSize: 22 }}>شروع رایگان</p>
          <p className="hint" style={{ marginTop: 6 }}>پلن نمایشی است. تغییر پلن هنوز از طریق درگاه انجام نمی‌شود.</p>
          <div className="inline-row" style={{ marginTop: 16 }}>
            <Link href="/pricing" className="btn btn-ghost btn-sm">مشاهده تعرفه‌ها</Link>
            <Link href="/auth" className="btn btn-ghost btn-sm">خروج از حساب</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
