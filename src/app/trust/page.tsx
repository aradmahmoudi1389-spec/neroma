export const metadata = { title: "حریم خصوصی و اعتماد | نروما" };

const items = [
  { title: "محرمانگی کدها", text: "کدها و ایده‌های تو فقط برای خودت است و برای آموزش یا نمایش به دیگران استفاده نمی‌شود." },
  { title: "مالکیت ۱۰۰٪ سورس‌کد", text: "هر چیزی که می‌سازی مال توست و هر زمان بخواهی می‌توانی کامل خروجی بگیری." },
  { title: "حذف خودکار فایل‌های موقت", text: "فایل‌های موقتی که هنگام کار ساخته می‌شوند به‌صورت خودکار پاک می‌شوند." },
  { title: "شفافیت مصرف", text: "همیشه می‌بینی چقدر مصرف کرده‌ای و چقدر باقی مانده؛ بدون هزینه‌ی پنهان." },
];

export default function Trust() {
  return (
    <section className="mx-auto max-w-4xl px-4 pt-16">
      <h1 className="text-3xl font-extrabold sm:text-4xl">حریم خصوصی و اعتماد</h1>
      <p className="mb-10 mt-3 text-muted">چهار تعهد ساده و روشن به تو.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((i, idx) => (
          <article key={i.title} className="rounded-2xl border border-white/10 bg-card p-6">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/15 text-sm font-bold text-ice">
              {idx + 1}
            </span>
            <h2 className="mt-4 text-lg font-bold">{i.title}</h2>
            <p className="mt-2 text-sm leading-7 text-muted">{i.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
