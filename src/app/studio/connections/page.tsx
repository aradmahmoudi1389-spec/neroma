"use client";

import { useEffect, useState } from "react";
import { bundleFiles, loadProjects, type Project } from "@/lib/projects";
import { cleanExport } from "@/lib/inspect-tagger";

const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const APP_RE = /^[a-z0-9-]{3,30}$/;
const ENV_NAMES = ["TARS_API_KEY", "AVALAI_API_KEY", "DATABASE_URL", "REDIS_URL", "ENCRYPTION_KEY", "JWT_SECRET"];

export default function ConnectionsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [repo, setRepo] = useState("");
  const [branch, setBranch] = useState("main");
  const [app, setApp] = useState("neroma");
  const [port, setPort] = useState("3000");
  const [token, setToken] = useState("");
  const [saved, setSaved] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const list = loadProjects();
    setProjects(list);
    if (list[0]) setProjectId(list[0].id);
  }, []);

  const repoOk = REPO_RE.test(repo.trim());
  const appOk = APP_RE.test(app);
  const portNum = Number(port);
  const portOk = Number.isInteger(portNum) && portNum >= 1 && portNum <= 65535;
  const project = projects.find((p) => p.id === projectId);

  // Mirrors the project's liara.json. Nothing here is written to the server.
  const liaraJson = JSON.stringify({ app, port: portOk ? portNum : 3000, build: { location: "germany" }, disks: [] }, null, 2);

  function download() {
    if (!project) return;
    const blob = new Blob([bundleFiles(project)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.name}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function pushToGithub() {
    if (!project || !repoOk) return;
    setPushing(true);
    setStatus(null);
    const files = Object.fromEntries(Object.entries(project.files).map(([k, v]) => [k, cleanExport(v)]));
    try {
      const res = await fetch("/api/connections/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, repo: repo.trim(), branch: branch.trim() || "main", message: `Update ${project.name}`, files }),
      });
      const data = (await res.json()) as { ok?: boolean; pushed?: string[]; error?: string };
      if (res.ok && data.ok) {
        setStatus({ ok: true, text: `${data.pushed?.length ?? 0} فایل روی ${repo} در شاخه‌ی ${branch} پوش شد.` });
        setToken("");
      } else {
        setStatus({ ok: false, text: data.error ?? "پوش ناموفق بود." });
      }
    } catch {
      setStatus({ ok: false, text: "اتصال به سرور برقرار نشد." });
    } finally {
      setPushing(false);
    }
  }

  return (
    <div className="page">
      <div>
        <h1 className="page-title">گیت‌هاب، سرور و دامنه</h1>
        <p className="page-sub">مخزن کد و برنامه‌ی لیارا را به هم وصل کن. هر پوش روی شاخه‌ی main سایت را به‌روز می‌کند.</p>
      </div>

      <div className="warn-box">
        توکن گیت‌هاب فقط برای همان یک درخواست پوش به سرور فرستاده می‌شود و ذخیره نمی‌شود. توکن را هرگز در متن گفتگو یا فایل پروژه قرار نده، و بعد از استفاده در تنظیمات گیت‌هاب باطلش کن.
      </div>

      <section className="panel">
        <h2>۱. پوش تمیز پروژه به گیت‌هاب</h2>
        {projects.length === 0 ? (
          <p className="muted small">هنوز پروژه‌ای نساخته‌ای. ابتدا از داشبورد یک پروژه بساز.</p>
        ) : (
          <div className="grid2">
            <label className="field">
              پروژه
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              مخزن (owner/repo)
              <input className="num-input" dir="ltr" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="username/neroma" aria-invalid={!!repo && !repoOk} />
            </label>
            <label className="field">
              شاخه
              <input dir="ltr" value={branch} onChange={(e) => setBranch(e.target.value)} />
            </label>
            <label className="field">
              توکن شخصی گیت‌هاب
              <input type="password" dir="ltr" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" autoComplete="off" />
            </label>
          </div>
        )}
        {repo && !repoOk && <p className="hint bad-text" style={{ marginTop: 8 }}>شکل مخزن باید به صورت owner/repo باشد.</p>}
        <p className="hint" style={{ marginTop: 8 }}>
          فایل‌ها بدون تگ‌های پیش‌نمایش و اسکریپت ویرایش کلیکی پوش می‌شوند. هر فایل یک کامیت جداگانه می‌سازد.
        </p>
        <div className="inline-row" style={{ marginTop: 12 }}>
          <button type="button" className="btn btn-primary btn-sm" disabled={!project || !repoOk || !token || pushing} onClick={pushToGithub}>
            {pushing ? "در حال پوش..." : "پوش به گیت‌هاب"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={!project} onClick={download}>
            دانلود فایل‌های تمیز
          </button>
          {status && <span className={status.ok ? "ok-text small" : "bad-text small"}>{status.text}</span>}
        </div>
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
          <button type="button" className="btn btn-primary btn-sm" disabled={!appOk || !portOk} onClick={() => setSaved(true)}>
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
