"use client";

import { useState } from "react";

type Project = { id: string; name: string; domain: string; status: string };

// Sample data only. These projects and records are not read from a database yet.
const PROJECTS: Project[] = [
  { id: "p1", name: "کافه نمونه", domain: "cafe-demo", status: "منتشر شده" },
  { id: "p2", name: "فروشگاه نمونه", domain: "shop-demo", status: "پیش‌نویس" },
];

const USERS = [
  { name: "کاربر نمونه ۱", phone: "0912•••4567", joined: "۱۴۰۵/۰۹/۱۰" },
  { name: "کاربر نمونه ۲", phone: "0935•••1290", joined: "۱۴۰۵/۰۹/۱۸" },
];

const ORDERS = [
  { id: "۱۰۰۱", item: "پلن پلاس", amount: "۴۹۰٬۰۰۰", status: "پرداخت شده" },
  { id: "۱۰۰۲", item: "بسته شارژ", amount: "۲۰۰٬۰۰۰", status: "در انتظار" },
];

const TICKETS = [{ id: "T-12", subject: "سوال درباره‌ی دامنه", status: "باز" }];

export default function CrmPage() {
  const [selected, setSelected] = useState(PROJECTS[0].id);
  const [view, setView] = useState<"users" | "orders" | "tickets">("users");
  const [apiKey, setApiKey] = useState<string | null>(null);

  const project = PROJECTS.find((p) => p.id === selected) ?? PROJECTS[0];

  function makeKey() {
    // Demo only: the key is not registered anywhere and does not grant access.
    const rand = Math.random().toString(36).slice(2, 14);
    setApiKey(`nrm_demo_${rand}`);
  }

  return (
    <div className="page">
      <div>
        <h1 className="page-title">پروژه‌ها و مدیریت مشتریان</h1>
        <p className="page-sub">برای هر پروژه، کاربران و سفارش‌های سایت همان پروژه را می‌بینی.</p>
      </div>

      <div className="grid2" style={{ alignItems: "start" }}>
        <section className="panel">
          <h2>پروژه‌ها</h2>
          <div className="proj-list">
            {PROJECTS.map((p) => (
              <button key={p.id} type="button" className={`proj ${p.id === selected ? "on" : ""}`} onClick={() => setSelected(p.id)}>
                <strong>{p.name}</strong>
                <div className="muted" style={{ fontSize: 12 }}>
                  <span dir="ltr">{p.domain}</span> · {p.status}
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="panel">
          <h2>کلید API برای «{project.name}»</h2>
          <p className="hint" style={{ marginBottom: 10 }}>
            این بخش نمایشی است. کلید صادر شده به سرویس وصل نیست و هنوز دسترسی نمی‌دهد.
          </p>
          {apiKey ? (
            <pre className="code-block">{apiKey}</pre>
          ) : (
            <p className="muted small">هنوز کلیدی ساخته نشده است.</p>
          )}
          <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 10 }} onClick={makeKey}>
            ساخت کلید نمایشی
          </button>
        </section>
      </div>

      <section className="panel">
        <div className="seg-tabs" role="tablist" aria-label="بخش CRM">
          {(["users", "orders", "tickets"] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} className={`tab ${view === v ? "on" : ""}`} onClick={() => setView(v)}>
              {v === "users" ? "کاربران" : v === "orders" ? "سفارش‌ها" : "تیکت‌ها"}
            </button>
          ))}
        </div>
        <p className="hint" style={{ margin: "10px 0" }}>داده‌ی نمایشی است.</p>
        <div className="table-wrap">
          {view === "users" && (
            <table className="table">
              <thead><tr><th>نام</th><th>موبایل</th><th>تاریخ ثبت‌نام</th></tr></thead>
              <tbody>
                {USERS.map((u) => (<tr key={u.phone}><td>{u.name}</td><td dir="ltr">{u.phone}</td><td>{u.joined}</td></tr>))}
              </tbody>
            </table>
          )}
          {view === "orders" && (
            <table className="table">
              <thead><tr><th>شماره</th><th>محصول</th><th>مبلغ (تومان)</th><th>وضعیت</th></tr></thead>
              <tbody>
                {ORDERS.map((o) => (<tr key={o.id}><td>{o.id}</td><td>{o.item}</td><td className="num">{o.amount}</td><td>{o.status}</td></tr>))}
              </tbody>
            </table>
          )}
          {view === "tickets" && (
            <table className="table">
              <thead><tr><th>شماره</th><th>موضوع</th><th>وضعیت</th></tr></thead>
              <tbody>
                {TICKETS.map((t) => (<tr key={t.id}><td dir="ltr">{t.id}</td><td>{t.subject}</td><td>{t.status}</td></tr>))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
