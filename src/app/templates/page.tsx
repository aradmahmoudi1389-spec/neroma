import Link from "next/link";

export const metadata = { title: "نمونه طراحی‌ها | نروما" };

const styles = [
  { name: "مینیمال", desc: "فضای سفید زیاد و تایپوگرافی تمیز برای معرفی ساده‌ی کسب‌وکار.", from: "from-slate-200/20", to: "to-slate-500/10" },
  { name: "تیره و مدرن", desc: "پس‌زمینه تیره با رنگ‌های درخشان؛ مناسب محصولات فناوری.", from: "from-primary/40", to: "to-ice/10" },
  { name: "رنگی و پرانرژی", desc: "ترکیب رنگ‌های زنده و فرم‌های گرد برای برندهای جوان.", from: "from-fuchsia-500/30", to: "to-amber-400/10" },
  { name: "رسمی و سازمانی", desc: "چیدمان منظم و رنگ‌های آرام برای شرکت‌ها و مشاوره‌ها.", from: "from-emerald-500/25", to: "to-slate-500/10" },
];

export default function Templates() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-16">
      <h1 className="text-3xl font-extrabold sm:text-4xl">نمونه طراحی‌ها</h1>
      <p className="mb-10 mt-3 text-muted">چهار استایل متفاوت؛ یکی را انتخاب کن و از همان شروع کن.</p>
      <div className="grid gap-5 sm:grid-cols-2">
        {styles.map((s) => (
          <article key={s.name} className="overflow-hidden rounded-2xl border border-white/10 bg-card">
            <div className={`h-44 bg-gradient-to-br ${s.from} ${s.to} p-4`}>
              <div className="h-full rounded-lg border border-white/10 bg-black/20 p-3">
                <div className="h-2 w-1/3 rounded bg-white/30" />
                <div className="mt-3 h-2 w-2/3 rounded bg-white/15" />
                <div className="mt-2 h-2 w-1/2 rounded bg-white/10" />
                <div className="mt-6 h-6 w-20 rounded-full bg-white/25" />
              </div>
            </div>
            <div className="p-5">
              <h2 className="text-lg font-bold">{s.name}</h2>
              <p className="mt-2 text-sm leading-7 text-muted">{s.desc}</p>
              <Link
                href="/auth"
                className="mt-4 inline-block rounded-full bg-primary px-5 py-2 text-sm text-white transition hover:bg-primary-strong"
              >
                شروع با این استایل
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
