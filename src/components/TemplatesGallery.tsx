"use client";

import Link from "next/link";
import { useState } from "react";
import MiniPreview from "./MiniPreview";
import { categories, templates } from "@/lib/templates";

export default function TemplatesGallery() {
  const [cat, setCat] = useState("همه");
  const list = cat === "همه" ? templates : templates.filter((t) => t.category === cat);

  return (
    <>
      <div className="tabs-bar" role="tablist" aria-label="دسته‌بندی نمونه‌ها">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={c === cat}
            className="tab"
            onClick={() => setCat(c)}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid cols-3 gallery">
        {list.map((t) => (
          <article key={t.id} className="card tpl">
            <MiniPreview variant={t.variant} />
            <span className="tag" style={{ marginTop: 14 }}>
              {t.category}
            </span>
            <h3>{t.name}</h3>
            <p className="muted" style={{ fontSize: 14 }}>
              {t.desc}
            </p>
            <Link href="/auth" className="btn btn-primary btn-sm">
              شروع با این استایل
            </Link>
          </article>
        ))}
      </div>
    </>
  );
}
