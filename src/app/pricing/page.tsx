import Link from "next/link";
import UsageEstimator from "@/components/UsageEstimator";

export const metadata = { title: "تعرفه‌ها | نروما" };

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
  { q: "اگر مصرفم بیشتر شد چه می‌شود؟", a: "قبل از رسیدن به سقف، خبرت می‌کنیم و می‌توانی پلن را عوض کنی." },
  { q: "پرداخت چطور انجام می‌شود؟", a: "پرداخت به‌صورت ریالی و از طریق درگاه پرداخت انجام می‌شود." },
  { q: "می‌توانم هر زمان لغو کنم؟", a: "بله، هر وقت خواستی اشتراکت را متوقف کن." },
];

export default function Pricing() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-16">
      <h1 className="text-3xl font-extrabold sm:text-4xl">تعرفه‌ها</h1>
      <p className="mb-10 mt-3 text-muted">سه پلن شفاف؛ قیمت‌ها به تومان و ماهانه است.</p>

      <div className="grid gap-5 md:grid-cols-3">
        {plans.map((p) => (
          <article
            key={p.name}
            className={`rounded-2xl border p-6 ${
              p.highlight ? "border-primary bg-card shadow-[0_0_40px_-10px_rgba(37,99,235,0.7)]" : "border-white/10 bg-card"
            }`}
          >
            <h2 className="text-lg font-bold">{p.name}</h2>
            <p className="mt-1 text-xs text-muted">{p.note}</p>
            <p className="mt-5">
              <span className="text-3xl font-extrabold">{p.price}</span>
              <span className="mr-1 text-sm text-muted">تومان / ماه</span>
            </p>
            <ul className="mt-5 space-y-2 text-sm">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <span className="text-ice">✓</span>
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href="/auth"
              className={`mt-6 block rounded-full py-2.5 text-center text-sm transition ${
                p.highlight ? "bg-primary text-white hover:bg-primary-strong" : "border border-white/15 hover:bg-white/5"
              }`}
            >
              انتخاب پلن
            </Link>
          </article>
        ))}
      </div>

      <div className="mt-10">
        <UsageEstimator />
      </div>

      <h2 className="mb-5 mt-16 text-2xl font-bold">سوالات پرتکرار</h2>
      <div className="space-y-3">
        {faq.map((f) => (
          <details key={f.q} className="group rounded-xl border border-white/10 bg-card p-4">
            <summary className="cursor-pointer list-none font-medium">{f.q}</summary>
            <p className="mt-3 text-sm leading-7 text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
