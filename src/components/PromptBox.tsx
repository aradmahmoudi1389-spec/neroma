"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function PromptBox() {
  const router = useRouter();
  const [idea, setIdea] = useState("");

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = idea.trim();
    try {
      if (text) sessionStorage.setItem("neroma-idea", text);
    } catch {
      // Storage may be blocked; the user can still continue to sign-up.
    }
    router.push("/auth");
  }

  return (
    <form onSubmit={submit} className="prompt-box">
      <label htmlFor="idea" className="sr-only">
        ایده‌ی پروژه
      </label>
      <textarea
        id="idea"
        rows={2}
        maxLength={500}
        value={idea}
        onChange={(e) => setIdea(e.target.value)}
        placeholder="ایده‌ات را بنویس، مثلاً: سایت یک کافه با منو و فرم رزرو"
      />
      <button type="submit" className="btn btn-primary">
        ساختن
      </button>
    </form>
  );
}
