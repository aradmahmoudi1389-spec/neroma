"use client";

import { motion, useReducedMotion } from "framer-motion";

/** Floating 3D composition: dashboard (back), site page with cursor (middle), prompt bar (front), joined by a glowing ring. */
export default function Hero3D() {
  const reduce = useReducedMotion();
  const float = (delay: number, dist: number) =>
    reduce
      ? {}
      : {
          animate: { y: [0, -dist, 0] },
          transition: { duration: 6, delay, repeat: Infinity, ease: "easeInOut" as const },
        };

  return (
    <div
      aria-hidden
      className="relative mx-auto aspect-[5/4] w-full max-w-xl"
      style={{ perspective: 1200 }}
    >
      {/* soft blue halo */}
      <div className="absolute inset-0 rounded-full bg-primary/30 blur-[90px]" />

      <div
        className="absolute inset-0"
        style={{ transformStyle: "preserve-3d", transform: "rotateX(14deg) rotateY(-22deg)" }}
      >
        {/* glowing ring */}
        <motion.div
          className="absolute left-[8%] top-[22%] h-[56%] w-[84%] rounded-[50%] border border-ice/50 shadow-[0_0_40px_rgba(56,189,248,0.35)]"
          animate={reduce ? undefined : { rotate: [0, 360] }}
          transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
        />

        {/* back: dashboard with line chart */}
        <motion.div
          {...float(0.6, 8)}
          className="glass absolute left-[2%] top-[6%] h-[44%] w-[40%] rounded-xl p-3"
          style={{ transform: "translateZ(-60px)" }}
        >
          <div className="mb-2 flex gap-1">
            <i className="h-1.5 w-1.5 rounded-full bg-white/30" />
            <i className="h-1.5 w-1.5 rounded-full bg-white/30" />
            <i className="h-1.5 w-1.5 rounded-full bg-white/30" />
          </div>
          <svg viewBox="0 0 100 40" className="h-[60%] w-full">
            <polyline
              points="0,32 15,22 28,28 42,12 58,20 72,8 100,16"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
          <div className="mt-2 space-y-1.5">
            <div className="h-1.5 w-3/4 rounded bg-white/15" />
            <div className="h-1.5 w-1/2 rounded bg-white/10" />
          </div>
        </motion.div>

        {/* middle: website page with button + cursor */}
        <motion.div
          {...float(0.3, 12)}
          className="glass absolute left-[26%] top-[2%] h-[62%] w-[46%] rounded-xl p-3"
          style={{ transform: "translateZ(20px)" }}
        >
          <div className="mb-3 flex gap-1">
            <i className="h-1.5 w-1.5 rounded-full bg-white/30" />
            <i className="h-1.5 w-1.5 rounded-full bg-white/30" />
            <i className="h-1.5 w-1.5 rounded-full bg-white/30" />
          </div>
          <div className="space-y-2">
            <div className="h-2.5 w-4/5 rounded bg-white/20" />
            <div className="h-2.5 w-3/5 rounded bg-white/15" />
            <div className="h-16 rounded-lg bg-gradient-to-br from-primary/40 to-ice/20" />
          </div>
          <div className="relative mt-4 w-fit rounded-full bg-primary px-4 py-1.5 text-[10px] text-white shadow-[0_0_18px_rgba(37,99,235,0.8)]">
            شروع
            <motion.svg
              viewBox="0 0 20 20"
              className="absolute -bottom-4 -left-3 h-5 w-5 fill-white"
              animate={reduce ? undefined : { x: [0, -4, 0], y: [0, -4, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
            >
              <path d="M2 2l6 15 2-6 6-2z" />
            </motion.svg>
          </div>
        </motion.div>

        {/* right: second panel */}
        <motion.div
          {...float(0.9, 10)}
          className="glass absolute right-[0%] top-[26%] h-[44%] w-[26%] rounded-xl p-3"
          style={{ transform: "translateZ(50px) rotateY(-18deg)" }}
        >
          <div className="space-y-1.5">
            <div className="h-1.5 w-full rounded bg-white/15" />
            <div className="h-1.5 w-2/3 rounded bg-white/10" />
          </div>
          <div className="mt-3 flex h-[45%] items-end gap-1">
            {[40, 65, 50, 85, 60].map((h, i) => (
              <div key={i} className="flex-1 rounded-sm bg-ice/50" style={{ height: `${h}%` }} />
            ))}
          </div>
        </motion.div>

        {/* front: floating prompt bar */}
        <motion.div
          {...float(0, 14)}
          className="glass absolute bottom-[4%] left-[4%] flex h-[14%] w-[62%] items-center gap-3 rounded-2xl px-4"
          style={{ transform: "translateZ(90px)" }}
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/30 text-[10px] font-bold text-ice">
            AI
          </span>
          <div className="h-2 flex-1 rounded bg-white/15" />
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-xs text-white">↑</span>
        </motion.div>
      </div>
    </div>
  );
}
