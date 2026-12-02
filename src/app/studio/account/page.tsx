"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

type Ticket = { id: string; subject: string; status: string };

export default function AccountPage() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);

  function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Not sent anywhere yet; this only confirms the form.
    setProfileSaved(true);
  }

  function sendTicket(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const s = subject.trim();
    if (!s || !body.trim()) return;
    setTickets((t) => [{ id: `T-${t.length + 1}`, subject: s, status: "در انتظار پاسخ" }, ...t]);
    setSubject("");
    setBody("");
  }

  return (
    <div className="page">
      <div>
        <h1 className="page-title">حساب کاربری و پشتیبانی</h1>
        <p className="page-sub">اطلاعات حسابت، پلن فعال و تیکت‌های پشتیبانی.</p>
      </div>

      <div className="grid2" style={{ alignItems: "start" }}>
        <section className="panel">
          <h2>اطلاعات حساب</h2>
          <form onSubmit={saveProfile} style={{ display: "grid", gap: 12 }}>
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
              {profileSaved && <span className="ok-text small">ذخیره شد (فعلاً فقط روی این صفحه).</span>}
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

      <section className="panel">
        <h2>ارسال تیکت پشتیبانی</h2>
        <form onSubmit={sendTicket} style={{ display: "grid", gap: 12 }}>
          <label className="field">
            موضوع
            <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={100} />
          </label>
          <label className="field">
            پیام
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} />
          </label>
          <div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={!subject.trim() || !body.trim()}>ارسال تیکت</button>
          </div>
        </form>

        <h2 style={{ marginTop: 22 }}>تیکت‌های من</h2>
        {tickets.length === 0 ? (
          <p className="muted small">تیکتی ثبت نشده است.</p>
        ) : (
          <ul className="kv">
            {tickets.map((t) => (
              <li key={t.id}><span>{t.id} · {t.subject}</span><span>{t.status}</span></li>
            ))}
          </ul>
        )}
        <p className="hint" style={{ marginTop: 10 }}>تیکت‌ها فعلاً فقط روی این صفحه نمایش داده می‌شوند و به تیم پشتیبانی ارسال نشده‌اند.</p>
      </section>
    </div>
  );
}
