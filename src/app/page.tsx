import Link from "next/link";
import PromptBox from "@/components/PromptBox";
import Mockup from "@/components/Mockup";
import MiniPreview from "@/components/MiniPreview";
import { templates } from "@/lib/templates";
import { IconChat, IconCheck, IconDashboard, IconEdit, IconSpark, IconX } from "@/components/Icons";

const features = [
  { icon: IconSpark, title: "ساخت سایت از توضیح فارسی", text: "ایده‌ات را به فارسی بنویس. نروما صفحه‌ها و متن اولیه را می‌سازد." },
  { icon: IconEdit, title: "ویرایش کلیکی و بصری", text: "روی هر بخش کلیک کن و همان‌جا تغییرش بده؛ با مصرف کم و بدون دانستن کد." },
  { icon: IconDashboard, title: "پنل مدیریت آماده", text: "بعد از انتشار، مشتری‌ها و پیام‌هایشان در یک پنل ساده جمع می‌شوند." },
  { icon: IconChat, title: "دستیار روزمره", text: "برای کارهای کوچک و سریع از مدل‌های سبک استفاده کن و هزینه را پایین نگه دار." },
];

const steps = [
  { title: "ایده‌ات را بنویس", text: "بگو چه سایتی می‌خواهی، ساده و به زبان خودت." },
  { title: "با کلیک ویرایش کن", text: "متن، رنگ و بخش‌ها را مستقیم روی صفحه تغییر بده." },
  { title: "منتشر کن و مدیریت کن", text: "سایتت را بالا بیاور و مشتری‌ها را از یک پنل ببین." },
];

const faq = [
  { q: "آیا بعداً می‌توانم سایتم را بزرگ‌تر کنم؟", a: "بله. هر وقت صفحه یا بخش جدید لازم داشتی، همان فضای ویرایش را ادامه بده." },
  { q: "آیا سورس‌کد مال خودم است؟", a: "بله، مالکیت ۱۰۰٪ کدی که می‌سازی با خودت است و می‌توانی کامل خروجی بگیری." },
  { q: "نیاز به دانش برنامه‌نویسی دارم؟", a: "نه. اگر کمی کد دیدی، نروما توضیح می‌دهد؛ ولی لازم نیست چیزی بنویسی." },
  { q: "اینماد و درگاه پرداخت را چطور بگیرم؟", a: "در مراحل گرفتن اینماد و درگاه پرداخت راهنمایت می‌کنیم. چک‌لیست و راهنمای کاملش را می‌دهیم و خودت انجامش می‌دهی." },
];

export default function Home() {
  return (
    <>
      <section className="container hero">
        <div>
          <span className="eyebrow">دستیار هوشمند توسعه وب</span>
          <h1 className="h1" style={{ marginTop: 20 }}>
            دستیار حرفه‌ای ساخت، توسعه و مدیریت سایت
          </h1>
          <p className="lead">
            ایده‌ات را بنویس، سایتت را با چند کلیک ویرایش کن و بعد از انتشار، همه‌چیز را از یک پنل مدیریت کن.
          </p>
          <PromptBox />
          <div className="hero-ctas">
            <Link href="/auth" className="btn btn-primary">
              شروع رایگان
            </Link>
            <Link href="/product" className="btn btn-ghost">
              مشاهده امکانات
            </Link>
          </div>
        </div>
        <Mockup />
      </section>

      <section className="container section">
        <div className="grid cols-4">
          {features.map((f) => (
            <article key={f.title} className="card">
              <div className="icon-box">
                <f.icon />
              </div>
              <h3 style={{ fontSize: 18 }}>{f.title}</h3>
              <p className="muted" style={{ marginTop: 10, fontSize: 14, lineHeight: 2 }}>
                {f.text}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="container section compare">
        <h2 className="h2">چرا نروما؟</h2>
        <p className="lead">مقایسه‌ی ساده: ابزارهای معمولی در برابر مسیر کامل نروما.</p>
        <div className="grid cols-2" style={{ marginTop: 32 }}>
          <div className="card">
            <h3>ابزارهای معمولی</h3>
            <ul>
              {["کد خام و بدون ساختار تحویل می‌گیری", "برای هر تغییر کوچک باید دوباره پرامپت بنویسی", "پنل مدیریت و بررسی امنیتی را خودت باید بسازی"].map((t) => (
                <li key={t}>
                  <IconX style={{ color: "#f87171", flexShrink: 0, marginTop: 4 }} />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card" style={{ borderColor: "var(--primary)" }}>
            <h3>مسیر کامل نروما</h3>
            <ul>
              {["از طراحی تا انتشار، در یک مسیر", "ویرایش مستقیم روی صفحه با چند کلیک", "پنل مدیریت مشتری و بررسی امنیتی همراه سایت"].map((t) => (
                <li key={t}>
                  <IconCheck style={{ color: "#22c55e", flexShrink: 0, marginTop: 4 }} />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="container section">
        <h2 className="h2">چطور کار می‌کند؟</h2>
        <ol className="grid cols-3" style={{ marginTop: 32, listStyle: "none" }}>
          {steps.map((s, i) => (
            <li key={s.title} className="card">
              <div className="step-num">{i + 1}</div>
              <h3 style={{ fontSize: 18 }}>{s.title}</h3>
              <p className="muted" style={{ marginTop: 8, fontSize: 14, lineHeight: 2 }}>
                {s.text}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container section">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", flexWrap: "wrap", gap: 16 }}>
          <div>
            <h2 className="h2">نمونه طراحی‌ها</h2>
            <p className="muted" style={{ marginTop: 8 }}>یکی را انتخاب کن و از همان شروع کن.</p>
          </div>
          <Link href="/templates" className="btn btn-ghost btn-sm">
            همه‌ی نمونه‌ها
          </Link>
        </div>
        <div className="grid cols-3" style={{ marginTop: 28 }}>
          {templates.slice(0, 3).map((t) => (
            <article key={t.id} className="card tpl">
              <MiniPreview variant={t.variant} />
              <span className="tag" style={{ marginTop: 14 }}>{t.category}</span>
              <h3>{t.name}</h3>
              <p className="muted" style={{ fontSize: 14 }}>{t.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container section">
        <h2 className="h2">سوالات پرتکرار</h2>
        <div className="faq" style={{ marginTop: 28 }}>
          {faq.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="container section">
        <div className="card" style={{ textAlign: "center", padding: "48px 24px" }}>
          <h2 className="h2">همین حالا اولین سایتت را بساز</h2>
          <p className="lead" style={{ margin: "16px auto 0" }}>ثبت‌نام با شماره موبایل و شروع رایگان.</p>
          <div className="hero-ctas" style={{ justifyContent: "center" }}>
            <Link href="/auth" className="btn btn-primary">شروع رایگان</Link>
          </div>
        </div>
      </section>
    </>
  );
}
