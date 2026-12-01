import Link from "next/link";

const links = [
  { href: "/product", label: "امکانات" },
  { href: "/templates", label: "نمونه طراحی‌ها" },
  { href: "/pricing", label: "تعرفه‌ها" },
  { href: "/trust", label: "حریم خصوصی" },
];

export default function Nav() {
  return (
    <header className="sticky top-0 z-50 px-4 pt-4">
      <nav className="glass mx-auto flex max-w-6xl items-center justify-between rounded-2xl px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-primary to-primary-strong text-white">
            N
          </span>
          نروما
        </Link>

        <ul className="hidden items-center gap-8 text-sm text-muted md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="transition hover:text-foreground">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <Link
          href="/auth"
          className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-white shadow-[0_0_24px_-4px_rgba(37,99,235,0.8)] transition hover:bg-primary-strong"
        >
          شروع رایگان ↖
        </Link>
      </nav>
    </header>
  );
}
