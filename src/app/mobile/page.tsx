"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import NeromaLogo from "@/components/NeromaLogo";
import { useProjects, type Project } from "@/lib/projects";
import "../studio/studio-shell.css";
import "../dashboard/dashboard.css";
import "./mobile.css";

type Tab = "projects" | "status" | "crm" | "chat";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "projects", label: "پروژه‌ها", icon: "▦" },
  { id: "status", label: "وضعیت سرور و خطاها", icon: "◎" },
  { id: "crm", label: "CRM مشتریان", icon: "☰" },
  { id: "chat", label: "چت سریع با دستیار", icon: "✎" },
];

function spaceLabel(s: Project["space"]) {
  return s === "build" ? "ساخت سایت" : s === "crm" ? "مدیریت و CRM" : "عمومی";
}

type Health = { ok: boolean; checks?: Record<string, boolean> };

export default function MobilePage() {
  const [tab, setTab] = useState<Tab>("projects");
  const projects = useProjects();
  const [health, setHealth] = useState<Health | null>(null);
  const [msg, setMsg] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data: Health) => setHealth(data))
      .catch(() => setHealth({ ok: false }));
  }, []);

  function sendQuickFix(e: React.FormEvent) {
    e.preventDefault();
    if (!msg.trim()) return;
    // No backend queue exists yet; this only confirms the message locally.
    setSent(true);
    setMsg("");
  }

  return (
    <div className="mobile-shell">
      <header className="mobile-top">
        <NeromaLogo size={28} />
        <strong>نروما</strong>
      </header>

      <main className="mobile-body">
        {tab === "projects" && (
          <>
            <h2 className="page-title" style={{ fontSize: 18 }}>پروژه‌های من</h2>
            {projects.length === 0 ? (
              <p className="muted small">هنوز پروژه‌ای نساخته‌ای.</p>
            ) : (
              projects.map((p) => (
                <Link key={p.id} href={`/studio/${p.id}`} className="recent-row" style={{ textDecoration: "none" }}>
                  <div className="recent-info">
                    <span className="recent-name">{p.name}</span>
                    <span className="muted small">{spaceLabel(p.space)}</span>
                  </div>
                  <span className="btn btn-ghost btn-sm">باز کردن</span>
                </Link>
              ))
            )}
          </>
        )}

        {tab === "status" && (
          <>
            <h2 className="page-title" style={{ fontSize: 18 }}>وضعیت سرور و خطاها</h2>
            <div className="status-row">
              <span>وضعیت کلی</span>
              <span className={health?.ok ? "ok-text" : "bad-text"}>{health ? (health.ok ? "سالم" : "نیاز به بررسی") : "در حال بررسی..."}</span>
            </div>
            {health?.checks &&
              Object.entries(health.checks).map(([k, v]) => (
                <div key={k} className="status-row">
                  <span dir="ltr">{k}</span>
                  <span className={v ? "ok-text" : "bad-text"}>{v ? "تنظیم شده" : "تنظیم نشده"}</span>
                </div>
              ))}
          </>
        )}

        {tab === "crm" && (
          <>
            <h2 className="page-title" style={{ fontSize: 18 }}>CRM مشتریان</h2>
            <p className="muted small">برای مدیریت کامل کاربران و سفارش‌ها، نسخه‌ی دسکتاپ صفحه‌ی «پروژه‌ها و CRM» را باز کن.</p>
            <Link href="/studio/crm" className="btn btn-primary btn-sm" style={{ width: "fit-content" }}>باز کردن CRM</Link>
          </>
        )}

        {tab === "chat" && (
          <form className="quick-fix" onSubmit={sendQuickFix}>
            <h2 className="page-title" style={{ fontSize: 18 }}>چت سریع با دستیار</h2>
            <textarea rows={4} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="مشکلی هست؟ کوتاه بنویس..." maxLength={500} />
            <button type="submit" className="btn btn-primary btn-sm" disabled={!msg.trim()}>ارسال</button>
            {sent && <p className="ok-text small">پیام ثبت شد. برای گفتگوی کامل، چت روزمره را در نسخه‌ی دسکتاپ باز کن.</p>}
          </form>
        )}
      </main>

      <nav className="mobile-tabs" role="tablist" aria-label="ناوبری">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`mobile-tab ${tab === t.id ? "on" : ""}`} onClick={() => setTab(t.id)}>
            <span aria-hidden="true">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
