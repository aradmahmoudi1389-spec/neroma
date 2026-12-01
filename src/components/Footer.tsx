import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-white/10 px-4 py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 text-sm text-muted sm:flex-row">
        <p>© نروما. همه حقوق محفوظ است.</p>
        <div className="flex gap-6">
          <Link href="/trust" className="hover:text-foreground">حریم خصوصی</Link>
          <Link href="/pricing" className="hover:text-foreground">تعرفه‌ها</Link>
          <Link href="/product" className="hover:text-foreground">امکانات</Link>
        </div>
        <div
          aria-label="جایگاه نماد اعتماد"
          className="grid h-16 w-16 place-items-center rounded-xl border border-dashed border-white/20 text-xs"
        >
          اینماد
        </div>
      </div>
    </footer>
  );
}
