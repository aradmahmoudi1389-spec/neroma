"use client";

import { useEffect, useState } from "react";
import { INITIAL_FILES } from "@/lib/studio";
import { createServerProject } from "@/lib/server-projects";

/** Creates an empty build project on the server and opens it in the studio. */
export default function NewProjectPage() {
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    createServerProject({ name: "پروژه جدید", space: "build", files: INITIAL_FILES }).then((r) => {
      if (!alive) return;
      if (r.ok) window.location.replace(`/studio/${r.data.id}`);
      else setError(r.message);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (error) {
    return (
      <section className="container section">
        <p role="alert" className="field-error">{error}</p>
        <a href="/dashboard" className="btn btn-ghost btn-sm">بازگشت به داشبورد</a>
      </section>
    );
  }
  return (
    <section className="container section">
      <p className="muted" role="status">در حال ساخت پروژه…</p>
    </section>
  );
}
