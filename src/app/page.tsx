import Link from "next/link";
import Hero3D from "@/components/Hero3D";

const cards = [
  {
    icon: "AI",
    title: "چت با مدل‌های برتر",
    text: "با چند مدل هوش مصنوعی گفتگو کن و ایده‌ات را به سایت تبدیل کن.",
  },
  {
    icon: "↖",
    title: "ویرایش کلیکی سایت",
    text: "روی هر بخش از سایت کلیک کن و محتوا را همان‌جا تغییر بده.",
  },
  {
    icon: "▦",
    title: "پنل مدیریت مشتریان",
    text: "مشتری‌ها و پیام‌هایشان را در یک پنل ساده ببین و مدیریت کن.",
  },
];

const steps = [
  { n: "۱", title: "ایده‌ات را بنویس", text: "بگو چه سایتی می‌خواهی؛ ساده و به زبان خودت." },
  { n: "۲", title: "با چند کلیک ویرایش کن", text: "متن، رنگ و بخش‌ها را مستقیم روی صفحه تغییر بده." },
  { n: "۳", title: "منتشر کن و مدیریت کن", text: "سایتت را بالا بیاور و همه‌چیز را از یک پنل ببین." },
];

export default function Home() {
  return (
    <>
      <section className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-16 lg:grid-cols-2 lg:pt-24">
        <div>
          <span className="inline-block rounded-full border border-primary/40 bg-primary/10 px-4 py-1.5 text-xs text-ice">
            دستیار هوشمند توسعه وب
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.35] sm:text-5xl">
            دستیار حرفه‌ای ساخت و توسعه سایت
          </h1>
          <p className="mt-5 max-w-lg text-base leading-8 text-muted">
            با نروما، به‌سادگی و بدون نیاز به دانش پیچیده، وب‌سایت خودت را بساز، با چند کلیک
            به‌صورت بصری ویرایش کن و همه‌چیز را در یک فضای کاری یکپارچه مدیریت کن.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/auth"
              className="rounded-full bg-primary px-6 py-3 text-sm font-medium text-white shadow-[0_0_28px_-4px_rgba(37,99,235,0.8)] transition hover:bg-primary-strong"
            >
              شروع رایگان
            </Link>
            <Link
              href="/product"
              className="rounded-full border border-white/15 px-6 py-3 text-sm text-foreground transition hover:bg-white/5"
            >
              دیدن امکانات
            </Link>
          </div>
        </div>
        <Hero3D />
      </section>

      <section className="mx-auto mt-16 grid max-w-6xl gap-4 px-4 md:grid-cols-3">
        {cards.map((c) => (
          <article
            key={c.title}
            className="relative overflow-hidden rounded-2xl border border-white/10 bg-card p-6"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-ice/40 to-transparent" />
            <div className="mb-5 grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-sm font-bold text-ice">
              {c.icon}
            </div>
            <h3 className="text-lg font-bold">{c.title}</h3>
            <p className="mt-2 text-sm leading-7 text-muted">{c.text}</p>
          </article>
        ))}
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4">
        <h2 className="text-2xl font-bold sm:text-3xl">چطور کار می‌کند؟</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {steps.map((s) => (
            <li key={s.n} className="rounded-2xl border border-white/10 bg-card p-6">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-primary text-sm font-bold text-white">
                {s.n}
              </span>
              <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-7 text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
