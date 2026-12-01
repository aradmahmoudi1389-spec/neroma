import Link from "next/link";
import UsageEstimator from "@/components/UsageEstimator";
import { IconCheck } from "@/components/Icons";

export const metadata = { title: "تعرفه‌ها | نروما" };

// Prices are placeholders until the final tariff is confirmed.
const plans = [
  {
    name: "شروع رایگان",
    price: "۰",
    note: "برای امتحان کردن",
    features: ["ساخت یک پروژه", "۱۰۰ درخواست در ماه", "پیش‌نمایش زنده"],
    highlight: false,
  },
  {
    name: "پلاس روزمره",
    price: "۴۹۰٬۰۰۰",
    note: "برای استفاده‌ی هر روز",
    features: ["پروژه‌های بیشتر", "۶۰۰ درخواست در ماه", "ویرایش کلیکی کامل", "پنل مدیریت مشتریان"],
    highlight: true,
  },
  {
    name: "حرفه‌ای Pro",
    price: "۱٬۴۹۰٬۰۰۰",
    note: "برای کار جدی و تیمی",
    features: ["پروژه‌های نامحدود", "سقف مصرف بالاتر", "دسترسی به همه‌ی مدل‌ها", "پشتیبانی اولویت‌دار"],
    highlight: false,
  },
];

const faq = [
  { q: "آیا سورس‌کد سایت مال خودم است؟", a: "بله، مالکیت کامل کدی که می‌سازی با خودت است." },
  { q: "اگر مصرفم بیشتر شد چه می‌شود؟", a: "قبل از رسیدن به سقف خبرت می‌کنیم و می‌توانی پلن را عوض کنی." },
  { q: "پرداخت چطور انجام می‌شود؟", a: "پرداخت ریالی و از طریق درگاه پرداخت انجام می‌شود." },
  { q: "می‌توانم هر زمان لغو کنم؟", a: "بله، هر وقت خواستی اشتراکت را متوقف کن." },
];

export default function Pricing() {
  return (
    <section className="container page-head section" style={{ paddingTop: 48 }}>
      <h1 className="h1">تعرفه‌ها</h1>
      <p className="lead">سه پلن شفاف؛ قیمت‌ها به تومان و ماهانه است.</p>

      <div className="grid cols-3" style={{ marginTop: 40 }}>
        {plans.map((p) => (
          <article key={p.name} className={`card plan ${p.highlight ? "highlight" : ""}`}>
            <h2 style={{ fontSize: 20 }}>{p.name}</h2>
            <p className="muted" style={{ fontSize: 13 }}>{p.note}</p>
            <p className="price">
              {p.price}
              <small>تومان / ماه</small>
            </p>
            <ul className="features">
              {p.features.map((f) => (
                <li key={f} style={{ display: "flex", gap: 8 }}>
                  <IconCheck style={{ color: "var(--ice)", flexShrink: 0, marginTop: 4 }} />
                  {f}
                </li>
              ))}
            </ul>
            <Link href="/auth" className={`btn ${p.highlight ? "btn-primary" : "btn-ghost"}`}>
              انتخاب پلن
            </Link>
          </article>
        ))}
      </div>

      <div style={{ marginTop: 40 }}>
        <UsageEstimator />
      </div>

      <h2 className="h2" style={{ marginTop: 72, fontSize: 26 }}>سوالات پرتکرار</h2>
      <div className="faq" style={{ marginTop: 24 }}>
        {faq.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
