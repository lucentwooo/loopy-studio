// Shared building blocks for Build page templates: reset CSS, fonts, the sample product illustration
// and the document wrapper. Every template file in this folder imports from here.
// Sample copy uses a made-up product ("Arbor Daily Greens") and is replaced on every real build.

export const SANS = `-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif`;
export const SERIF = `"Iowan Old Style","Palatino Linotype",Charter,Georgia,"Times New Roman",serif`;

// Shared reset + primitives every skeleton builds on.
export const BASE = `*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{font-family:${SANS};color:var(--ink,#15171c);background:var(--bg,#fff);line-height:1.6;-webkit-font-smoothing:antialiased;font-size:17px}
img,svg{display:block;max-width:100%}
a{color:inherit}
.wrap{max-width:1120px;margin:0 auto;padding:0 20px}
.narrow{max-width:700px;margin:0 auto;padding:0 20px}
.btn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;background:var(--accent);color:#fff;text-decoration:none;font-weight:700;font-size:18px;letter-spacing:-.01em;padding:18px 26px;border-radius:12px;border:0;cursor:pointer;box-shadow:0 10px 24px -10px var(--accent);transition:transform .15s}
.btn:hover{transform:translateY(-1px)}
.btn small{font-weight:500;opacity:.85;font-size:13px}
.stars{color:#f5a623;letter-spacing:2px;font-size:15px}
.eyebrow{font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}
.sticky{position:fixed;left:0;right:0;bottom:0;padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:rgba(255,255,255,.96);backdrop-filter:blur(8px);border-top:1px solid #0000000f;z-index:20}
.sticky .btn{padding:15px 20px;font-size:16px}
@media(min-width:900px){.sticky{display:none}}
.foot{padding:40px 20px 110px;text-align:center;font-size:12.5px;color:#8a8d94;border-top:1px solid #eee}
.foot a{color:#8a8d94;margin:0 8px}`;

/** Stand-up pouch illustration used as the sample product shot. */
export function pouch(c1 = '#2f6b4f', c2 = '#1f4a37', label = 'ARBOR', sub = 'DAILY GREENS') {
  return `<svg viewBox="0 0 220 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Product"><defs><linearGradient id="g${c1.slice(1)}" x1="0" x2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><ellipse cx="110" cy="268" rx="78" ry="9" fill="#00000018"/><path d="M42 30 Q110 16 178 30 L190 250 Q110 266 30 250 Z" fill="url(#g${c1.slice(1)})"/><rect x="42" y="28" width="136" height="10" rx="3" fill="#ffffff30"/><rect x="56" y="104" width="108" height="92" rx="10" fill="#fff" opacity=".95"/><text x="110" y="140" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="22" fill="${c2}">${label}</text><text x="110" y="162" text-anchor="middle" font-family="Arial,sans-serif" font-weight="600" font-size="10" letter-spacing="2" fill="${c2}">${sub}</text><text x="110" y="182" text-anchor="middle" font-family="Arial,sans-serif" font-size="8" fill="#777">30 SERVINGS</text></svg>`;
}
/** Soft photo-like panel with the product, used for hero and section images. */
export const shot = (bg, c1, c2, h = 340) => `<div class="shot" style="background:${bg};height:${h}px;border-radius:16px;display:flex;align-items:center;justify-content:center;overflow:hidden"><div style="width:${Math.round(h * 0.55)}px">${pouch(c1, c2)}</div></div>`;
export const initials = (t, bg) => `<span style="display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;background:${bg};color:#fff;font-weight:700;font-size:14px;flex-shrink:0">${t}</span>`;

export const doc = (title, vars, css, body) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>:root{${vars}}
${BASE}
${css}</style></head>
<body>
${body}
</body></html>`;
