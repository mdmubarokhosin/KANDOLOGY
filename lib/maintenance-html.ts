/**
 * Self-contained maintenance HTML served directly by middleware with HTTP
 * 503. Independent of React/Next rendering so it works even if the app
 * itself is broken — this is what makes maintenance mode real: every
 * public route (including direct article URLs) returns 503 from the
 * server, no CSS-only hiding.
 */
import type { MaintenanceConfig } from "./types";
import { pickText } from "./localization";
import { safeParseDate } from "./utils";
import { MAINTENANCE_DEFAULTS } from "./maintenance";
import type { Lang } from "./types";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface MaintenanceHtmlOptions {
  lang: Lang;
  siteName: string;
  siteNameBn: string;
  contactEmail?: string | null;
  socialLinks?: { platform: string; url: string; icon: string }[];
}

export function buildMaintenanceHtml(
  m: MaintenanceConfig,
  options: MaintenanceHtmlOptions,
): string {
  const lang: Lang = options.lang ?? "bn";
  const title = pickText(m.title, lang) || pickText(MAINTENANCE_DEFAULTS.title, lang);
  const message = pickText(m.message, lang) || pickText(MAINTENANCE_DEFAULTS.message, lang);
  const otherLang: Lang = lang === "bn" ? "en" : "bn";
  const titleOther = pickText(m.title, otherLang) || pickText(MAINTENANCE_DEFAULTS.title, otherLang);
  const logo = m.logo ? esc(m.logo) : "";
  const cover = m.coverImage ? esc(m.coverImage) : "";

  const endTs = m.showCountdown ? safeParseDate(m.estimatedEndTime) : null;
  const countdown = endTs !== null && endTs > Date.now();

  const socials =
    m.showSocialLinks && options.socialLinks && options.socialLinks.length > 0
      ? options.socialLinks
          .slice(0, 6)
          .map(
            (s) =>
              `<a class="social" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(s.platform)}"><i class="bi ${esc(s.icon)}"></i></a>`,
          )
          .join("")
      : "";

  const contact =
    m.showContact && options.contactEmail
      ? `<p class="contact"><i class="bi bi-envelope"></i> <a href="mailto:${esc(options.contactEmail)}">${esc(options.contactEmail)}</a></p>`
      : "";

  const countdownMarkup = countdown
    ? `<div class="countdown" id="countdown" data-end="${endTs}"><span id="cd-days">–</span> d : <span id="cd-hours">–</span> h : <span id="cd-mins">–</span> m : <span id="cd-secs">–</span> s</div>`
    : "";

  const countdownScript = countdown
    ? `<script>
(function(){
  var el=document.getElementById("countdown"); if(!el) return;
  var end=parseInt(el.getAttribute("data-end"),10);
  var d=document.getElementById("cd-days"),h=document.getElementById("cd-hours"),mi=document.getElementById("cd-mins"),s=document.getElementById("cd-secs");
  function tick(){
    var diff=Math.max(0,end-Date.now());
    var sec=Math.floor(diff/1000);
    d.textContent=Math.floor(sec/86400); h.textContent=Math.floor(sec%86400/3600);
    mi.textContent=Math.floor(sec%3600/60); s.textContent=sec%60;
    if(diff>0) setTimeout(tick,1000);
  }
  tick();
})();
</script>`
    : "";

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(title)} — ${esc(lang === "bn" ? options.siteNameBn : options.siteName)}</title>
<link rel="icon" href="${logo}" type="image/png">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
<style>
  :root{--navy:#080F1D;--navy2:#101D35;--navy3:#172B4D;--yellow:#F5B82E;--ink:#FFFFFF;--muted:#8B95A7;--red:#E94F37}
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{min-height:100%}
  body{
    font-family:"Noto Serif Bengali","Noto Serif Bengali Fallback","Georgia",serif;
    background:var(--navy);color:var(--ink);
    display:flex;align-items:center;justify-content:center;
    padding:24px;position:relative;overflow-x:hidden;
  }
  .bg{position:fixed;inset:0;background-image:url('${cover}');background-size:cover;background-position:center;opacity:.18;filter:saturate(.7)}
  .glow{position:fixed;width:60vmax;height:60vmax;border-radius:50%;filter:blur(120px);opacity:.35;background:radial-gradient(circle,rgba(245,184,46,.28),transparent 65%);top:-20vmax;right:-15vmax;animation:glow 9s ease-in-out infinite}
  .glow.two{background:radial-gradient(circle,rgba(23,43,77,.9),transparent 65%);top:auto;bottom:-25vmax;left:-15vmax;animation-delay:3s}
  @keyframes glow{0%,100%{transform:scale(1);opacity:.3}50%{transform:scale(1.12);opacity:.5}}
  @media (prefers-reduced-motion: reduce){.glow{animation:none}}
  .card{position:relative;z-index:2;max-width:680px;width:100%;text-align:center;
    background:linear-gradient(160deg,rgba(16,29,53,.92),rgba(8,15,29,.94));
    border:1px solid rgba(245,184,46,.25);border-radius:24px;padding:clamp(28px,6vw,56px) clamp(20px,5vw,48px);
    box-shadow:0 40px 80px rgba(0,0,0,.5)}
  .logo{height:76px;width:auto;max-width:80%;margin-bottom:22px}
  .badge{display:inline-flex;align-items:center;gap:8px;font-size:14px;color:var(--yellow);
    border:1px solid rgba(245,184,46,.4);border-radius:999px;padding:6px 16px;margin-bottom:20px;letter-spacing:.4px}
  .badge .dot{width:8px;height:8px;border-radius:50%;background:var(--red);animation:blink 1.4s infinite}
  @keyframes blink{0%,100%{opacity:1}50%{opacity:.25}}
  @media (prefers-reduced-motion: reduce){.badge .dot{animation:none}}
  h1{font-size:clamp(26px,5.4vw,40px);line-height:1.25;margin-bottom:14px}
  h1 .sub{display:block;font-size:.45em;font-weight:400;color:var(--muted);margin-top:10px;letter-spacing:.3px}
  p.message{color:#C9D2E3;font-size:clamp(15px,2.6vw,18px);line-height:1.85;margin-bottom:26px}
  .countdown{font-size:clamp(18px,3.5vw,24px);color:var(--yellow);letter-spacing:2px;margin:6px 0 26px;font-variant-numeric:tabular-nums}
  .socials{display:flex;gap:12px;justify-content:center;margin-bottom:18px}
  .social{width:42px;height:42px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;
    color:var(--ink);background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);font-size:17px;text-decoration:none;transition:transform .2s,background .2s}
  .social:hover{background:rgba(245,184,46,.18);transform:translateY(-2px)}
  .contact{color:var(--muted);font-size:14px}
  .contact a{color:var(--yellow);text-decoration:none}
  .contact i{margin-right:4px}
  .foot{margin-top:26px;color:var(--muted);font-size:13px}
  .foot b{color:var(--ink)}
</style>
</head>
<body>
  <div class="bg" aria-hidden="true"></div>
  <div class="glow" aria-hidden="true"></div>
  <div class="glow two" aria-hidden="true"></div>
  <main class="card">
    ${logo ? `<img class="logo" src="${logo}" alt="${esc(lang === "bn" ? options.siteNameBn : options.siteName)}">` : ""}
    <div class="badge"><span class="dot"></span>${lang === "bn" ? "সাময়িক রক্ষণাবেক্ষণ" : "Temporary Maintenance"}</div>
    <h1>${esc(title)}<span class="sub">${esc(titleOther)}</span></h1>
    <p class="message">${esc(message)}</p>
    ${countdownMarkup}
    ${socials ? `<div class="socials">${socials}</div>` : ""}
    ${contact}
    <p class="foot">${lang === "bn" ? "কাণ্ডোলজি" : ""} <b>${esc(options.siteName)}</b> — <i class="bi bi-hourglass-split"></i> ${lang === "bn" ? "শীঘ্রই ফিরে আসছে" : "Back soon"}</p>
  </main>
  ${countdownScript}
</body>
</html>`;
}

/** Plain-text/JSON 503 bodies for non-HTML endpoints during maintenance. */
export function buildMaintenanceJsonResponsePayload(m: MaintenanceConfig, lang: Lang): string {
  const title = pickText(m.title, lang) || pickText(MAINTENANCE_DEFAULTS.title, lang);
  return JSON.stringify({ maintenance: true, status: 503, message: title });
}
