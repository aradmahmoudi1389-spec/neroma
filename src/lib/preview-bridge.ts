/** Messages between the preview iframe and the studio page. */
export type InspectSelect = {
  type: "NEROMA_INSPECT_SELECT";
  loc: string;
  tag: string;
  text: string;
  className: string;
  rect: { top: number; left: number; width: number; height: number };
};
export type InspectAction = { type: "NEROMA_ACTION"; action: "edit" | "style" | "clear"; loc: string };

const HEAD_INJECT = `<script src="https://cdn.tailwindcss.com"></script>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400..800&display=swap" />
<style>body{font-family:Vazirmatn,system-ui,sans-serif}</style>`;

// Runs inside the sandboxed iframe. It only posts messages to the parent and never reads parent data.
const BRIDGE = `(function(){
var on=__INIT__,hover=null,sel=null,tb=null;
function box(style){var d=document.createElement('div');d.style.cssText='position:fixed;pointer-events:none;z-index:2147483646;display:none;border-radius:6px;'+style;document.body.appendChild(d);return d;}
var hb=box('border:1.5px dashed #2563EB;');
var hl=box('background:#2563EB;color:#fff;font:11px/1 sans-serif;padding:3px 6px;border-radius:4px;');
var sb=box('border:2px solid #2563EB;box-shadow:0 0 0 3px rgba(37,99,235,.2);');
tb=document.createElement('div');
tb.style.cssText='position:fixed;z-index:2147483647;display:none;background:#0b1224;color:#fff;font:12px sans-serif;border-radius:10px;padding:4px;direction:rtl;box-shadow:0 8px 24px rgba(0,0,0,.4)';
[['edit','ویرایش این بخش'],['style','تغییر رنگ/متن'],['clear','حذف انتخاب']].forEach(function(b){
  var x=document.createElement('button');x.textContent=b[1];x.setAttribute('data-act',b[0]);
  x.style.cssText='border:0;background:transparent;color:#fff;padding:6px 10px;border-radius:7px;cursor:pointer;font:inherit';
  x.onmouseenter=function(){x.style.background='rgba(255,255,255,.14)'};x.onmouseleave=function(){x.style.background='transparent'};
  tb.appendChild(x);
});
document.body.appendChild(tb);
function place(el,b){var r=el.getBoundingClientRect();b.style.display='block';b.style.top=r.top+'px';b.style.left=r.left+'px';b.style.width=r.width+'px';b.style.height=r.height+'px';return r;}
function target(e){var t=e.target;while(t&&t.nodeType===1&&!t.hasAttribute('data-neroma-loc'))t=t.parentElement;return t&&t.nodeType===1?t:null;}
function clearSel(){sel=null;sb.style.display='none';hl.style.display='none';tb.style.display='none';}
function setOn(v){on=!!v;if(!on){hb.style.display='none';hl.style.display='none';clearSel();}}
window.addEventListener('message',function(e){var d=e.data||{};
  if(d.type==='NEROMA_INSPECT_MODE')setOn(d.on);
  if(d.type==='NEROMA_CLEAR')clearSel();
});
document.addEventListener('mouseover',function(e){if(!on)return;var el=target(e);if(!el){hb.style.display='none';hl.style.display='none';return;}
  hover=el;place(el,hb);hl.textContent=el.tagName.toLowerCase();hl.style.display='block';hl.style.top=Math.max(0,el.getBoundingClientRect().top-20)+'px';hl.style.left=el.getBoundingClientRect().left+'px';},true);
document.addEventListener('click',function(e){
  if(e.target&&e.target.closest&&e.target.closest('[data-act]')&&tb.contains(e.target)){
    e.preventDefault();e.stopPropagation();var act=e.target.closest('[data-act]').getAttribute('data-act');
    window.parent.postMessage({type:'NEROMA_ACTION',action:act,loc:sel?sel.getAttribute('data-neroma-loc'):''},'*');
    if(act==='clear')clearSel();return;
  }
  if(!on)return;
  var el=target(e);if(!el)return;
  e.preventDefault();e.stopPropagation();
  sel=el;var r=place(el,sb);
  tb.style.display='block';tb.style.top=Math.max(0,r.top-44)+'px';tb.style.left=Math.max(0,r.left)+'px';
  window.parent.postMessage({type:'NEROMA_INSPECT_SELECT',loc:el.getAttribute('data-neroma-loc'),tag:el.tagName.toLowerCase(),text:(el.textContent||'').trim().slice(0,120),className:String(el.className||''),rect:{top:r.top,left:r.left,width:r.width,height:r.height}},'*');
},true);
window.addEventListener('scroll',function(){if(sel){place(sel,sb);}},true);
window.parent.postMessage({type:'NEROMA_READY'},'*');
})();`;

/**
 * Builds the full srcDoc for the preview iframe. `taggedHtml` is the document with
 * data-neroma-loc attributes (see inspect-tagger). Inspect mode is switched later with postMessage.
 */
export function buildPreviewHtml(taggedHtml: string, inspectEnabled: boolean): string {
  const doc = /<html[\s>]/i.test(taggedHtml)
    ? taggedHtml
    : `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${taggedHtml}</body></html>`;

  const withHead = doc.includes("</head>") ? doc.replace("</head>", `${HEAD_INJECT}</head>`) : doc;
  const script = `<script>${BRIDGE.replace("__INIT__", inspectEnabled ? "true" : "false")}</script>`;
  return withHead.includes("</body>") ? withHead.replace("</body>", `${script}</body>`) : withHead + script;
}
