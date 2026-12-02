"use client";

import { useState } from "react";

const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const APP_RE = /^[a-z0-9-]{3,30}$/;
const ENV_NAMES = ["TARS_API_KEY", "AVALAI_API_KEY", "DATABASE_URL", "REDIS_URL"];

export default function ConnectionsPage() {
  const [repo, setRepo] = useState("");
  const [app, setApp] = useState("neroma");
  const [port, setPort] = useState("3000");
  const [token, setToken] = useState("");
  const [saved, setSaved] = useState(false);

  const repoOk = REPO_RE.test(repo.trim());
  const appOk = APP_RE.test(app);
  const portNum = Number(port);
  const portOk = Number.isInteger(portNum) && portNum >= 1 && portNum <= 65535;

  // Mirrors the project's liara.json. Nothing here is written to the server.
  const liaraJson = JSON.stringify({ app, port: portOk ? portNum : 3000, build: { location: "germany" }, disks: [] }, null, 2);

  return (
    <div className="page">
      <div>
        <h1 className="page-title">گیت‌هاب، سرور و دامنه</h1>
        <p className="page-sub">مخزن کد و برنامه‌ی لیارا را به هم وصل کن. هر پوش روی شاخه‌ی main سایت را به‌روز می‌کند.</p>
      </div>

      <div className="warn-box">
        توکن‌ها در این نسخه ذخیره یا ارسال نمی‌شوند؛ فرم‌ها فعلاً فقط برای ساخت تنظیمات و راهنما هستند. توکن را هرگز در متن گفتگو یا فایل پروژه قرار نده.
      </div>

      <section className="panel">
        <h2>۱. مخزن گیت‌هاب</h2>
        <div className="grid2">
          <label className="field">
            مخزن (owner/repo)
            <input className="num-input" dir="ltr" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="username/neroma" aria-invalid={!!repo && !repoOk} />
          </label>
          <label className="field">
            توکن شخصی گیت‌هاب (نمایشی)
            <input type="password" dir="ltr" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" autoComplete="off" />
          </label>
        </div>
        {repo && !repoOk && <p className="hint bad-text" style={{ marginTop: 8 }}>شکل مخزن باید به صورت owner/repo باشد.</p>}
      </section>

      <section className="panel">
        <h2>۲. برنامه‌ی لیارا</h2>
        <div className="grid2">
          <label className="field">
            نام برنامه
            <input dir="ltr" value={app} onChange={(e) => setApp(e.target.value.toLowerCase())} aria-invalid={!appOk} />
          </label>
          <label className="field">
            پورت
            <input dir="ltr" inputMode="numeric" value={port} onChange={(e) => setPort(e.target.value.replace(/\D/g, "").slice(0, 5))} aria-invalid={!portOk} />
          </label>
        </div>
        <p className="label" style={{ marginTop: 14 }}>liara.json پیشنهادی</p>
        <pre className="code-block">{liaraJson}</pre>
        <p className="label">متغیرهای محیطی لازم (فقط نام‌ها؛ مقدارها را خودت در کنسول لیارا وارد کن)</p>
        <ul className="kv">
          {ENV_NAMES.map((n) => (
            <li key={n}><span dir="ltr">{n}</span><span className="muted">در کنسول لیارا</span></li>
          ))}
        </ul>
        <div className="inline-row" style={{ marginTop: 14 }}>
          <button type="button" className="btn btn-primary btn-sm" disabled={!repoOk || !appOk || !portOk} onClick={() => setSaved(true)}>
            ذخیره‌ی تنظیمات
          </button>
          {saved && <span className="ok-text small">تنظیمات روی این صفحه ذخیره شد. به سرور ارسال نشد.</span>}
        </div>
      </section>

      <section className="panel">
        <h2>۳. اتصال دامنه و اینماد</h2>
        <ol className="steps">
          <li>در کنسول لیارا به بخش Domains برو و دامنه‌ی خودت را اضافه کن.</li>
          <li>رکورد DNS دامنه را طبق راهنمای لیارا تنظیم کن و چند دقیقه صبر کن تا منتشر شود.</li>
          <li>برای اینماد و درگاه پرداخت از بخش «راهنما و اینماد» سایت، چک‌لیست مراحل را دنبال کن.</li>
          <li>بعد از اتصال، سایت را با https باز کن و مطمئن شو گواهی فعال است.</li>
        </ol>
      </section>
    </div>
  );
}
