"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import NeromaLogo from "./NeromaLogo";
import { IconClose, IconMenu, IconMoon, IconSun } from "./Icons";

const links = [
  { href: "/product", label: "امکانات" },
  { href: "/templates", label: "نمونه طراحی‌ها" },
  { href: "/pricing", label: "تعرفه‌ها" },
  { href: "/guides", label: "راهنما و اینماد" },
  { href: "/trust", label: "حریم خصوصی" },
];

function ThemeToggle() {
  const [dark, setDark] = useState(true);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("neroma-theme", next ? "dark" : "light");
    } catch {
      // Storage may be blocked; the theme still changes for this visit.
    }
  }

  const label = dark ? "تم روشن" : "تم تیره";
  return (
    <button type="button" onClick={toggle} className="icon-btn" aria-label={label} title={label}>
      {dark ? <IconSun /> : <IconMoon />}
    </button>
  );
}

export default function Header() {
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header">
      <div className="container nav-inner">
        <Link href="/home" className="brand">
          <NeromaLogo size={40} />
          <span>نروما</span>
        </Link>

        <nav className="nav-links" aria-label="منوی اصلی">
          {links.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="nav-actions">
          <ThemeToggle />
          <Link href="/auth" className="btn btn-ghost btn-sm hide-sm">
            ورود
          </Link>
          <Link href="/auth" className="btn btn-primary btn-sm">
            شروع رایگان
          </Link>
          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-label="باز کردن منو"
          >
            {open ? <IconClose /> : <IconMenu />}
          </button>
        </div>
      </div>

      {open && (
        <div className="container">
          <div className="mobile-menu">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)}>
                {l.label}
              </Link>
            ))}
            <Link href="/auth" className="btn btn-ghost" onClick={() => setOpen(false)}>
              ورود
            </Link>
            <Link href="/auth" className="btn btn-primary" onClick={() => setOpen(false)}>
              شروع رایگان
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
