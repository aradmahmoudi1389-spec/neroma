"use client";

import { useState } from "react";

type Tab = { id: string; label: string; title: string; body: string; points: string[] };

export default function Tabs({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(tabs[0].id);
  const current = tabs.find((t) => t.id === active) ?? tabs[0];

  return (
    <div>
      <div role="tablist" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === active}
            onClick={() => setActive(t.id)}
            className={`rounded-full px-5 py-2 text-sm transition ${
              t.id === active
                ? "bg-primary text-white"
                : "border border-white/10 text-muted hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-6 rounded-2xl border border-white/10 bg-card p-6 sm:p-8">
        <h3 className="text-xl font-bold">{current.title}</h3>
        <p className="mt-3 leading-8 text-muted">{current.body}</p>
        <ul className="mt-5 space-y-2 text-sm">
          {current.points.map((p) => (
            <li key={p} className="flex items-start gap-2">
              <span className="mt-1 text-ice">●</span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
