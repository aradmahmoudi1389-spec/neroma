"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import NeromaLogo from "@/components/NeromaLogo";
import { askAI, type Msg } from "@/components/studio/Studio";
import { apiRequest } from "@/lib/api-client";
import { cleanExport } from "@/lib/inspect-tagger";
import { useIsClient, useLocal, setLocal } from "@/lib/client-state";
import { parseProjects } from "@/lib/projects";
import { INITIAL_FILES, SKILLS } from "@/lib/studio";
import { useSession } from "@/lib/session-client";
import {
  createServerProject,
  deleteServerProject,
  importLocalProjects,
  useServerProjects,
  type ProjectItem,
  type Space,
} from "@/lib/server-projects";

const MODELS = [
  { id: "claude-haiku-5-5", label: "Claude", ready: true },
  { id: "gpt", label: "GPT", ready: false },
  { id: "gemini", label: "Gemini", ready: false },
  { id: "deepseek", label: "DeepSeek", ready: false },
];

const SPACES: { id: Space; label: string }[] = [
  { id: "general", label: "عمومی" },
  { id: "build", label: "ساخت سایت" },
  { id: "crm", label: "مدیریت و CRM" },
];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "شب بخیر";
  if (h < 12) return "صبح بخیر";
  if (h < 18) return "عصر بخیر";
  return "شب بخیر";
}

function spaceLabel(s: Space) {
  return s === "build" ? "ساخت سایت و کدنویسی" : s === "crm" ? "مدیریت و CRM" : "عمومی (چت)";
}

