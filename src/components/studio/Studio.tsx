"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import NeromaLogo from "@/components/NeromaLogo";
import { IconCheck, IconDashboard, IconDot, IconShield, IconSpark, IconX } from "@/components/Icons";
import { INITIAL_FILES, SKILLS, buildPreview, scanFiles, type Files, type Selected } from "@/lib/studio";
import { IcClip, IcGithub, IcInspect, IcMoon, IcSun, IcTasks, IcTerminal, IconBtn } from "./ui";

export type Msg = { role: "user" | "assistant"; content: string };
type Session = { id: string; title: string; messages: Msg[] };
type Kind = "studio" | "chat";
type Tab = "preview" | "files" | "security" | "manage";

const MODELS = [
  { id: "claude-haiku-5-5", label: "سریع و سبک" },
  { id: "claude-sonnet-5-5", label: "متعادل" },
];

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

export async function askAI(payload: {
  kind: Kind;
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
  const data = (await res.json()) as { reply?: string; error?: string };
  if (!res.ok || !data.reply) throw new Error(data.error ?? "خطای نامشخص");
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

export default function Studio() {
  const [mode, setMode] = useState<"build" | "chat">("build");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [projectName, setProjectName] = useState("پروژه بی‌نام");
  const [editingName, setEditingName] = useState(false);

  const [files, setFiles] = useState<Files>(INITIAL_FILES);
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
  const [mainChat, setMainChat] = useState<Msg[]>([]);
  const [sideChat, setSideChat] = useState<Msg[]>([]);
  const [mainDraft, setMainDraft] = useState("");
  const [sideDraft, setSideDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [model, setModel] = useState(MODELS[0].id);

  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSession, setActiveSession] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState("");

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const srcDoc = useMemo(() => buildPreview(files), [files]);
  const issues = useMemo(() => scanFiles(files), [files]);

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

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
        setSelected({
          tag: String(d.tag ?? ""),
          text: String(d.text ?? ""),
          html: String(d.html ?? ""),
          rect: d.rect,
        });
        addLog(`انتخاب شد: <${d.tag}>`);
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("neroma-theme", next);
    } catch {
      // Storage may be blocked; the change still applies for this visit.
    }
  }

  async function ask(kind: Kind, list: Msg[], context: string | undefined, apply: (m: Msg[]) => void) {
    setBusy(true);
    addLog(`درخواست به ${model}`);
    try {
      const reply = await askAI({ kind, model, skills, context, messages: list });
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
    const ctx = [
      `فایل فعال: ${activeFile}`,
      selected ? `المان انتخاب‌شده: <${selected.tag}> «${selected.text}»: ${selected.html}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    ask("studio", list, ctx, setMainChat);
  }

  function sendSide(text: string) {
    const list: Msg[] = [...sideChat, { role: "user", content: text }];
    setSideChat(list);
    ask("studio", list, "این گفتگوی سریع جداست؛ پاسخ کوتاه و دقیق بده.", setSideChat);
  }

  function sendChatMode(text: string) {
    const id = activeSession ?? `s${Date.now()}`;
    const prev = sessions.find((s) => s.id === id)?.messages ?? [];
    const list: Msg[] = [...prev, { role: "user", content: text }];
    if (!activeSession) {
      setActiveSession(id);
      setSessions((s) => [{ id, title: text.slice(0, 28), messages: list }, ...s]);
    } else {
      setSessions((s) => s.map((x) => (x.id === id ? { ...x, messages: list } : x)));
    }
    ask("chat", list, undefined, (m) =>
      setSessions((s) => s.map((x) => (x.id === id ? { ...x, messages: m } : x))),
    );
  }

  function editSelected() {
    if (!selected) return;
    setAssistTab("main");
    setMainDraft(`این بخش را ویرایش کن: <${selected.tag}> «${selected.text}»\n`);
  }

  function publish() {
    addLog("برای انتشار: تغییرات را روی main پوش کن؛ لیارا خودکار مستقر می‌کند.");
  }

  const activeMessages = sessions.find((s) => s.id === activeSession)?.messages ?? [];
  const fileNames = Object.keys(files);
  const current = files[activeFile] ?? "";

  function addReference() {
    const r = refDraft.trim().slice(0, 80);
    if (!r || references.includes(r) || references.length >= 8) return;
    setReferences((cur) => [...cur, r]);
    setRefDraft("");
  }

  const skillChips = (
    <div>
      <p className="label">مهارت‌های فعال</p>
      <div className="chips">
        {SKILLS.map((s) => (
          <button
            key={s}
            type="button"
            className={`chip ${skills.includes(s) ? "on" : ""}`}
            onClick={() => toggleSkill(s)}
            aria-pressed={skills.includes(s)}
          >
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
      <form
        className="inline-row"
        style={{ marginTop: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          addReference();
        }}
      >
        <input
          className="chat-input"
          value={refDraft}
          onChange={(e) => setRefDraft(e.target.value)}
          placeholder="افزودن رفرنس (مثلاً: سایت کافه‌ی X)"
          maxLength={80}
          aria-label="افزودن رفرنس"
        />
        <button type="submit" className="btn btn-ghost btn-sm" disabled={!refDraft.trim()}>
          افزودن
        </button>
      </form>
    </div>
  );

  return (
    <div className={`studio ${theme === "light" ? "light-mode" : ""}`}>
      <header className="studio-top">
        <div className="top-start">
          <NeromaLogo size={34} />
          <span className="brand-name">نروما</span>
          <span className="divider" />
          {editingName ? (
            <input
              className="name-input"
              autoFocus
              value={projectName}
              maxLength={60}
              onChange={(e) => setProjectName(e.target.value)}
              onBlur={() => setEditingName(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setEditingName(false);
              }}
              aria-label="نام پروژه"
            />
          ) : (
            <button type="button" className="project-name" onClick={() => setEditingName(true)} title="ویرایش نام پروژه">
              {projectName} ✎
            </button>
          )}
        </div>

        <div className="top-center">
          <div className="seg" role="tablist" aria-label="حالت">
            <button type="button" role="tab" aria-selected={mode === "build"} className={mode === "build" ? "on" : ""} onClick={() => setMode("build")}>
              ساخت سایت
            </button>
            <button type="button" role="tab" aria-selected={mode === "chat"} className={mode === "chat" ? "on" : ""} onClick={() => setMode("chat")}>
              چت روزمره
            </button>
          </div>
        </div>

        <div className="top-end">
          <span className="credit">موجودی اعتبار: <span className="num">۰</span></span>
          <IconBtn label="کارهای در پس‌زمینه" badge={busy}>
            <IcTasks />
          </IconBtn>
          <IconBtn label="اتصال گیت‌هاب و سرور" onClick={() => (window.location.href = "/studio/connections")}>
            <IcGithub />
          </IconBtn>
          <IconBtn label={theme === "dark" ? "تم روشن" : "تم تیره"} onClick={toggleTheme}>
            {theme === "dark" ? <IcSun /> : <IcMoon />}
          </IconBtn>
          <button type="button" className="btn btn-primary btn-sm" onClick={publish}>
            انتشار
          </button>
        </div>
      </header>

      {mode === "chat" ? (
        <section className="chat-mode">
          <aside className="card sessions">
            <button type="button" className="btn btn-primary btn-sm btn-block" onClick={() => setActiveSession(null)}>
              گفتگوی جدید
            </button>
            <p className="label">تاریخچه گفتگوها</p>
            <ul className="tree">
              {sessions.length === 0 && <li className="muted small">هنوز گفتگویی نداری.</li>}
              {sessions.map((s) => (
                <li key={s.id}>
                  <button type="button" className={`tree-item ${s.id === activeSession ? "on" : ""}`} onClick={() => setActiveSession(s.id)}>
                    {s.title}
                  </button>
                </li>
              ))}
            </ul>
            <p className="muted small">گفتگوها فقط تا بستن این صفحه ذخیره می‌شوند.</p>
          </aside>

          <div className="card chat-main">
            <div className="chat-head">
              <h2 style={{ fontSize: 18 }}>چت روزمره</h2>
              <select className="select" value={model} onChange={(e) => setModel(e.target.value)} aria-label="انتخاب مدل">
                {MODELS.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </div>
            <Chat
              messages={activeMessages}
              busy={busy}
              draft={chatDraft}
              setDraft={setChatDraft}
              onSend={sendChatMode}
              onFile={(t, n) => sendChatMode(`فایل ${n}:\n${t}`)}
              placeholder="هر سوالی داری بپرس..."
              empty="با مدل‌های سبک گفتگو کن. می‌توانی یک فایل متنی هم پیوست کنی."
            />
          </div>
        </section>
      ) : (
        <section className="studio-body">
          {/* right 35%: assistant */}
          <aside className="card assist" aria-label="دستیار هوش مصنوعی نروما">
            <div className="tabs-bar" role="tablist">
              <button type="button" role="tab" aria-selected={assistTab === "main"} className={`tab ${assistTab === "main" ? "on" : ""}`} onClick={() => setAssistTab("main")}>
                چت اصلی
              </button>
              <button type="button" role="tab" aria-selected={assistTab === "side"} className={`tab ${assistTab === "side" ? "on" : ""}`} onClick={() => setAssistTab("side")}>
                چت سریع (سایدچت)
              </button>
            </div>
            <div className="assist-body">
              {assistTab === "main" ? (
                <Chat
                  messages={mainChat}
                  busy={busy}
                  draft={mainDraft}
                  setDraft={setMainDraft}
                  onSend={sendMain}
                  placeholder="بگو چه سایتی بسازم یا چه تغییری بدهم..."
                  empty="ایده‌ات را بنویس. پاسخ‌ها را در ویرایشگر یا با کلیک روی پیش‌نمایش اعمال کن."
                  above={
                    <div className="assist-meta">
                      <div className="task-box">
                        <span className="label" style={{ margin: 0 }}>تسک‌های در حال انجام</span>
                        <span className="muted small">{busy ? "یک پاسخ در حال ساخت است" : "تسک فعالی نیست"}</span>
                      </div>
                      {skillChips}
                    </div>
                  }
                />
              ) : (
                <Chat
                  messages={sideChat}
                  busy={busy}
                  draft={sideDraft}
                  setDraft={setSideDraft}
                  onSend={sendSide}
                  placeholder="سوال کدنویسی، بدون تغییر گفتگوی اصلی..."
                  empty="سوال کوتاه بپرس؛ این گفتگو از چت اصلی جداست."
                />
              )}
            </div>
          </aside>

          {/* left 65%: canvas */}
          <section className="card canvas" aria-label="بوم کاری">
            <div className="canvas-bar">
              <div className="tabs-bar" role="tablist">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    className={`tab ${tab === t.id ? "on" : ""}`}
                    onClick={() => {
                      setTab(t.id);
                      setSelected(null);
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="canvas-actions">
                <IconBtn label="ویرایش کلیکی (Visual Inspect)" active={inspect} onClick={() => toggleInspect(!inspect)}>
                  <IcInspect />
                </IconBtn>
                <IconBtn label="ترمینال و کنسول" active={terminal} onClick={() => setTerminal((v) => !v)}>
                  <IcTerminal />
                </IconBtn>
              </div>
            </div>

            <div className="canvas-body">
              {tab === "preview" && (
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
                      <div
                        className="float-bar"
                        style={{
                          top: Math.max(0, selected.rect.top - 46),
                          left: selected.rect.left + selected.rect.width / 2,
                        }}
                        role="toolbar"
                        aria-label="ابزار المان انتخاب‌شده"
                      >
                        <button type="button" onClick={editSelected}>ویرایش</button>
                        <span className="sep" />
                        <button type="button" onClick={() => { setTab("files"); setActiveFile("index.html"); }}>
                          تنظیمات
                        </button>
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
              )}

              {tab === "files" && (
                <div className="files-layout">
                  <ul className="tree">
                    {fileNames.map((f) => (
                      <li key={f}>
                        <button type="button" className={`tree-item ${f === activeFile ? "on" : ""}`} onClick={() => setActiveFile(f)}>
                          {f}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div>
                    <p className="muted small" style={{ marginBottom: 8 }}>
                      ویرایش فایل: <code dir="ltr">{activeFile}</code>
                    </p>
                    <textarea
                      className="code"
                      dir="ltr"
                      spellCheck={false}
                      value={current}
                      onChange={(e) => setFiles((f) => ({ ...f, [activeFile]: e.target.value }))}
                      aria-label={`محتوای ${activeFile}`}
                    />
                  </div>
                </div>
              )}

              {tab === "security" && (
                <div className="card">
                  <h3 className="col-title"><IconShield /> اسکن امنیتی سبک</h3>
                  <p className="muted small" style={{ marginBottom: 12 }}>
                    با هر تغییر فایل خودکار بررسی می‌شود. این فقط بررسی ساده‌ی الگوها است و جای یک ممیزی کامل امنیتی را نمی‌گیرد.
                  </p>
                  {issues.length === 0 ? (
                    <div className="sec-row">
                      <span>هیچ الگوی خطرناکی پیدا نشد</span>
                      <IconDot tone="ok"><IconCheck /></IconDot>
                    </div>
                  ) : (
                    issues.map((s, i) => (
                      <div key={i} className="sec-row">
                        <span><code dir="ltr">{s.file}</code> — {s.issue}</span>
                        <IconDot tone="bad"><IconX /></IconDot>
                      </div>
                    ))
                  )}
                  <div className="sec-row"><span>XSS از طریق innerHTML</span><IconDot tone="info"><IconShield /></IconDot></div>
                  <div className="sec-row"><span>کلیدهای API داخل کد</span><IconDot tone="info"><IconShield /></IconDot></div>
                  <div className="sec-row"><span>لینک‌های غیرامن (http)</span><IconDot tone="info"><IconShield /></IconDot></div>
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
                  <div className="card">
                    <h3 className="col-title"><IconDashboard /> کاربران و سفارش‌ها (CRM)</h3>
                    <p className="muted small" style={{ marginBottom: 8 }}>داده‌ی نمایشی؛ به دیتابیس وصل نیست.</p>
                    <ul className="kv">
                      {CRM_DEMO.map((c) => (
                        <li key={c.name}>
                          <span>{c.name} · {c.status}</span>
                          <span className="num">{c.orders}</span>
                        </li>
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
      )}
    </div>
  );
}
