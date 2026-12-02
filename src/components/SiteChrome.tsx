"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import Header from "./Header";
import Footer from "./Footer";

/** Marketing header and footer on public pages; the studio gets its own full-screen layout. */
export default function SiteChrome({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path === "/" || path.startsWith("/studio")) return <>{children}</>;
  return (
    <>
      <Header />
      <main>{children}</main>
      <Footer />
    </>
  );
}
