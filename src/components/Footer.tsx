import Link from "next/link";
import NeromaLogo from "./NeromaLogo";

const cols = [
  {
    title: "دربارهٔ نروما",
    items: [{ href: "/product", label: "امکانات" }, { href: "/templates", label: "نمونه طراحی‌ها" }],
  },
  {
    title: "دسترسی سریع",
    items: [{ href: "/pricing", label: "تعرفه‌ها" }, { href: "/auth", label: "ورود و ثبت‌نام" }],
  },
  {
    title: "قوانین و راهنما",
    items: [{ href: "/trust", label: "حریم خصوصی" }, { href: "/guides", label: "راهنمای اینماد و درگاه" }],
  },
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="brand">
              <NeromaLogo size={34} />
              <span>نروما</span>
            </div>
            <p className="muted" style={{ marginTop: 12, fontSize: 14, lineHeight: 2 }}>
              دستیار ساخت، ویرایش و مدیریت سایت با هوش مصنوعی؛ ساده و بدون نیاز به دانش فنی.
            </p>
          </div>

          {cols.map((c) => (
            <div key={c.title}>
              <p className="footer-title">{c.title}</p>
              <ul className="footer-list">
                {c.items.map((i) => (
                  <li key={i.href}>
                    <Link href={i.href}>{i.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <p className="footer-title">نمادها و پشتیبانی</p>
            <div className="seal-box" aria-label="جایگاه اینماد">
              جایگاه اینماد
            </div>
            <p className="muted" style={{ marginTop: 14, fontSize: 13 }}>
              نشان پرداخت امن و راه‌های پشتیبانی به‌زودی همین‌جا قرار می‌گیرد.
            </p>
          </div>
        </div>

        <div className="footer-bottom">© نروما. همه حقوق محفوظ است.</div>
      </div>
    </footer>
  );
}
