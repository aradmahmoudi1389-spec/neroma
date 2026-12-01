"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import NeromaLogo from "@/components/NeromaLogo";
import { IconDashboard, IconEdit, IconShield, IconSpark } from "@/components/Icons";
import { INITIAL_FILES, SKILLS, buildPreview, scanFiles, type Files, type ScanIssue } from "@/lib/studio";

type Mode = "build" | "chat";
type Msg = { role: "user" | "assistant"; content: string };
type Selected = { tag: string; text: string; html: string };

const MODELS = [
  { id: "claude-haiku-5-5", label: "سریع و سبک" },
  { id: "claude-sonnet-5-5", label: "متعادل" },
];

const CRM_DEMO = [
  { name: "نمونه ۱", status: "فعال", orders: 3 },
  { name: "نمونه ۲", status: "در انتظار", orders: 1 },
  { name: "نمونه ۳", status: "فعال", orders: 7 },
];

async function askAI(messages: { role: string; content: string }[], model: string): Promise<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages }),
  });
  const data = (await res.json()) as { reply?: string; error?: string };
  if (!res.ok || !data.reply) throw new Error(data.error ?? "خطای نامشخص");
  return data.reply;
}

function Chat({
  messages,
  busy,
  onSend,
  onUpload,
  placeholder,
  note,
}: {
  messages: Msg[];
  busy: boolean;
  onSend: (text: string) => void;
  onUpload?: (text: string, name: string) => void;
  placeholder: string;
  note?: string;
}) {
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setText("");
    onSend(t);
  }

  function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f || !onUpload) return;
    if (f.size > 100_000) {
      setErr("فایل بزرگ‌تر از ۱۰۰ کیلوبایت است.");
      return;
    }
    setErr("");
    f.text().then((t) => onUpload(t, f.name));
  }

  return (
    <div className="chat">
      <div className="chat-list" ref={listRef}>
        {messages.length === 0 && <p className="muted" style={{ fontSize: 13 }}>{note ?? "گفتگو را شروع کن."}</p>}
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${m.role === "user" ? "bubble-user" : "bubble-ai"}`}>
            {m.content}
          </div>
        ))}
        {busy && <div className="typing" aria-label="در حال پاسخ"><span /><span /><span /></div>}
      </div>
      {err && <p className="field-error">{err}</p>}
      <form onSubmit={submit} className="chat-form">
        {onUpload && (
          <label className="icon-btn" title="پیوست فایل متنی" style={{ cursor: "pointer" }}>
            +
            <input type="file" accept=".txt,.md,.js,.ts,.tsx,.json,.html,.css" onChange={pickFile} hidden />
          </label>
        )}
        <input
          className="chat-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          maxLength={4000}
          aria-label={placeholder}
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>
          ارسال
        </button>
      </form>
    </div>
  );
}

export default function Studio() {
  const [mode, setMode] = useState<Mode>("build");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [files, setFiles] = useState<Files>(INITIAL_FILES);
  const [active, setActive] = useState("index.html");
  const [skills, setSkills] = useState<string[]>([SKILLS[0]]);
  const [inspect, setInspect] = useState(false);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [consoleLines, setConsoleLines] = useState<string[]>(["پیش‌نمایش آماده شد."]);
  const [logLines, setLogLines] = useState<string[]>([]);
  const [bottomTab, setBottomTab] = useState<"console" | "logs">("console");
  const [mainChat, setMainChat] = useState<Msg[]>([]);
  const [sideChat, setSideChat] = useState<Msg[]>([]);
  const [chatTab, setChatTab] = useState<"main" | "side">("main");
  const [quickChat, setQuickChat] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [model, setModel] = useState(MODELS[0].id);
  const [scan, setScan] = useState<ScanIssue[] | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const srcDoc = buildPreview(files);

  function addConsole(line: string) {
    setConsoleLines((l) => [...l.slice(-199), `${new Date().toLocaleTimeString("fa-IR")}  ${line}`]);
  }
  function addLog(line: string) {
    setLogLines((l) => [...l.slice(-199), `${new Date().toLocaleTimeString("fa-IR")}  ${line}`]);
  }

  // Receive element selections from the preview iframe (only from that iframe).
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.source !== iframeRef.current?.contentWindow) return;
      const d = e.data as { type?: string; tag?: string; text?: string; html?: string } | null;
      if (d?.type === "inspect-select") {
        setSelected({ tag: String(d.tag ?? ""), text: String(d.text ?? ""), html: String(d.html ?? "") });
        setConsoleLines((l) => [...l.slice(-199), `انتخاب شد: <${d.tag}>`]);
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  function toggleInspect(on: boolean) {
    setInspect(on);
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

  async function send(
    list: Msg[],
    setList: (m: Msg[]) => void,
    text: string,
    context?: string,
  ) {
    const userMsg: Msg = { role: "user", content: text };
    const next = [...list, userMsg];
    setList(next);
    setBusy(true);
    addLog(`ارسال به ${model}`);
    const payload: { role: string; content: string }[] = context
      ? [{ role: "system", content: context }, ...next]
      : next;
    try {
      const reply = await askAI(payload, model);
      setList([...next, { role: "assistant", content: reply }]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "خطا";
      setList([...next, { role: "assistant", content: `خطا: ${msg}` }]);
      addLog(`خطا: ${msg}`);
    } finally {
      setBusy(false);
    }
  }

  function sendMain(text: string) {
    const skillCtx = skills.length ? `مهارت‌های فعال: ${skills.join("، ")}. ` : "";
    const selCtx = selected
      ? `المان انتخاب‌شده: <${selected.tag}> با متن «${selected.text}». کد: ${selected.html}`
      : "";
    const fileCtx = `فایل فعال: ${active}.`;
    const context = `تو دستیار ساخت سایت نروما هستی. ${skillCtx}${fileCtx} ${selCtx}`.trim();
    send(mainChat, setMainChat, text, context);
  }

  function sendSide(text: string) {
    send(sideChat, setSideChat, text, "تو دستیار سوال‌وجواب کدنویسی هستی؛ پاسخ کوتاه و دقیق بده.");
  }

  function sendQuick(text: string) {
    send(quickChat, setQuickChat, text);
  }

  function runScan() {
    const issues = scanFiles(files);
    setScan(issues);
    addConsole(issues.length ? `اسکن: ${issues.length} مورد` : "اسکن: موردی پیدا نشد");
  }

  const fileNames = Object.keys(files);
  const current = files[active] ?? "";
  const cls = `studio ${theme === "light" ? "light-mode" : ""}`;

  return (
    <div className={cls}>
      {/* top bar */}
      <header className="studio-top">
        <div className="studio-top-start">
          <NeromaLogo size={34} />
          <div className="seg" role="tablist" aria-label="حالت">
            <button type="button" role="tab" aria-selected={mode === "build"} className={mode === "build" ? "seg-on" : ""} onClick={() => setMode("build")}>
              ساخت سایت
            </button>
            <button type="button" role="tab" aria-selected={mode === "chat"} className={mode === "chat" ? "seg-on" : ""} onClick={() => setMode("chat")}>
              چت روزمره
            </button>
          </div>
        </div>
        <div className="studio-top-end">
          <span className="wallet" title="نمایشی؛ به حساب واقعی وصل نیست">موجودی: <span className="num">۰</span> تومان</span>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="تغییر تم">
            {theme === "dark" ? "☀" : "☾"}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => addLog("راهنمای انتشار: پوش به main یا liara deploy")}>
            انتشار روی سرور
          </button>
        </div>
      </header>

      {mode === "chat" ? (
        <section className="chat-mode">
          <div className="card chat-card">
            <div className="chat-head">
              <h2 style={{ fontSize: 18 }}>چت روزمره</h2>
              <div className="chat-head-actions">
                <select className="select" value={model} onChange={(e) => setModel(e.target.value)} aria-label="انتخاب مدل">
                  {MODELS.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuickChat([])}>گفتگوی جدید</button>
              </div>
            </div>
            <Chat
              messages={quickChat}
              busy={busy}
              onSend={sendQuick}
              onUpload={(t, name) => sendQuick(`فایل ${name}:\n${t}`)}
              placeholder="هر سوالی داری بپرس..."
              note="با مدل‌های سبک و سریع گفتگو کن. می‌توانی فایل متنی هم پیوست کنی."
            />
          </div>
        </section>
      ) : (
        <section className="studio-grid">
          {/* right column: navigation, skills, assistant */}
          <aside className="studio-col">
            <div className="card">
              <h3 className="col-title"><IconDashboard /> درخت فایل‌ها</h3>
              <ul className="tree">
                {fileNames.map((f) => (
                  <li key={f}>
                    <button type="button" className={`tree-item ${f === active ? "on" : ""}`} onClick={() => setActive(f)}>
                      {f}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card">
              <h3 className="col-title"><IconSpark /> مهارت‌های فعال</h3>
              <div className="chips">
                {SKILLS.map((s) => (
                  <button key={s} type="button" className={`chip ${skills.includes(s) ? "on" : ""}`} onClick={() => toggleSkill(s)} aria-pressed={skills.includes(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="tabs-bar">
                <button type="button" className={`tab ${chatTab === "main" ? "on" : ""}`} onClick={() => setChatTab("main")}>چت اصلی</button>
                <button type="button" className={`tab ${chatTab === "side" ? "on" : ""}`} onClick={() => setChatTab("side")}>سایدچت</button>
              </div>
              <div style={{ marginTop: 12 }}>
                {chatTab === "main" ? (
                  <Chat
                    messages={mainChat}
                    busy={busy}
                    onSend={sendMain}
                    placeholder="بگو چه سایتی بسازم یا چه تغییری بدهم..."
                    note="ایده‌ات را بنویس. پاسخ‌ها را خودت در ویرایشگر کد اعمال می‌کنی."
                  />
                ) : (
                  <Chat
                    messages={sideChat}
                    busy={busy}
                    onSend={sendSide}
                    placeholder="سوال کدنویسی، بدون تغییر گفتگوی اصلی..."
                    note="سوال‌های کوتاه؛ این گفتگو جدا از چت اصلی است."
                  />
                )}
              </div>
            </div>

            <div className="card">
              <h3 className="col-title">تسک‌های پس‌زمینه</h3>
              <p className="muted" style={{ fontSize: 13 }}>
                {busy ? "یک درخواست هوش مصنوعی در حال اجراست." : "تسک فعالی نیست."}
              </p>
            </div>
          </aside>

          {/* middle column: live preview, editor, console */}
          <main className="studio-col studio-main">
            <div className="card preview-card">
              <div className="preview-bar">
                <span className="muted" style={{ fontSize: 13 }}>پیش‌نمایش زنده</span>
                <label className="toggle">
                  <input type="checkbox" checked={inspect} onChange={(e) => toggleInspect(e.target.checked)} />
                  <IconEdit /> Visual Inspect
                </label>
              </div>
              <iframe
                ref={iframeRef}
                title="پیش‌نمایش سایت"
                srcDoc={srcDoc}
                sandbox="allow-scripts"
                className="preview-frame"
                onLoad={() => iframeRef.current?.contentWindow?.postMessage({ type: "inspect-mode", on: inspect }, "*")}
              />
              {selected && (
                <div className="selected">
                  <strong>انتخاب‌شده:</strong> <code dir="ltr">&lt;{selected.tag}&gt;</code> {selected.text && <span>«{selected.text}»</span>}
                  <button type="button" className="btn btn-ghost btn-sm" style={{ marginInlineStart: "auto" }} onClick={() => setSelected(null)}>
                    حذف انتخاب
                  </button>
                </div>
              )}
            </div>

            <div className="card">
              <div className="preview-bar">
                <span className="muted" style={{ fontSize: 13 }}>ویرایش فایل: <code dir="ltr">{active}</code></span>
              </div>
              <textarea
                className="code"
                dir="ltr"
                spellCheck={false}
                value={current}
                onChange={(e) => setFiles((f) => ({ ...f, [active]: e.target.value }))}
                aria-label={`محتوای ${active}`}
              />
            </div>

            <div className="card">
              <div className="tabs-bar">
                <button type="button" className={`tab ${bottomTab === "console" ? "on" : ""}`} onClick={() => setBottomTab("console")}>کنسول</button>
                <button type="button" className={`tab ${bottomTab === "logs" ? "on" : ""}`} onClick={() => setBottomTab("logs")}>لاگ‌ها</button>
              </div>
              <pre className="console" dir="ltr">
                {(bottomTab === "console" ? consoleLines : logLines).join("\n") || "—"}
              </pre>
            </div>
          </main>

          {/* left column: publish, security, CRM */}
          <aside className="studio-col">
            <div className="card">
              <h3 className="col-title"><IconSpark /> وضعیت انتشار روی سرور</h3>
              <ul className="kv">
                <li><span>گیت‌هاب</span><span dir="ltr">neroma / main</span></li>
                <li><span>لیارا</span><span dir="ltr">neroma (node)</span></li>
                <li><span>فایل تنظیم</span><span dir="ltr">liara.json</span></li>
              </ul>
              <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
                انتشار با پوش به main یا دستور liara deploy انجام می‌شود؛ این دکمه فقط راهنماست.
              </p>
            </div>

            <div className="card">
              <h3 className="col-title"><IconShield /> امنیت و پایش</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={runScan}>اسکن سریع کدها</button>
              {scan && (
                <ul className="kv" style={{ marginTop: 12 }}>
                  {scan.length === 0 ? (
                    <li><span className="ok">موردی پیدا نشد</span></li>
                  ) : (
                    scan.map((s, i) => (
                      <li key={i}><span dir="ltr">{s.file}</span><span className="bad">{s.issue}</span></li>
                    ))
                  )}
                </ul>
              )}
            </div>

            <div className="card">
              <h3 className="col-title">کاربران و سفارش‌ها (CRM)</h3>
              <p className="muted" style={{ fontSize: 12, marginBottom: 8 }}>داده‌ی نمایشی؛ به دیتابیس وصل نیست.</p>
              <ul className="kv">
                {CRM_DEMO.map((c) => (
                  <li key={c.name}>
                    <span>{c.name} · {c.status}</span>
                    <span className="num">{c.orders}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </section>
      )}
    </div>
  );
}
