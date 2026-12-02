"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { IcChat, IcGrid, IcLayers, IcPlug, IcReceipt, IcTicket } from "./ui";

const MAIN = [
  { href: "/studio", label: "استودیو کدنویسی", icon: IcLayers },
  { href: "/studio/chat", label: "چت روزمره", icon: IcChat },
  { href: "/studio/crm", label: "پروژه‌ها و CRM", icon: IcGrid },
  { href: "/studio/connections", label: "گیت‌هاب و سرور", icon: IcPlug },
  { href: "/studio/billing", label: "کیف پول و مصرف", icon: IcReceipt },
];

export const MSG_KEY = "neroma-msg-count";

/** Right sidebar: project card, main navigation, support and account pinned at the bottom. */
export default function StudioNav() {
  const path = usePathname() ?? "";
  const [count, setCount] = useState(0);

  useEffect(() => {
    try {
      setCount(Number(localStorage.getItem(MSG_KEY) ?? 0) || 0);
    } catch {
      // Storage blocked: the counter stays at zero.
    }
  }, [path]);

  const isOn = (href: string) => (href === "/studio" ? path === "/studio" : path.startsWith(href));

  return (
    <aside className="snav" aria-label="منوی استودیو">
      <div className="proj-card">
        <p className="proj-name">پروژه بی‌نام</p>
        <p className="muted small">فضای کاری: کدنویسی</p>
        <div className="mini-stats">
          <div className="mini-box">
            <span className="muted small">وضعیت</span>
            <strong className="ok-text small">● فعال</strong>
          </div>
          <div className="mini-box">
            <span className="muted small">پیام‌ها</span>
            <strong className="num">{count}</strong>
          </div>
        </div>
        <Link href="/studio/billing" className="credit-pill" title="رفتن به کیف پول">
          + کردیت · موجودی <span className="num">۰</span>
        </Link>
      </div>

      <p className="snav-label">منوی اصلی</p>
      <nav>
        <ul>
          {MAIN.map((it) => (
            <li key={it.href}>
              <Link href={it.href} className={isOn(it.href) ? "on" : ""} title={it.label} aria-current={isOn(it.href) ? "page" : undefined}>
                <it.icon />
                <span>{it.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="snav-bottom">
        <Link href="/studio/support" className={isOn("/studio/support") ? "on" : ""} title="پشتیبانی">
          <IcTicket />
          <span>پشتیبانی</span>
        </Link>
        <Link href="/studio/account" className={`acct ${isOn("/studio/account") ? "on" : ""}`} title="حساب کاربری">
          <span className="avatar" aria-hidden="true">ن</span>
          <span className="acct-txt">
            <strong>کاربر نروما</strong>
            <span className="plan-badge">شروع رایگان</span>
          </span>
        </Link>
      </div>
    </aside>
  );
}
