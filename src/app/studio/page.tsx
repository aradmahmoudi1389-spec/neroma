import type { Metadata } from "next";
import Studio from "@/components/studio/Studio";
import "./studio.css";

export const metadata: Metadata = { title: "استودیو | نروما" };

export default function StudioPage() {
  return <Studio />;
}
