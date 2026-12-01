"use client";

import { useRef, useState, type MouseEvent } from "react";

const LABELS = ["شروع", "خرید الان", "رزرو میز"];

/** 3D mockup: AI chat (right), live site preview with a clickable button and an animated cursor (middle), status panel (left). */
export default function Mockup() {
  const wrap = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [step, setStep] = useState(0);

  function onMove(e: MouseEvent<HTMLDivElement>) {
    const r = wrap.current?.getBoundingClientRect();
    if (!r) return;
    setTilt({
      x: (e.clientX - r.left) / r.width - 0.5,
      y: (e.clientY - r.top) / r.height - 0.5,
    });
  }

  const label = LABELS[step % LABELS.length];
  // Base angle plus a parallax of at most ±4 degrees following the mouse.
  const rotY = -8 + tilt.x * 8;
  const rotX = 4 - tilt.y * 8;

  return (
    <div
      className="mock-wrap"
      ref={wrap}
      onMouseMove={onMove}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
    >
      <div
        className="mock"
        style={{ transform: `perspective(1400px) rotateY(${rotY}deg) rotateX(${rotX}deg)` }}
      >
        <aside className="mock-panel mock-chat" aria-label="چت هوش مصنوعی">
          <div className="bubble bubble-user">یک سایت برای کافه‌ام بساز</div>
          <div className="bubble bubble-ai">طرح آماده شد: منو، گالری و فرم رزرو.</div>
          <div className="bubble bubble-user">دکمه را آبی کن</div>
          <div className="bubble bubble-ai bubble-new" key={step}>
            {step === 0 ? "روی دکمه کلیک کن تا تغییر را ببینی" : `دکمه به «${label}» تغییر کرد ✓`}
          </div>
          <div className="typing" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </aside>

        <section className="mock-panel mock-site" aria-label="پیش‌نمایش زنده سایت">
          <div className="mock-nav">
            <span className="logo-dot" />
            <span className="links">
              <i />
              <i />
              <i />
            </span>
          </div>
          <div className="mock-card" />
          <div className="mock-title is-target" />
          <div className="mock-title short" />
          <button
            type="button"
            className={`mock-btn is-target ${step > 0 ? "is-selected" : ""}`}
            onClick={() => setStep((s) => s + 1)}
          >
            {label}
          </button>
          <svg className="mock-cursor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 4l7 17 2.5-7.5L21 11z" />
          </svg>
        </section>

        <aside className="mock-panel mock-side" aria-label="وضعیت انتشار">
          <div className="mock-row">
            <span>وضعیت</span>
            <span className="ok">منتشر شد</span>
          </div>
          <div className="mock-row">
            <span>بررسی امنیتی</span>
            <span className="ok">✓ سالم</span>
          </div>
          <div className="mock-row">
            <span>مشتری جدید</span>
            <span className="num">12</span>
          </div>
          <div className="mock-row">
            <span>پیام امروز</span>
            <span className="num">5</span>
          </div>
        </aside>
      </div>

      <pre className="mock-code" dir="ltr">{`<button>${label}</button>`}</pre>
    </div>
  );
}
