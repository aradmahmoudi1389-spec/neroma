"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import NeromaLogo from "@/components/NeromaLogo";
import { IcChat, IcGrid, IcLayers, IcPlug, IcReceipt, IcTicket, IcFolder, IconBtn } from "@/components/studio/ui";
import { useHtmlIsDark } from "@/lib/client-state";
import { INITIAL_FILES } from "@/lib/studio";
import { useSession, signOut } from "@/lib/session-client";
import { createServerProject, useServerProjects } from "@/lib/server-projects";

function Bell() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
      <path d="M10 21a2 2 0 0 0 4 0" />
    </svg>
  );
}

function Moon() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

const MAIN = [
  { href: "/dashboard", label: "پروژه‌ها", icon: IcFolder },
  { href: "/studio/crm", label: "ساخته‌های من", icon: IcGrid },
  { href: "/templates", label: "استایل‌ها و قالب‌ها", icon: IcLayers },
];

const SPACES = [
  { href: "/studio/chat", label: "عمومی (چت)", icon: IcChat },
  { href: "/studio/new", label: "ساخت سایت و کدنویسی", icon: IcGrid },
  { href: "/studio/crm", label: "پنل CRM", icon: IcGrid },
];

const INFRA = [
  { href: "/studio/billing", label: "کیف پول و مصرف", icon: IcReceipt },
  { href: "/studio/crm", label: "کلیدهای API", icon: IcPlug },
  { href: "/studio/connections", label: "گیت‌هاب و سرور", icon: IcPlug },
  { href: "/studio/support", label: "پشتیبانی", icon: IcTicket },
];

/** Right sidebar for the dashboard: brand and new project, sections, credit and account pinned at the bottom. */
export default function DashNav() {
  const path = usePathname() ?? "";
  const router = useRouter();
  const dark = useHtmlIsDark();
  const session = useSession();
  const projects = useServerProjects().projects;
  const spaceNames = Array.from(new Set(projects.map((p) => (p.space === "build" ? "ساخت سایت" : p.space === "crm" ? "CRM" : "عمومی"))));

  function toggleTheme() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("neroma-theme", next ? "dark" : "light");
    } catch {
      // Storage blocked; the change applies for this visit.
    }
  }

  const [creating, setCreating] = useState(false);
  const [navError, setNavError] = useState("");

  async function newProject() {
    if (creating) return;
    setCreating(true);
    setNavError("");
    const r = await createServerProject({ name: "پروژه جدید", space: "build", files: INITIAL_FILES });
    setCreating(false);
    if (r.ok) router.push(`/studio/${r.data.id}`);
    else setNavError(r.message);
  }

  async function logout() {
    const ok = await signOut();
    if (ok) {
      router.replace("/auth");
    } else {
      setNavError("خروج انجام نشد. اتصال را بررسی کن و دوباره تلاش کن.");
    }
  }

  const accountName = session.state.status === "authenticated"
    ? session.state.user.name ?? session.state.user.phone
    : "حساب من";

  const isOn = (href: string) => href === "/dashboard" ? path === "/dashboard" : path === href || path.startsWith(href);

  const item = (it: { href: string; label: string; icon: React.ComponentType<React.SVGProps<SVGSVGElement>> }) => (
    <li key={it.label}>
      <Link href={it.href} className={isOn(it.href) ? "on" : ""} title={it.label} aria-current={isOn(it.href) ? "page" : undefined}>
        <it.icon />
        <span>{it.label}</span>
      </Link>
    </li>
  );

  return (
    <aside className="snav dash-nav" aria-label="منوی اصلی">
      <div className="dash-brand">
        <div className="brand-row">
          <NeromaLogo size={34} />
          <span className="brand-name">Neroma</span>
        </div>
        <div className="brand-tools">
          <IconBtn label={dark ? "تم روشن" : "تم تیره"} onClick={toggleTheme}><Moon /></IconBtn>
          <IconBtn label="اعلان‌ها" onClick={() => alert("اعلان جدیدی نداری.")}><Bell /></IconBtn>
        </div>
      </div>

      <button type="button" className="btn btn-primary btn-block new-btn" onClick={() => void newProject()} disabled={creating}>
        {creating ? "در حال ساخت…" : "+ پروژه جدید"}
      </button>
      {navError && <p role="alert" className="field-error small">{navError}</p>}

      <nav>
        <ul>{MAIN.map(item)}</ul>
        <p className="snav-label">فضاهای کاری</p>
        <ul>{SPACES.map(item)}</ul>
        {spaceNames.length > 0 && <p className="muted small space-hint">در حال استفاده: {spaceNames.join("، ")}</p>}
        <p className="snav-label">حساب و زیرساخت</p>
        <ul>{INFRA.map(item)}</ul>
      </nav>

      <div className="snav-bottom">
        <Link href="/studio/billing" className="credit-pill" title="شارژ کیف پول">+ ۵۰ کردیت</Link>
        <Link href="/studio/account" className={`acct ${isOn("/studio/account") ? "on" : ""}`} title="حساب کاربری">
          <span className="avatar" aria-hidden="true">ن</span>
          <span className="acct-txt">
            <strong>{accountName}</strong>
            <span className="plan-badge">شروع رایگان</span>
          </span>
        </Link>
        <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={() => void logout()}>خروج از حساب</button>
      </div>
    </aside>
  );
}
