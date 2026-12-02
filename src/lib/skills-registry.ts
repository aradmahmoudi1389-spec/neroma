/**
 * Default specialized skills, selectable in the studio and injected into the
 * system prompt sent to /api/chat.
 *
 * Note: the project has no database yet (no Prisma, no DATABASE_URL), so this
 * registry lives in code instead of a `skills_registry` table. Once a database
 * is added, this file maps directly to seed rows with the same ids/labels.
 */
export type SkillDef = { id: string; label: string; description: string };

export const SKILLS_REGISTRY: SkillDef[] = [
  {
    id: "saas-business-advisor",
    label: "مشاوره کسب‌وکار",
    description: "مشاوره ایده، مدل درآمدی، قیمت‌گذاری و نقشه راه محصول.",
  },
  {
    id: "ui-anti-slop-design",
    label: "طراحی UI غیرتکراری",
    description: "طراحی رابط کاربری فارسی با تایپوگرافی استاندارد، پالت‌های غیرتکراری و انیمیشن نرم.",
  },
  {
    id: "postgres-prisma-architect",
    label: "معماری دیتابیس",
    description: "طراحی اصولی جداول، ایندکس‌ها و جداسازی داده‌های مشتریان.",
  },
  {
    id: "owasp-security-shield",
    label: "امنیت OWASP",
    description: "بررسی امنیت کد، جلوگیری از XSS/SQLi و حفاظت از کلیدهای محرمانه.",
  },
  {
    id: "iran-enamad-payment-guide",
    label: "راهنمای اینماد و درگاه",
    description: "راهنمای گام‌به‌گام اخذ اینماد، صفحات قوانین/حریم خصوصی و اتصال درگاه پرداخت.",
  },
];

export const SKILL_LABELS = SKILLS_REGISTRY.map((s) => s.label);
