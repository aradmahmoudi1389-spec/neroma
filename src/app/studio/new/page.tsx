"use client";

import { useEffect } from "react";
import { createProject } from "@/lib/projects";

/** Creates an empty build project and opens it in the studio. */
export default function NewProjectPage() {
  useEffect(() => {
    const p = createProject("پروژه جدید", "build");
    window.location.replace(`/studio/${p.id}`);
  }, []);

  return (
    <section className="container section">
      <p className="muted">در حال ساخت پروژه...</p>
    </section>
  );
}
