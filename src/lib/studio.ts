import { SKILL_LABELS } from "@/lib/skills-registry";

export type Files = Record<string, string>;

export type Rect = { top: number; left: number; width: number; height: number };
export type Selected = { tag: string; text: string; html: string; rect: Rect };

export const INITIAL_FILES: Files = {
  "index.html": `<!doctype html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="styles.css"></head>
<body>
  <nav class="nav"><span class="logo">کافه نمونه</span><span class="links"><a>منو</a><a>گالری</a><a>تماس</a></span></nav>
  <header class="hero">
    <h1>قهوه‌ای که دوستش داری</h1>
    <p>هر روز تازه، با دانه‌های انتخابی.</p>
    <button class="cta" id="order">سفارش آنلاین</button>
  </header>
  <section class="cards">
    <article class="card"><h3>اسپرسو</h3><p>۱۲۰٬۰۰۰ تومان</p></article>
    <article class="card"><h3>کاپوچینو</h3><p>۱۴۵٬۰۰۰ تومان</p></article>
    <article class="card"><h3>کیک روز</h3><p>۹۰٬۰۰۰ تومان</p></article>
  </section>
</body>
</html>`,
  "styles.css": `* { box-sizing: border-box; }
body { margin: 0; font-family: Tahoma, sans-serif; background: #0b1224; color: #e8edf7; }
.nav { display: flex; justify-content: space-between; align-items: center; padding: 14px 22px; border-bottom: 1px solid rgba(255,255,255,.1); }
.logo { font-weight: 800; }
.links { display: flex; gap: 16px; color: #94a0b8; font-size: 14px; }
.hero { padding: 56px 22px; text-align: center; }
.hero h1 { font-size: 30px; margin: 0 0 10px; }
.hero p { color: #94a0b8; }
.cta { margin-top: 18px; background: #2563eb; color: #fff; border: 0; border-radius: 999px; padding: 12px 26px; font-size: 15px; cursor: pointer; }
.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; padding: 0 22px 32px; }
.card { background: #0e1526; border: 1px solid rgba(255,255,255,.1); border-radius: 16px; padding: 18px; }
.card h3 { margin: 0 0 6px; }
.card p { margin: 0; color: #38bdf8; }`,
};

// The five specialized skills from skills-registry.ts, selectable in the studio.
export const SKILLS = SKILL_LABELS;

// Injected into the preview. It talks to the parent only via postMessage, and only
// reports the element's tag, text and a bounding box, never anything from the parent.
const INSPECT_SCRIPT = `<script>(function(){
var on=false,last=null;
function clear(){if(last){last.style.outline="";last.style.outlineOffset="";last=null;}}
window.addEventListener("message",function(e){if(e.data&&e.data.type==="inspect-mode"){on=!!e.data.on;if(!on)clear();}});
document.addEventListener("mouseover",function(e){if(!on)return;clear();last=e.target;last.style.outline="2px solid #2563eb";last.style.outlineOffset="3px";});
document.addEventListener("click",function(e){if(!on)return;e.preventDefault();e.stopPropagation();var t=e.target;var r=t.getBoundingClientRect();
parent.postMessage({type:"inspect-select",tag:t.tagName.toLowerCase(),text:(t.textContent||"").trim().slice(0,120),html:t.outerHTML.slice(0,400),rect:{top:r.top,left:r.left,width:r.width,height:r.height}},"*");},true);
})();</script>`;

export function buildPreview(files: Files): string {
  const css = files["styles.css"] ?? "";
  const html = (files["index.html"] ?? "").replace(
    /<link[^>]*href="styles\.css"[^>]*>/,
    `<style>${css}</style>`,
  );
  return html.replace("</body>", `${INSPECT_SCRIPT}</body>`);
}

export type ScanIssue = { file: string; issue: string };

const CHECKS: { re: RegExp; issue: string }[] = [
  { re: /(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/, issue: "کلید API یا توکن داخل کد" },
  { re: /\beval\s*\(/, issue: "استفاده از eval" },
  { re: /\.innerHTML\s*=/, issue: "نوشتن مستقیم HTML (خطر XSS)" },
  { re: /http:\/\//, issue: "لینک ناامن http" },
];

export function scanFiles(files: Files): ScanIssue[] {
  const out: ScanIssue[] = [];
  for (const [file, content] of Object.entries(files)) {
    for (const c of CHECKS) {
      if (c.re.test(content)) out.push({ file, issue: c.issue });
    }
  }
  return out;
}
