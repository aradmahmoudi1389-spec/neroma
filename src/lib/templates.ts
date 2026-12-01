export type TemplateVariant = "minimal" | "dark" | "color";

export type Template = {
  id: string;
  name: string;
  desc: string;
  category: string;
  variant: TemplateVariant;
};

export const categories = ["همه", "شرکتی", "فروشگاهی", "نمونه‌کار", "کافه و رستوران"];

export const templates: Template[] = [
  { id: "consult", name: "مشاوره و خدمات", desc: "معرفی ساده‌ی خدمات با فضای سفید و متن خوانا.", category: "شرکتی", variant: "minimal" },
  { id: "shop", name: "فروشگاه پوشاک", desc: "نمایش محصولات با رنگ‌های زنده و دکمه‌ی خرید واضح.", category: "فروشگاهی", variant: "color" },
  { id: "portfolio", name: "پرتفولیوی طراح", desc: "نمایش نمونه‌کار با پس‌زمینه‌ی تیره و تصاویر بزرگ.", category: "نمونه‌کار", variant: "dark" },
  { id: "cafe", name: "کافه محله", desc: "منو، گالری و فرم رزرو میز در یک صفحه.", category: "کافه و رستوران", variant: "color" },
  { id: "corp", name: "شرکت فناوری", desc: "صفحه‌ی رسمی با بخش تیم، خدمات و تماس.", category: "شرکتی", variant: "dark" },
  { id: "store-min", name: "فروشگاه مینیمال", desc: "چیدمان تمیز برای برندهای کم‌حجم و لوکس.", category: "فروشگاهی", variant: "minimal" },
];
