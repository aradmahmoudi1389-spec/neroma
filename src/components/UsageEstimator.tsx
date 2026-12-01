"use client";

import { useState } from "react";

const fa = new Intl.NumberFormat("fa-IR");

export default function UsageEstimator() {
  const [pages, setPages] = useState(5);
  // Rough estimate: about 40 requests per page for building and edits.
  const requests = pages * 40;
  const plan = requests <= 100 ? "شروع رایگان" : requests <= 600 ? "پلاس روزمره" : "حرفه‌ای Pro";

  return (
    <div className="card">
      <h3 style={{ fontSize: 18 }}>برآورد تقریبی مصرف</h3>
      <p className="muted" style={{ marginTop: 8, fontSize: 14 }}>تعداد صفحه‌های سایتت را انتخاب کن تا یک تخمین ساده ببینی.</p>

      <div className="usage-row">
        <label htmlFor="pages">تعداد صفحه</label>
        <span className="num" style={{ color: "var(--ice)", fontWeight: 700 }}>{fa.format(pages)}</span>
      </div>
      <input
        id="pages"
        type="range"
        min={1}
        max={30}
        value={pages}
        onChange={(e) => setPages(Number(e.target.value))}
        className="range"
      />

      <p className="result">
        حدود <b>{fa.format(requests)}</b> درخواست در ماه؛ پلن پیشنهادی: <b style={{ color: "var(--ice)" }}>{plan}</b>
      </p>
      <p className="muted" style={{ marginTop: 4, fontSize: 12 }}>این عدد فقط یک برآورد تقریبی است و مصرف واقعی بسته به کار متفاوت است.</p>
    </div>
  );
}
