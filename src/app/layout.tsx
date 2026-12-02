import type { Metadata } from "next";
import "./globals.css";
import SiteChrome from "@/components/SiteChrome";
import PwaRegister from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: "نروما | دستیار حرفه‌ای ساخت، توسعه و مدیریت سایت",
  description:
    "با نروما به‌سادگی وب‌سایت خود را بسازید، با چند کلیک ویرایش کنید و همه‌چیز را در یک پنل مدیریت کنید.",
  manifest: "/manifest.webmanifest",
};

export const viewport = { themeColor: "#070A12" };

// Runs before first paint so the saved theme applies without a flash. Default is dark.
const themeScript = `try{var t=localStorage.getItem('neroma-theme');document.documentElement.classList.toggle('dark',t!=='light')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400..800&family=JetBrains+Mono:wght@400..700&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="site">
        <PwaRegister />
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
