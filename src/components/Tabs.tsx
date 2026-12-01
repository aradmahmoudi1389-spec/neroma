"use client";

import { useState } from "react";

type Tab = { id: string; label: string; title: string; body: string; points: string[] };

export default function Tabs({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(tabs[0].id);
  const current = tabs.find((t) => t.id === active) ?? tabs[0];

  return (
    <div>
      <div className="tabs-bar" role="tablist" aria-label="بخش‌های امکانات">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === active}
            className="tab"
            onClick={() => setActive(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="card tab-panel" style={{ padding: 32 }}>
        <h2 className="h2" style={{ fontSize: 24 }}>{current.title}</h2>
        <p className="muted" style={{ marginTop: 14, lineHeight: 2 }}>{current.body}</p>
        <ul className="check-list">
          {current.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
