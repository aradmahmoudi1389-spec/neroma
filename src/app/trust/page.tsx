import { IconCheck, IconShield, IconSpark, IconX } from "@/components/Icons";

export const metadata = { title: "حریم خصوصی و اعتماد | نروما" };

const items = [
  { icon: IconShield, title: "محرمانگی کدها", text: "کدها و ایده‌های تو فقط برای خودت است و برای آموزش یا نمایش به دیگران استفاده نمی‌شود." },
  { icon: IconCheck, title: "مالکیت ۱۰۰٪ سورس‌کد", text: "هر چیزی که می‌سازی مال توست و هر زمان بخواهی می‌توانی کامل خروجی بگیری." },
  { icon: IconX, title: "حذف خودکار فایل‌های موقت", text: "فایل‌های موقتی که هنگام کار ساخته می‌شوند به‌صورت خودکار پاک می‌شوند." },
  { icon: IconSpark, title: "شفافیت مصرف", text: "همیشه می‌بینی چقدر مصرف کرده‌ای و چقدر باقی مانده؛ بدون هزینه‌ی پنهان." },
];

export default function Trust() {
  return (
    <section className="container page-head section" style={{ paddingTop: 48 }}>
      <h1 className="h1">حریم خصوصی و اعتماد</h1>
      <p className="lead">چهار تعهد ساده و روشن به تو.</p>
      <div className="grid cols-2" style={{ marginTop: 40 }}>
        {items.map((i) => (
          <article key={i.title} className="card">
            <div className="icon-box"><i.icon /></div>
            <h2 style={{ fontSize: 18 }}>{i.title}</h2>
            <p className="muted" style={{ marginTop: 10, fontSize: 14, lineHeight: 2 }}>{i.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
