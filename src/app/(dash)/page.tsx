"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import NeromaLogo from "@/components/NeromaLogo";
import { askAI, type Msg } from "@/components/studio/Studio";
import { SKILLS } from "@/lib/studio";
import { bundleFiles, createProject, deleteProject, loadProjects, type Project, type Space } from "@/lib/projects";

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

function download(p: Project) {
  const blob = new Blob([bundleFiles(p)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${p.name}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function DashboardPage() {
  const router = useRouter();
  const [hello, setHello] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [prompt, setPrompt] = useState("");
  const [space, setSpace] = useState<Space>("build");
  const [model, setModel] = useState(MODELS[0].id);
  const [skills, setSkills] = useState<string[]>([SKILLS[0]]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    setHello(greeting());
    setProjects(loadProjects());
  }, []);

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

    // Build mode: create the project, then ask the model for a first plan.
    const p = createProject(text, "build");
    setBusy(true);
    try {
      const first: Msg[] = [{ role: "user", content: text }];
      const reply = await askAI({ kind: "studio", model, skills, messages: first });
      try {
        localStorage.setItem(`neroma-first-${p.id}`, JSON.stringify([...first, { role: "assistant", content: reply }]));
      } catch {
        // Storage blocked; the project still opens without the first reply.
      }
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "خطای نامشخص");
    } finally {
      setBusy(false);
      router.push(`/studio/${p.id}`);
    }
  }

  return (
    <div className="page dash">
      <div className="dash-hero">
        <NeromaLogo size={56} />
        <h1 className="dash-hello">{hello || "خوش آمدی"}</h1>
      </div>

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
        {projects.length === 0 ? (
          <p className="muted small">هنوز پروژه‌ای نساخته‌ای. از کادر بالا شروع کن.</p>
        ) : (
          <ul className="recent">
            {projects.map((p) => (
              <li key={p.id} className="recent-row">
                <div className="recent-info">
                  <Link href={`/studio/${p.id}`} className="recent-name">{p.name}</Link>
                  <span className="muted small">{spaceLabel(p.space)} · {new Date(p.updated).toLocaleDateString("fa-IR")}</span>
                </div>
                <div className="inline-row">
                  <Link href={`/studio/${p.id}`} className="btn btn-primary btn-sm">باز کردن</Link>
                  <button type="button" className="icon-btn" aria-label="دانلود سورس‌کد" title="دانلود سورس‌کد" onClick={() => download(p)}>⤓</button>
                  <button type="button" className="icon-btn" aria-label="حذف پروژه" title="حذف پروژه" onClick={() => { if (confirm("این پروژه از این مرورگر حذف شود؟")) { deleteProject(p.id); setProjects(loadProjects()); } }}>✕</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
