"use client";

import { useEffect, useState } from "react";
import { Chat, askAI, type Msg } from "@/components/studio/Studio";
import { IcPlus, IcTrash } from "@/components/studio/ui";

type Conv = { id: string; title: string; messages: Msg[] };

const KEY = "neroma-chat-history";
const MODELS = [
  { id: "claude-haiku-5-5", label: "سریع و کم‌مصرف" },
  { id: "claude-sonnet-5-5", label: "حرفه‌ای‌تر" },
];

export default function ChatPage() {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [model, setModel] = useState(MODELS[0].id);
  const [loaded, setLoaded] = useState(false);

  // Conversations live in this browser only (localStorage). Nothing is sent to a server for storage.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setConvs(JSON.parse(raw) as Conv[]);
    } catch {
      // Corrupt or blocked storage: start with an empty history.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(convs.slice(0, 50)));
    } catch {
      // Storage full or blocked; history stays in memory for this visit.
    }
  }, [convs, loaded]);

  const active = convs.find((c) => c.id === activeId);

  async function send(text: string) {
    const id = activeId ?? `c${Date.now()}`;
    const list: Msg[] = [...(active?.messages ?? []), { role: "user", content: text }];

    if (!activeId) {
      setActiveId(id);
      setConvs((c) => [{ id, title: text.slice(0, 30), messages: list }, ...c]);
    } else {
      setConvs((c) => c.map((x) => (x.id === id ? { ...x, messages: list } : x)));
    }

    setBusy(true);
    try {
      const reply = await askAI({ kind: "chat", model, skills: [], messages: list });
      setConvs((c) => c.map((x) => (x.id === id ? { ...x, messages: [...list, { role: "assistant", content: reply }] } : x)));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "نامشخص";
      setConvs((c) => c.map((x) => (x.id === id ? { ...x, messages: [...list, { role: "assistant", content: `خطا: ${msg}` }] } : x)));
    } finally {
      setBusy(false);
    }
  }

  function removeConv(id: string) {
    setConvs((c) => c.filter((x) => x.id !== id));
    if (activeId === id) setActiveId(null);
  }

  return (
    <div className="chat-mode">
      <aside className="card sessions">
        <button type="button" className="btn btn-primary btn-sm btn-block" onClick={() => setActiveId(null)}>
          <IcPlus /> گفتگوی جدید
        </button>
        <p className="label">تاریخچه</p>
        <ul className="tree">
          {convs.length === 0 && <li className="muted small">هنوز گفتگویی نداری.</li>}
          {convs.map((c) => (
            <li key={c.id} className="inline-row" style={{ flexWrap: "nowrap" }}>
              <button type="button" className={`tree-item ${c.id === activeId ? "on" : ""}`} onClick={() => setActiveId(c.id)} style={{ flex: 1 }}>
                {c.title}
              </button>
              <button type="button" className="icon-btn" aria-label="حذف گفتگو" onClick={() => removeConv(c.id)} style={{ width: 30, height: 30 }}>
                <IcTrash />
              </button>
            </li>
          ))}
        </ul>
        <p className="muted small">تاریخچه فقط در همین مرورگر ذخیره می‌شود.</p>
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
          messages={active?.messages ?? []}
          busy={busy}
          draft={draft}
          setDraft={setDraft}
          onSend={send}
          onFile={(t, n) => send(`فایل ${n}:\n${t}`)}
          placeholder="هر سوالی داری بپرس..."
          empty="با مدل‌های سبک گفتگو کن. می‌توانی یک فایل متنی هم پیوست کنی."
        />
      </div>
    </div>
  );
}
