"use client";

import { useState } from "react";
import { Chat, askAI, type Msg } from "@/components/studio/Studio";
import { IcPlus, IcTrash } from "@/components/studio/ui";
import { getLocal, setLocal, useLocal } from "@/lib/client-state";

type Conv = { id: string; title: string; messages: Msg[] };

const KEY = "neroma-chat-history";
const MODELS = [
  { id: "claude-haiku-5-5", label: "سریع و کم‌مصرف" },
  { id: "claude-sonnet-5-5", label: "حرفه‌ای‌تر" },
];

function parseConvs(raw: string | null): Conv[] {
  if (!raw) return [];
  try {
    return JSON.parse(raw) as Conv[];
  } catch {
    return [];
  }
}

/** Read-modify-write on storage, so async replies never overwrite newer state. */
function updateConvs(fn: (list: Conv[]) => Conv[]) {
  setLocal(KEY, JSON.stringify(fn(parseConvs(getLocal(KEY))).slice(0, 50)));
}

/** New conversation id. Kept outside the component so render never calls an impure function. */
function newConvId(): string {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export default function ChatPage() {
  // Conversations live in this browser only (localStorage). Nothing is sent to a server for storage.
  const convs = parseConvs(useLocal(KEY));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [model, setModel] = useState(MODELS[0].id);

  const active = convs.find((c) => c.id === activeId);

  async function send(text: string) {
    const id = activeId ?? newConvId();
    const list: Msg[] = [...(active?.messages ?? []), { role: "user", content: text }];

    if (!activeId) {
      setActiveId(id);
      updateConvs((c) => [{ id, title: text.slice(0, 30), messages: list }, ...c]);
    } else {
      updateConvs((c) => c.map((x) => (x.id === id ? { ...x, messages: list } : x)));
    }

    setBusy(true);
    try {
      const reply = await askAI({ kind: "chat", model, skills: [], messages: list });
      updateConvs((c) => c.map((x) => (x.id === id ? { ...x, messages: [...list, { role: "assistant", content: reply }] } : x)));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "نامشخص";
      updateConvs((c) => c.map((x) => (x.id === id ? { ...x, messages: [...list, { role: "assistant", content: `خطا: ${msg}` }] } : x)));
    } finally {
      setBusy(false);
    }
  }

  function removeConv(id: string) {
    updateConvs((c) => c.filter((x) => x.id !== id));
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
