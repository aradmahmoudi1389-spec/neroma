"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import NeromaLogo from "@/components/NeromaLogo";
import { IcChat, IcGrid, IcLayers, IcMenu, IcPlug, IcReceipt, IcUser } from "./ui";

const items = [
  { href: "/studio", label: "استودیو", icon: IcLayers },
  { href: "/studio/chat", label: "چت روزمره", icon: IcChat },
  { href: "/studio/crm", label: "پروژه‌ها و CRM", icon: IcGrid },
  { href: "/studio/connections", label: "گیت‌هاب و سرور", icon: IcPlug },
  { href: "/studio/billing", label: "کیف پول و مصرف", icon: IcReceipt },
  { href: "/studio/account", label: "حساب و پشتیبانی", icon: IcUser },
];

/** Right-side navigation. The studio layout is RTL, so the first flex child sits on the right. */
export default function StudioNav() {
  const path = usePathname();
  const [open, setOpen] = useState(true);

  return (
    <aside className={`snav ${open ? "" : "closed"}`} aria-label="منوی استودیو">
      <div className="snav-top">
        <NeromaLogo size={40} />
        <button
          type="button"
          className="snav-toggle"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "جمع کردن منو" : "باز کردن منو"}
          aria-expanded={open}
        >
          <IcMenu />
        </button>
      </div>
      <nav>
        <ul>
          {items.map((it) => {
            const on = it.href === "/studio" ? path === "/studio" : path?.startsWith(it.href);
            return (
              <li key={it.href}>
                <Link href={it.href} className={on ? "on" : ""} title={it.label} aria-current={on ? "page" : undefined}>
                  <it.icon />
                  <span>{it.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
