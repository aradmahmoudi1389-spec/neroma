"use client";

import { useState } from "react";

const fa = new Intl.NumberFormat("fa-IR");

export default function UsageEstimator() {
  const [pages, setPages] = useState(5);
  // Rough illustration only: ~40 requests per page for build + edits.
  const requests = pages * 40;
  const plan = requests <= 100 ? "شروع رایگان" : requests <= 600 ? "پلاس روزمره" : "حرفه‌ای Pro";

  return (
    <div className="rounded-2xl border border-white/10 bg-card p-6">
      <h3 className="text-lg font-bold">برآورد تقریبی مصرف</h3>
      <p className="mt-2 text-sm text-muted">تعداد صفحه‌های سایتت را انتخاب کن تا یک تخمین ساده ببینی.</p>
      <label htmlFor="pages" className="mt-5 flex items-center justify-between text-sm">
        <span>تعداد صفحه</span>
        <span className="font-bold text-ice">{fa.format(pages)}</span>
      </label>
      <input
        id="pages"
        type="range"
        min={1}
        max={30}
        value={pages}
        onChange={(e) => setPages(Number(e.target.value))}
        className="mt-2 w-full accent-[#2563eb]"
      />
      <p className="mt-4 text-sm leading-7">
        حدود <b>{fa.format(requests)}</b> درخواست در ماه؛ پلن پیشنهادی: <b className="text-ice">{plan}</b>
      </p>
      <p className="mt-1 text-xs text-muted">این عدد فقط یک برآورد تقریبی است و مصرف واقعی بسته به کارت متفاوت است.</p>
    </div>
  );
}
