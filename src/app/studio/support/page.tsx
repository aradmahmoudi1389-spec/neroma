"use client";

import { useState, type FormEvent } from "react";

type Ticket = { id: string; subject: string; status: string };

const TOPICS = ["مشکل فنی", "پرداخت و کیف پول", "اینماد و درگاه", "سوال عمومی"];

export default function SupportPage() {
  const [topic, setTopic] = useState(TOPICS[0]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);

  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const s = subject.trim();
    if (!s || !body.trim()) return;
    // Tickets are kept on this page only; they are not sent to a support team yet.
    setTickets((t) => [{ id: `T-${t.length + 1}`, subject: `${topic}: ${s}`, status: "در انتظار پاسخ" }, ...t]);
    setSubject("");
    setBody("");
  }

  return (
    <div className="page">
      <div>
        <h1 className="page-title">پشتیبانی</h1>
        <p className="page-sub">مشکل یا سوالت را بنویس. پیگیری تیکت‌ها را همین‌جا می‌بینی.</p>
      </div>

      <div className="grid2" style={{ alignItems: "start" }}>
        <section className="panel">
          <h2>ثبت تیکت جدید</h2>
          <form onSubmit={send} style={{ display: "grid", gap: 12 }}>
            <label className="field">
              موضوع کلی
              <select value={topic} onChange={(e) => setTopic(e.target.value)}>
                {TOPICS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="field">
              عنوان
              <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={100} />
            </label>
            <label className="field">
              شرح مشکل
              <textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} />
            </label>
            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={!subject.trim() || !body.trim()}>ارسال تیکت</button>
            </div>
          </form>
        </section>

        <section className="panel">
          <h2>تیکت‌های من</h2>
          {tickets.length === 0 ? (
            <p className="muted small">هنوز تیکتی ثبت نکرده‌ای.</p>
          ) : (
            <ul className="kv">
              {tickets.map((t) => (
                <li key={t.id}><span>{t.id} · {t.subject}</span><span>{t.status}</span></li>
              ))}
            </ul>
          )}
          <p className="hint" style={{ marginTop: 12 }}>
            تیکت‌ها فعلاً فقط در همین صفحه نمایش داده می‌شوند و به تیم پشتیبانی ارسال نشده‌اند.
          </p>
        </section>
      </div>
    </div>
  );
}
