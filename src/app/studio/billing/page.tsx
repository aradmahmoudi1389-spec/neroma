"use client";

import { useState } from "react";

const PACKS = [
  { amount: "۵۰٬۰۰۰", credit: "نمونه" },
  { amount: "۲۰۰٬۰۰۰", credit: "نمونه" },
  { amount: "۵۰۰٬۰۰۰", credit: "نمونه" },
];

// Sample usage rows. Real usage is not recorded yet.
const USAGE = [
  { date: "۱۴۰۵/۰۹/۱۰", model: "claude-haiku-5-5", input: "۱۲۰۰", output: "۴۵۰", cost: "۱۲۰" },
  { date: "۱۴۰۵/۰۹/۱۱", model: "claude-sonnet-5-5", input: "۵۸۰۰", output: "۲۱۰۰", cost: "۹۸۰" },
  { date: "۱۴۰۵/۰۹/۱۳", model: "claude-haiku-5-5", input: "۳۰۰", output: "۹۰", cost: "۳۰" },
];

export default function BillingPage() {
  const [range, setRange] = useState<"7" | "30">("30");

  return (
    <div className="page">
      <div>
        <h1 className="page-title">کیف پول و گزارش مصرف</h1>
        <p className="page-sub">موجودی، شارژ و مصرف هر درخواست را این‌جا می‌بینی.</p>
      </div>

      <section className="panel">
        <p className="muted small">موجودی فعلی</p>
        <p className="stat num" style={{ marginTop: 6 }}>۰ تومان</p>
        <p className="hint" style={{ marginTop: 6 }}>موجودی نمایشی است و به حساب واقعی وصل نیست.</p>
      </section>

      <section className="panel">
        <h2>شارژ سریع</h2>
        <div className="pack-list">
          {PACKS.map((p) => (
            <div key={p.amount} className="pack">
              <strong className="num">{p.amount} تومان</strong>
              <span className="hint">{p.credit}</span>
              <button type="button" className="btn btn-primary btn-sm" disabled>
                به‌زودی
              </button>
            </div>
          ))}
        </div>
        <p className="hint" style={{ marginTop: 10 }}>شارژ با درگاه پرداخت انجام می‌شود؛ درگاه هنوز وصل نشده است.</p>
      </section>

      <section className="panel">
        <div className="inline-row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>گزارش مصرف</h2>
          <div className="seg-tabs" role="tablist" aria-label="بازه">
            <button type="button" role="tab" aria-selected={range === "7"} className={`tab ${range === "7" ? "on" : ""}`} onClick={() => setRange("7")}>۷ روز</button>
            <button type="button" role="tab" aria-selected={range === "30"} className={`tab ${range === "30" ? "on" : ""}`} onClick={() => setRange("30")}>۳۰ روز</button>
          </div>
        </div>
        <p className="hint" style={{ marginBottom: 8 }}>داده‌ی نمایشی است.</p>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>تاریخ</th><th>مدل</th><th>توکن ورودی</th><th>توکن خروجی</th><th>هزینه (تومان)</th></tr>
            </thead>
            <tbody>
              {USAGE.map((u, i) => (
                <tr key={i}>
                  <td>{u.date}</td>
                  <td dir="ltr">{u.model}</td>
                  <td className="num">{u.input}</td>
                  <td className="num">{u.output}</td>
                  <td className="num">{u.cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
