import type { Metadata } from "next";
import "@fontsource-variable/vazirmatn";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "نروما | دستیار حرفه‌ای ساخت و توسعه سایت",
  description:
    "با نروما به‌سادگی وب‌سایت خود را بسازید، با چند کلیک ویرایش کنید و همه‌چیز را در یک فضای کاری مدیریت کنید.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Nav />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
