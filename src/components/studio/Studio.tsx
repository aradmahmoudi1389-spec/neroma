"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import NeromaLogo from "@/components/NeromaLogo";
import { IconCheck, IconDashboard, IconDot, IconShield, IconSpark, IconX } from "@/components/Icons";
import { SKILLS, buildPreview, type Files, type Selected } from "@/lib/studio";
import { auditFiles } from "@/lib/security-audit";
import { getLocal, setLocal, useHtmlIsDark, useLocal } from "@/lib/client-state";
import { useDocumentSync } from "@/lib/use-document-sync";
import { listVersions, renameServerProject, restoreServerVersion, type VersionItem } from "@/lib/server-projects";
import type { DocState, SyncStatus } from "@/lib/document-sync";
import { IcClip, IcFolder, IcGithub, IcInspect, IcMenu, IcMoon, IcSun, IcTerminal, IconBtn } from "./ui";
import { MSG_KEY } from "./StudioNav";

export type Msg = { role: "user" | "assistant"; content: string };
type Tab = "preview" | "files" | "security" | "manage";

const MODELS = [
  { id: "claude-haiku-5-5", label: "Claude", ready: true },
  { id: "gpt", label: "GPT", ready: false },
  { id: "gemini", label: "Gemini", ready: false },
  { id: "deepseek", label: "DeepSeek", ready: false },
];

const SUGGESTIONS = ["کد این بخش را نشان بده", "رنگ‌ها را تیره‌تر کن", "یک بخش تماس اضافه کن"];

const TABS: { id: Tab; label: string }[] = [
  { id: "preview", label: "پیش‌نمایش" },
  { id: "files", label: "فایل‌ها" },
  { id: "security", label: "امنیت" },
  { id: "manage", label: "مدیریت" },
];

const LIARA_JSON = `{
  "app": "neroma",
  "port": 3000,
  "build": { "location": "germany" },
  "disks": []
}`;

const CRM_DEMO = [
  { name: "نمونه ۱", status: "فعال", orders: 3 },
  { name: "نمونه ۲", status: "در انتظار", orders: 1 },
  { name: "نمونه ۳", status: "فعال", orders: 7 },
];

function Bell() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
      <path d="M10 21a2 2 0 0 0 4 0" />
    </svg>
  );
}

export async function askAI(payload: {
  kind: "studio" | "chat";
  model: string;
  skills: string[];
  context?: string;
  messages: Msg[];
}): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { reply?: string; error?: string; message?: string };
  if (!res.ok || !data.reply) throw new Error(data.message ?? data.error ?? "خطای نامشخص");
  return data.reply;
}

type ChatProps = {
  messages: Msg[];
  busy: boolean;
  draft: string;
  setDraft: (v: string) => void;
  onSend: (text: string) => void;
  onFile?: (text: string, name: string) => void;
  placeholder: string;
  empty: string;
  above?: ReactNode;
};

