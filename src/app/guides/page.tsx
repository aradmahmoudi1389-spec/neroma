import Link from "next/link";
import { IconShield } from "@/components/Icons";

export const metadata = { title: "راهنما و اینماد | نروما" };

const steps = [
  { title: "آماده‌سازی مدارک", text: "مدارک هویتی و اطلاعات کسب‌وکارت را آماده کن. چک‌لیست کامل را در ادامه می‌بینی." },
  { title: "ثبت درخواست اینماد", text: "درخواست را در سامانه‌ی رسمی اینماد ثبت کن و منتظر بررسی بمان." },
  { title: "انتخاب درگاه پرداخت", text: "یک درگاه پرداخت معتبر انتخاب کن و مدارک لازمش را آماده کن." },
  { title: "اتصال به سایت", text: "بعد از تأیید، اطلاعات درگاه و نماد را در بخش تنظیمات سایتت وارد کن." },
];

const security = [
  "رمز و کلیدهای API را هیچ‌جا داخل متن یا عکس منتشر نکن.",
  "از رمز قوی و یکتا برای پنل مدیریت استفاده کن.",
  "فقط به درگاه‌ها و سامانه‌های رسمی مراجعه کن.",
];

export default function Guides() {
  return (
    <section className="container page-head section" style={{ paddingTop: 48 }}>
      <h1 className="h1">راهنمای اینماد و درگاه پرداخت</h1>
      <p className="lead">
        مراحل گرفتن اینماد و درگاه پرداخت را قدم‌به‌قدم می‌بینی. چک‌لیست و راهنمای کامل را می‌دهیم و انجامش با خودتِ؛ ما کنارت هستیم.
      </p>

      <ol className="grid cols-2" style={{ marginTop: 40, listStyle: "none" }}>
        {steps.map((s, i) => (
          <li key={s.title} className="card">
            <div className="step-num">{i + 1}</div>
            <h2 style={{ fontSize: 18 }}>{s.title}</h2>
            <p className="muted" style={{ marginTop: 8, fontSize: 14, lineHeight: 2 }}>{s.text}</p>
          </li>
        ))}
      </ol>

      <div className="card" style={{ marginTop: 32 }}>
        <div className="icon-box"><IconShield /></div>
        <h2 style={{ fontSize: 20 }}>نکات امنیتی</h2>
        <ul className="check-list">
          {security.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>

      <p className="muted" style={{ marginTop: 32, fontSize: 14 }}>
        سوال داری؟ از <Link href="/trust" style={{ color: "var(--ice)" }}>حریم خصوصی</Link> شروع کن.
      </p>
    </section>
  );
}