/** Downloads the project's files as JSON. Files are read from the server at the moment of the click. */
async function download(p: ProjectItem, setErr: (m: string) => void) {
  const r = await apiRequest<{ files: Record<string, string> }>(`/api/projects/${encodeURIComponent(p.id)}`);
  if (!r.ok) {
    setErr(r.message);
    return;
  }
  const clean: Record<string, string> = {};
  for (const [name, code] of Object.entries(r.data.files)) clean[name] = cleanExport(code);
  const blob = new Blob([JSON.stringify({ name: p.name, files: clean }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${p.name}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function DashboardPage() {
  const router = useRouter();
  const isClient = useIsClient();
  const session = useSession();
  const userId = session.state.status === "authenticated" ? session.state.user.id : null;
  const list = useServerProjects();
  const projects = list.projects;
  const hello = isClient ? greeting() : "";

  // Projects saved in this browser before accounts existed. Offered once per account; never copied automatically.
  const importKey = userId ? `neroma-imported-v1:${userId}` : "neroma-imported-none";
  const importFlag = useLocal(importKey);
  const localCount = parseProjects(useLocal("neroma-projects")).length;
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState("");

  const [prompt, setPrompt] = useState("");
  const [space, setSpace] = useState<Space>("build");
  const [model, setModel] = useState(MODELS[0].id);
  const [skills, setSkills] = useState<string[]>([SKILLS[0]]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  function toggleSkill(s: string) {
    setSkills((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  }

  function changeModel(id: string) {
    const m = MODELS.find((x) => x.id === id);
    if (m?.ready) setModel(m.id);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = prompt.trim();
    if (!text || busy) return;
    setErr("");

    if (space === "general") {
      router.push("/studio/chat");
      return;
    }
    if (space === "crm") {
      router.push("/studio/crm");
      return;
    }

    // Build mode: create the project on the server first, then ask the model for a first reply.
    setBusy(true);
    const created = await createServerProject({ name: text.slice(0, 40), space: "build", files: INITIAL_FILES });
    if (!created.ok) {
      setBusy(false);
      setErr(created.message);
      return;
    }
    const id = created.data.id;
    try {
      const first: Msg[] = [{ role: "user", content: text }];
      const reply = await askAI({ kind: "studio", model, skills, messages: first });
      try {
        localStorage.setItem(`neroma-first-${id}`, JSON.stringify([...first, { role: "assistant", content: reply }]));
      } catch {
        // Storage blocked; the project still opens without the first reply.
      }
      router.push(`/studio/${id}`);
    } catch (ex) {
      // The project exists; only the first reply failed. Stay here and say so.
      setErr(`پروژه ساخته شد، اما پاسخ اولیه‌ی دستیار دریافت نشد: ${ex instanceof Error ? ex.message : "خطای نامشخص"}. پروژه را از فهرست زیر باز کن.`);
      list.reload();
    } finally {
      setBusy(false);
    }
  }

  async function removeProject(p: ProjectItem) {
    if (!confirm(`پروژه‌ی «${p.name}» از حساب تو حذف شود؟`)) return;
    const r = await deleteServerProject(p.id);
    if (r.ok) list.reload();
    else setErr(r.message);
  }

  async function runImport() {
    setImporting(true);
    setImportMsg("");
    const result = await importLocalProjects();
    setImporting(false);
    if (result.failed.length === 0 && userId) setLocal(importKey, "1");
    setImportMsg(
      result.failed.length === 0
        ? `${result.imported} پروژه به حساب تو منتقل شد. نسخه‌ی مرورگر دست‌نخورده مانده است.`
        : `${result.imported} پروژه منتقل شد. منتقل نشدند: ${result.failed.map((f) => `«${f.name}»`).join("، ")}. ${result.failed[0].reason}`,
    );
    list.reload();
  }

  const showImport = localCount > 0 && importFlag !== "1" && userId !== null;

  return (
    <div className="page dash">
      <div className="dash-hero">
        <NeromaLogo size={56} />
        <h1 className="dash-hello">{hello || "خوش آمدی"}</h1>
      </div>

      {showImport && (
        <div className="panel plan-card" role="region" aria-label="انتقال پروژه‌های مرورگر">
          <div>
            <p className="small">{localCount} پروژه در این مرورگر پیدا شد که هنوز به حساب تو منتقل نشده است.</p>
            <p className="muted small">پروژه‌ها کپی می‌شوند؛ نسخه‌ی مرورگر حذف نمی‌شود.</p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void runImport()} disabled={importing}>
            {importing ? "در حال انتقال…" : "انتقال به حساب من"}
          </button>
        </div>
      )}
      {importMsg && <p role="status" className="muted small">{importMsg}</p>}

      <form onSubmit={submit} className="dash-prompt">
        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={space === "build" ? "ایده‌ی سایتت را بنویس، مثلاً: سایت یک کافه با منو و رزرو میز" : "هر سوالی داری بپرس..."}
          maxLength={2000}
          aria-label="ایده یا سوال"
        />
        <div className="dash-prompt-bar">
          <div className="inline-row">
            <select className="model-select" value={model} onChange={(e) => changeModel(e.target.value)} aria-label="مدل هوش مصنوعی">
              {MODELS.map((m) => (
                <option key={m.id} value={m.id} disabled={!m.ready}>{m.label}{m.ready ? "" : " (به‌زودی)"}</option>
              ))}
            </select>
            <label className="clip" title="پیوست فایل" aria-label="پیوست فایل">
              <span aria-hidden="true">＋</span>
              <input type="file" hidden accept=".txt,.md,.json,.html,.css,.js,.ts,.tsx" onChange={() => alert("پیوست فایل در نسخه‌ی بعد فعال می‌شود.")} />
            </label>
            <details className="skill-menu">
              <summary title="مهارت‌ها" aria-label="مهارت‌ها">✦</summary>
              <div className="skill-pop">
                {SKILLS.map((s) => (
                  <button key={s} type="button" className={`chip ${skills.includes(s) ? "on" : ""}`} onClick={() => toggleSkill(s)} aria-pressed={skills.includes(s)}>{s}</button>
                ))}
              </div>
            </details>
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !prompt.trim()}>
            {busy ? "در حال ساخت..." : "ارسال"}
          </button>
        </div>
      </form>

      <div className="space-chips" role="tablist" aria-label="فضای کاری">
        {SPACES.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={space === s.id} className={`chip ${space === s.id ? "on" : ""}`} onClick={() => setSpace(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      {err && <p className="field-error" role="alert">{err}</p>}

      <div className="panel plan-card">
        <div>
          <p className="muted small">پلن فعلی</p>
          <p className="plan-name">شروع رایگان</p>
        </div>
        <Link href="/pricing" className="btn btn-ghost btn-sm">ارتقا به پلن حرفه‌ای</Link>
      </div>

      <section>
        <h2 className="section-title">پروژه‌های اخیر</h2>
        {list.status === "loading" && <p className="muted small" role="status">در حال بارگذاری پروژه‌ها…</p>}
        {list.status === "error" && (
          <p className="field-error small" role="alert">
            {list.message} <button type="button" className="btn btn-ghost btn-sm" onClick={list.reload}>تلاش دوباره</button>
          </p>
        )}
        {list.status === "ready" && projects.length === 0 && (
          <p className="muted small">هنوز پروژه‌ای نساخته‌ای. از کادر بالا شروع کن.</p>
        )}
        {projects.length > 0 && (
          <ul className="recent">
            {projects.map((p) => (
              <li key={p.id} className="recent-row">
                <div className="recent-info">
                  <Link href={`/studio/${p.id}`} className="recent-name">{p.name}</Link>
                  <span className="muted small">{spaceLabel(p.space)} · {new Date(p.updatedAt).toLocaleDateString("fa-IR")}</span>
                </div>
                <div className="inline-row">
                  <Link href={`/studio/${p.id}`} className="btn btn-primary btn-sm">باز کردن</Link>
                  <button type="button" className="icon-btn" aria-label="دانلود سورس‌کد" title="دانلود سورس‌کد" onClick={() => void download(p, setErr)}>⤓</button>
                  {p.role === "owner" && (
                    <button type="button" className="icon-btn" aria-label="حذف پروژه" title="حذف پروژه" onClick={() => void removeProject(p)}>✕</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