export function Chat({ messages, busy, draft, setDraft, onSend, onFile, placeholder, empty, above }: ChatProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length, busy]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const t = draft.trim();
    if (!t || busy) return;
    setDraft("");
    onSend(t);
  }

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f || !onFile) return;
    if (f.size > 100_000) {
      alert("فایل بزرگ‌تر از ۱۰۰ کیلوبایت است.");
      return;
    }
    f.text().then((t) => onFile(t, f.name));
  }

  return (
    <div className="chat">
      <div className="chat-list" ref={listRef}>
        {messages.length === 0 && <p className="muted small">{empty}</p>}
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${m.role === "user" ? "bubble-user" : "bubble-ai"}`}>
            {m.content}
          </div>
        ))}
        {busy && (
          <div className="task-row">
            <span className="typing" aria-hidden="true"><span /><span /><span /></span>
            در حال پاسخ...
          </div>
        )}
      </div>
      {above}
      <form onSubmit={submit} className="prompt">
        <textarea
          className="prompt-input"
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={placeholder}
          maxLength={4000}
          aria-label={placeholder}
        />
        <div className="prompt-actions">
          {onFile ? (
            <label className="clip" title="پیوست فایل متنی" aria-label="پیوست فایل">
              <IcClip />
              <input type="file" hidden accept=".txt,.md,.js,.ts,.tsx,.json,.html,.css" onChange={pickFile} />
            </label>
          ) : (
            <span />
          )}
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !draft.trim()}>
            ارسال
          </button>
        </div>
      </form>
    </div>
  );
}

/** First saved assistant exchange for a project; empty if missing or unreadable. */
function parseFirstChat(raw: string | null): Msg[] {
  if (!raw) return [];
  try {
    return JSON.parse(raw) as Msg[];
  } catch {
    return [];
  }
}

const STATUS_TEXT: Record<SyncStatus, string> = {
  loading: "",
  idle: "",
  dirty: "تغییرات ذخیره‌نشده",
  saving: "در حال ذخیره…",
  retrying: "تلاش دوباره برای ذخیره…",
  saved: "ذخیره شد",
  offline: "آفلاین — پس از اتصال ذخیره می‌شود",
  conflict: "تغییرات همزمان",
  error: "ذخیره نشد",
  missing: "",
  load_error: "",
};

/** Save status next to the project name, with the actions each failure needs. */
function SaveStatusBadge({
  doc,
  onRetry,
  onReload,
  onOverwrite,
}: {
  doc: DocState;
  onRetry: () => void;
  onReload: () => void;
  onOverwrite: () => void;
}) {
  const text = STATUS_TEXT[doc.status];
  return (
    <span className="save-status" role="status" aria-live="polite" data-status={doc.status} style={{ display: "inline-flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      {text && <span className="muted small">{text}</span>}
      {(doc.status === "error" || doc.status === "offline") && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>تلاش دوباره</button>
      )}
      {doc.status === "conflict" && (
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onReload}>بارگذاری نسخه‌ی سرور</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOverwrite}>نوشتن تغییرات من</button>
        </>
      )}
      {(doc.status === "error" || doc.status === "offline" || doc.status === "conflict") && doc.message && (
        <span className="field-error small">{doc.message}</span>
      )}
    </span>
  );
}

/** Version history for the manage tab. Restoring creates a new version; older ones stay. */
function VersionsCard({
  projectId,
  unsaved,
  onRestored,
}: {
  projectId: string;
  unsaved: boolean;
  onRestored: () => void;
}) {
  const [items, setItems] = useState<VersionItem[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    listVersions(projectId).then((r) => {
      if (!alive) return;
      if (r.ok) {
        setItems(r.data.versions);
        setError("");
      } else {
        setError(r.message);
      }
    });
    return () => {
      alive = false;
    };
  }, [projectId, attempt]);

  async function restore(number: number) {
    if (unsaved) {
      setError("ابتدا تغییرات را ذخیره کن، سپس نسخه را بازگردان.");
      return;
    }
    if (!window.confirm(`به نسخه‌ی ${number} برگردیم؟ نسخه‌ی فعلی در تاریخچه می‌ماند.`)) return;
    setBusy(true);
    const r = await restoreServerVersion(projectId, number);
    setBusy(false);
    if (r.ok) {
      onRestored();
      setAttempt((n) => n + 1);
    } else {
      setError(r.message);
    }
  }

  return (
    <div className="card">
      <h3 className="col-title"><IconSpark /> نسخه‌ها</h3>
      {error && <p role="alert" className="field-error small">{error}</p>}
      {items === null && !error && <p className="muted small">در حال بارگذاری…</p>}
      {items !== null && items.length === 0 && <p className="muted small">هنوز نسخه‌ای ثبت نشده است.</p>}
      {items !== null && items.length > 0 && (
        <ul className="kv">
          {items.map((v) => (
            <li key={v.number}>
              <span>
                نسخه {v.number} · {v.label ?? "ذخیره‌ی خودکار"} · {new Date(v.createdAt).toLocaleString("fa-IR")}
              </span>
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void restore(v.number)}>
                بازگردانی
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Studio({ projectId }: { projectId: string }) {
  const router = useRouter();
  const dark = useHtmlIsDark();
  const theme: "dark" | "light" = dark ? "dark" : "light";
  // Files, revision and save status come from the server. The editor only reads `doc.files` and writes through `sync`.
  const { state: doc, sync } = useDocumentSync(projectId);
  const files: Files = doc.files;
  // A name typed in the header overrides the stored name until the server confirms the rename.
  const [nameOverride, setProjectName] = useState<string | null>(null);
  const projectName = nameOverride ?? doc.project?.name ?? "";
  const [editingName, setEditingName] = useState(false);
  const [notice, setNotice] = useState("");

  const [activeFile, setActiveFile] = useState("index.html");
  const [tab, setTab] = useState<Tab>("preview");
  const [inspect, setInspect] = useState(false);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [terminal, setTerminal] = useState(false);
  const [logs, setLogs] = useState<string[]>(["پیش‌نمایش آماده است."]);

  const [skills, setSkills] = useState<string[]>([SKILLS[0]]);
  const [references, setReferences] = useState<string[]>([]);
  const [refDraft, setRefDraft] = useState("");
  const [assistTab, setAssistTab] = useState<"main" | "side">("main");
  const [chatOverride, setMainChat] = useState<Msg[] | null>(null);
  // The first exchange saved by the dashboard, shown until the user sends a message here.
  const firstRaw = useLocal(`neroma-first-${projectId ?? ""}`);
  const mainChat = chatOverride ?? parseFirstChat(firstRaw);
  const [sideChat, setSideChat] = useState<Msg[]>([]);
  const [mainDraft, setMainDraft] = useState("");
  const [sideDraft, setSideDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [model, setModel] = useState(MODELS[0].id);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const srcDoc = useMemo(() => buildPreview(files), [files]);
  const audit = useMemo(() => auditFiles(files), [files]);
  const issues = audit.findings.map((f) => ({ file: f.file, issue: f.message }));

  // Accept selections only from the preview iframe.
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.source !== iframeRef.current?.contentWindow) return;
      const d = e.data as {
        type?: string;
        tag?: string;
        text?: string;
        html?: string;
        rect?: { top: number; left: number; width: number; height: number };
      } | null;
      if (d?.type === "inspect-select" && d.rect) {
        setSelected({ tag: String(d.tag ?? ""), text: String(d.text ?? ""), html: String(d.html ?? ""), rect: d.rect });
        addLog(`انتخاب شد: <${d.tag}>`);
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  function addLog(line: string) {
    setLogs((l) => [...l.slice(-199), `${new Date().toLocaleTimeString("fa-IR")}  ${line}`]);
  }

  function toggleInspect(on: boolean) {
    setInspect(on);
    if (!on) setSelected(null);
    iframeRef.current?.contentWindow?.postMessage({ type: "inspect-mode", on }, "*");
  }

  function toggleSkill(s: string) {
    setSkills((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  }

  function addReference() {
    const r = refDraft.trim().slice(0, 80);
    if (!r || references.includes(r) || references.length >= 8) return;
    setReferences((cur) => [...cur, r]);
    setRefDraft("");
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("neroma-theme", next);
    } catch {
      // Storage may be blocked; the change still applies for this visit.
    }
  }

  function toggleNav() {
    document.querySelector(".studio-shell")?.classList.toggle("nav-collapsed");
  }

  function changeModel(id: string) {
    const m = MODELS.find((x) => x.id === id);
    if (m?.ready) setModel(m.id);
  }

  function countMessage() {
    const n = Number(getLocal(MSG_KEY) ?? 0) || 0;
    setLocal(MSG_KEY, String(n + 1));
  }

  async function ask(list: Msg[], context: string | undefined, apply: (m: Msg[]) => void) {
    setBusy(true);
    addLog(`درخواست به ${model}`);
    try {
      const reply = await askAI({ kind: "studio", model, skills, context, messages: list });
      apply([...list, { role: "assistant", content: reply }]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "خطا";
      apply([...list, { role: "assistant", content: `خطا: ${msg}` }]);
      addLog(`خطا: ${msg}`);
    } finally {
      setBusy(false);
    }
  }

  function sendMain(text: string) {
    const list: Msg[] = [...mainChat, { role: "user", content: text }];
    setMainChat(list);
    countMessage();
    const ctx = [
      `فایل فعال: ${activeFile}`,
      references.length ? `رفرنس‌ها: ${references.join("، ")}` : "",
      selected ? `المان انتخاب‌شده: <${selected.tag}> «${selected.text}»: ${selected.html}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    ask(list, ctx, setMainChat);
  }

  function sendSide(text: string) {
    const list: Msg[] = [...sideChat, { role: "user", content: text }];
    setSideChat(list);
    ask(list, "این گفتگوی سریع جداست؛ پاسخ کوتاه و دقیق بده.", setSideChat);
  }

  function editSelected() {
    if (!selected) return;
    setAssistTab("main");
    setMainDraft(`این بخش را ویرایش کن: <${selected.tag}> «${selected.text}»\n`);
  }

  const lastMain = mainChat[mainChat.length - 1];
  const fileNames = Object.keys(files);
  const current = files[activeFile] ?? "";

  const skillChips = (
    <div>
      <p className="label">مهارت‌های فعال</p>
      <div className="chips">
        {SKILLS.map((s) => (
          <button key={s} type="button" className={`chip ${skills.includes(s) ? "on" : ""}`} onClick={() => toggleSkill(s)} aria-pressed={skills.includes(s)}>
            {s}
          </button>
        ))}
      </div>
      <p className="label">رفرنس‌ها</p>
      <div className="chips">
        {references.map((r) => (
          <button key={r} type="button" className="chip on" onClick={() => setReferences((cur) => cur.filter((x) => x !== r))} title="حذف رفرنس">
            {r} ×
          </button>
        ))}
      </div>
      <form className="inline-row" style={{ marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); addReference(); }}>
        <input className="chat-input" value={refDraft} onChange={(e) => setRefDraft(e.target.value)} placeholder="افزودن رفرنس (مثلاً: سایت کافه‌ی X)" maxLength={80} aria-label="افزودن رفرنس" />
        <button type="submit" className="btn btn-ghost btn-sm" disabled={!refDraft.trim()}>افزودن</button>
      </form>
    </div>
  );

  async function commitName() {
    setEditingName(false);
    if (nameOverride === null) return;
    const next = nameOverride.trim();
    if (!next || next === doc.project?.name) {
      setProjectName(null);
      return;
    }
    const r = await renameServerProject(projectId, next);
    if (r.ok) {
      setProjectName(next);
    } else {
      setProjectName(null);
      setNotice(r.message);
    }
  }

  async function reloadFromServer() {
    if (doc.unsaved && !window.confirm("تغییرات ذخیره‌نشده‌ی تو کنار گذاشته شود و نسخه‌ی سرور بارگذاری شود؟")) return;
    await sync.reload();
  }

  // Nothing from the project is shown until the server has answered, so no placeholder file is ever saved.
  if (doc.status === "loading" && !doc.project) {
    return (
      <div className="studio" role="status" aria-live="polite" style={{ padding: 32 }}>
        <p className="muted">در حال بارگذاری پروژه…</p>
      </div>
    );
  }
  if (doc.status === "missing") {
    return (
      <div className="studio" style={{ padding: 32 }}>
        <p role="alert" className="field-error">{doc.message || "پروژه پیدا نشد."}</p>
        <Link href="/dashboard" className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>بازگشت به داشبورد</Link>
      </div>
    );
  }
  if (doc.status === "load_error") {
    return (
      <div className="studio" style={{ padding: 32 }}>
        <p role="alert" className="field-error">{doc.message}</p>
        <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={() => void sync.load()}>تلاش دوباره</button>
      </div>
    );
  }

  return (
    <div className={`studio ${theme === "light" ? "light-mode" : ""}`}>
      <header className="studio-top">
        <div className="top-start">
          {projectId && (
            <Link href="/dashboard" className="btn btn-ghost btn-sm" title="بازگشت به داشبورد">← داشبورد</Link>
          )}
          <IconBtn label="جمع یا باز کردن منو" onClick={toggleNav}>
            <IcMenu />
          </IconBtn>
          <NeromaLogo size={30} />
          {editingName ? (
            <input className="name-input" autoFocus value={projectName} maxLength={60} onChange={(e) => setProjectName(e.target.value)} onBlur={() => void commitName()} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} aria-label="نام پروژه" />
          ) : (
            <button type="button" className="project-name" onClick={() => setEditingName(true)} title="ویرایش نام پروژه">
              {projectName} ✎
            </button>
          )}
          <SaveStatusBadge doc={doc} onRetry={() => sync.retry()} onReload={() => void reloadFromServer()} onOverwrite={() => sync.overwrite()} />
        </div>

        <div className="top-center">
          <div className="seg" role="tablist" aria-label="حالت">
            <button type="button" role="tab" aria-selected className="on">کدنویسی و ساخت سایت</button>
            <Link href="/studio/chat" role="tab" aria-selected={false} className="seg-link">چت</Link>
          </div>
        </div>

        <div className="top-end">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNotice("لینک دعوت به‌زودی فعال می‌شود.")}>دعوت</button>
          <IconBtn label="اعلان‌ها" onClick={() => setNotice("اعلان جدیدی نداری.")}>
            <Bell />
          </IconBtn>
          <IconBtn label={theme === "dark" ? "تم روشن" : "تم تیره"} onClick={toggleTheme}>
            {theme === "dark" ? <IcSun /> : <IcMoon />}
          </IconBtn>
        </div>
      </header>
      {notice && <p className="notice" role="status" onClick={() => setNotice("")}>{notice}</p>}

      <section className="studio-body">
        {/* right: assistant */}
        <aside className="card assist" aria-label="دستیار هوش مصنوعی نروما">
          <div className="assist-head">
            <h2>AI Chat</h2>
            <select className="model-select" value={model} onChange={(e) => changeModel(e.target.value)} aria-label="انتخاب مدل هوش مصنوعی">
              {MODELS.map((m) => (
                <option key={m.id} value={m.id} disabled={!m.ready}>
                  {m.label}{m.ready ? "" : " (به‌زودی)"}
                </option>
              ))}
            </select>
          </div>

          <div className="tabs-bar" role="tablist">
            <button type="button" role="tab" aria-selected={assistTab === "main"} className={`tab ${assistTab === "main" ? "on" : ""}`} onClick={() => setAssistTab("main")}>چت اصلی</button>
            <button type="button" role="tab" aria-selected={assistTab === "side"} className={`tab ${assistTab === "side" ? "on" : ""}`} onClick={() => setAssistTab("side")}>سایدچت سریع</button>
          </div>

          <div className="assist-body">
            {assistTab === "main" ? (
              <Chat
                messages={mainChat}
                busy={busy}
                draft={mainDraft}
                setDraft={setMainDraft}
                onSend={sendMain}
                onFile={(t, n) => sendMain(`فایل ${n}:\n${t}`)}
                placeholder="بگو چه سایتی بسازم یا چه تغییری بدهم..."
                empty="ایده‌ات را بنویس. پاسخ‌ها را در ویرایشگر یا با کلیک روی پیش‌نمایش اعمال کن."
                above={
                  <>
                    <div className="assist-meta">
                      <div className="task-box">
                        <span className="label" style={{ margin: 0 }}>کارهای در حال انجام</span>
                        <span className="muted small">{busy ? "یک پاسخ در حال ساخت است" : "کار فعالی نیست"}</span>
                      </div>
                      {skillChips}
                    </div>
                    {!busy && lastMain?.role === "assistant" && (
                      <div className="suggest">
                        <p className="label">پیشنهاد برای ادامه کار</p>
                        <div className="chips">
                          {SUGGESTIONS.map((s) => (
                            <button key={s} type="button" className="chip" onClick={() => setMainDraft(s)}>{s}</button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                }
              />
            ) : (
              <Chat
                messages={sideChat}
                busy={busy}
                draft={sideDraft}
                setDraft={setSideDraft}
                onSend={sendSide}
                placeholder="سوال کوتاه بپرس، بدون تغییر گفتگوی اصلی..."
                empty="این گفتگو از چت اصلی جداست."
              />
            )}
          </div>
        </aside>

        {/* left: canvas */}
        <section className="card canvas" aria-label="بوم کاری">
          <div className="canvas-bar">
            <div className="tabs-bar" role="tablist">
              {TABS.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`tab ${tab === t.id ? "on" : ""}`} onClick={() => { setTab(t.id); setSelected(null); }}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="canvas-body">
            {tab === "preview" && (
              <>
                <div className="frame">
                  <div className="frame-top">
                    <span /><span /><span />
                    <span className="url" dir="ltr">neroma-preview</span>
                  </div>
                  <div className="frame-body">
                    <iframe
                      ref={iframeRef}
                      title="پیش‌نمایش سایت"
                      srcDoc={srcDoc}
                      sandbox="allow-scripts"
                      className="preview-frame"
                      onLoad={() => iframeRef.current?.contentWindow?.postMessage({ type: "inspect-mode", on: inspect }, "*")}
                    />
                    {selected && (
                      <div className="float-bar" style={{ top: Math.max(0, selected.rect.top - 46), left: selected.rect.left + selected.rect.width / 2 }} role="toolbar" aria-label="ابزار المان انتخاب‌شده">
                        <button type="button" onClick={editSelected}>ویرایش</button>
                        <span className="sep" />
                        <button type="button" onClick={() => { setTab("files"); setActiveFile("index.html"); }}>تنظیمات</button>
                      </div>
                    )}
                  </div>
                  {selected && (
                    <p className="sel-info">
                      انتخاب‌شده: <code dir="ltr">&lt;{selected.tag}&gt;</code>
                      {selected.text && <span> «{selected.text}»</span>}
                    </p>
                  )}
                </div>

                <div className="util-bar" role="toolbar" aria-label="ابزارهای کمکی">
                  <IconBtn label="ترمینال و کنسول" active={terminal} onClick={() => setTerminal((v) => !v)}>
                    <IcTerminal />
                  </IconBtn>
                  <IconBtn label="ویرایش کلیکی (Visual Inspect)" active={inspect} onClick={() => toggleInspect(!inspect)}>
                    <IcInspect />
                  </IconBtn>
                  <IconBtn label="فایل‌منیجر و ادیتور کد" active={false} onClick={() => setTab("files")}>
                    <IcFolder />
                  </IconBtn>
                  <IconBtn label={theme === "dark" ? "تم روشن" : "تم تیره"} onClick={toggleTheme}>
                    {theme === "dark" ? <IcSun /> : <IcMoon />}
                  </IconBtn>
                  <IconBtn label="اتصال گیت‌هاب" onClick={() => router.push("/studio/connections")}>
                    <IcGithub />
                  </IconBtn>
                </div>
              </>
            )}

            {tab === "files" && (
              <div className="files-layout">
                <ul className="tree">
                  {fileNames.map((f) => (
                    <li key={f}>
                      <button type="button" className={`tree-item ${f === activeFile ? "on" : ""}`} onClick={() => setActiveFile(f)}>{f}</button>
                    </li>
                  ))}
                </ul>
                <div>
                  <p className="muted small" style={{ marginBottom: 8 }}>ویرایش فایل: <code dir="ltr">{activeFile}</code></p>
                  <textarea className="code" dir="ltr" spellCheck={false} value={current} onChange={(e) => sync.edit({ ...files, [activeFile]: e.target.value })} disabled={doc.status === "loading"} aria-label={`محتوای ${activeFile}`} />
                </div>
              </div>
            )}

            {tab === "security" && (
              <div className="card">
                <h3 className="col-title"><IconShield /> اسکن امنیتی سبک</h3>
                <p className="small" style={{ marginBottom: 8 }}>امتیاز امنیتی: <strong className="num">{audit.score}</strong> از ۱۰۰</p>
                {audit.findings.length > 0 && (<button type="button" className="btn btn-primary btn-sm" style={{ marginBottom: 12 }} onClick={() => { setAssistTab("main"); setMainDraft(["این موارد امنیتی را بررسی کن و اصلاح پیشنهاد بده:", ...audit.findings.map((f) => `- ${f.file}:${f.line} ${f.message}`)].join(String.fromCharCode(10))); }}>اصلاح خودکار با دستیار</button>)}
                <p className="muted small" style={{ marginBottom: 12 }}>
                  با هر تغییر فایل خودکار بررسی می‌شود. این فقط بررسی ساده‌ی الگوها است و جای یک ممیزی کامل امنیتی را نمی‌گیرد.
                </p>
                {issues.length === 0 ? (
                  <div className="sec-row"><span>هیچ الگوی خطرناکی پیدا نشد</span><IconDot tone="ok"><IconCheck /></IconDot></div>
                ) : (
                  issues.map((s, i) => (
                    <div key={i} className="sec-row"><span><code dir="ltr">{s.file}</code> — {s.issue}</span><IconDot tone="bad"><IconX /></IconDot></div>
                  ))
                )}
              </div>
            )}

            {tab === "manage" && (
              <div className="manage-grid">
                <div className="card">
                  <h3 className="col-title"><IconSpark /> انتشار و دامنه</h3>
                  <ul className="kv">
                    <li><span>گیت‌هاب</span><span dir="ltr">neroma / main</span></li>
                    <li><span>سرور</span><span dir="ltr">لیارا · node · پورت ۳۰۰۰</span></li>
                    <li><span>دامنه</span><span dir="ltr">neroma.liara.run</span></li>
                  </ul>
                  <p className="label">liara.json (فقط خواندنی)</p>
                  <pre className="console" dir="ltr">{LIARA_JSON}</pre>
                </div>
                {projectId && (
                  <VersionsCard projectId={projectId} unsaved={doc.unsaved} onRestored={() => void sync.reload()} />
                )}
                <div className="card">
                  <h3 className="col-title"><IconDashboard /> کاربران و سفارش‌ها (CRM)</h3>
                  <p className="muted small" style={{ marginBottom: 8 }}>داده‌ی نمایشی؛ به دیتابیس وصل نیست.</p>
                  <ul className="kv">
                    {CRM_DEMO.map((c) => (
                      <li key={c.name}><span>{c.name} · {c.status}</span><span className="num">{c.orders}</span></li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {terminal && (
              <div className="card">
                <p className="label" style={{ marginTop: 0 }}>ترمینال / کنسول</p>
                <pre className="console" dir="ltr">{logs.join("\n")}</pre>
              </div>
            )}
          </div>
        </section>
      </section>
    </div>
  );
}
