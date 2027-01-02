#!/usr/bin/env node
/* Last pass over dist/:
   - holds the TEF/TCF grader (paid, $29/mo) off the site until the owner approves the launch (set LP_TEF_LIVE=1 to publish)
   - adds the Mandarin trainer to the sitemap and links it from the Mandarin course page
   - consent-gated analytics on the static pages that had none
   - extra security headers */
"use strict";
const fs = require("fs"), path = require("path");
const dist = path.join(__dirname, "..", "dist");
const read = f => fs.readFileSync(path.join(dist, f), "utf8");
const write = (f, s) => fs.writeFileSync(path.join(dist, f), s);
const has = f => fs.existsSync(path.join(dist, f));

if (process.env.LP_TEF_LIVE !== "1") {
  fs.rmSync(path.join(dist, "tef-grader"), { recursive: true, force: true });
  write("sitemap.xml", read("sitemap.xml").replace(/\s*<url><loc>[^<]*\/tef-grader\/<\/loc>.*?<\/url>/g, ""));
  write("pro-config.js", read("pro-config.js").replace(/,?\s*tef_grader_monthly:\s*"[^"]*"/g, ""));
  if (has("llms.txt")) write("llms.txt", read("llms.txt").split("\n").filter(l => !/tef-grader/i.test(l)).join("\n"));
}

const sm = read("sitemap.xml");
if (!sm.includes("/mandarin-trainer/")) write("sitemap.xml", sm.replace("</urlset>", "  <url><loc>https://languagepath.org/mandarin-trainer/</loc><changefreq>monthly</changefreq><priority>0.8</priority></url>\n</urlset>"));
const card = '<p style="max-width:720px;margin:16px auto;padding:0 16px;text-align:center"><a href="/mandarin-trainer/" style="color:#2ad5a8">New: Mandarin beyond ni hao. 9 short lessons with audio, flashcards and quizzes →</a></p>';
for (const f of ["mandarin.html", "mandarin/index.html"]) {
  if (!has(f)) continue;
  const h = read(f);
  if (!h.includes('href="/mandarin-trainer/"')) write(f, h.replace("<main", () => card + "<main"));
}

const GA = '<script>(function(){try{if(localStorage.getItem("lp_ads_consent")!=="accepted")return}catch(e){return}window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag("js",new Date());gtag("config","G-98Q0V62L72",{anonymize_ip:true});var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id=G-98Q0V62L72";document.head.appendChild(s)})();</script>';
let added = 0;
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== "assets") walk(p); continue; }
    if (!p.endsWith(".html")) continue;
    const h = fs.readFileSync(p, "utf8");
    if (h.includes("G-98Q0V62L72") || h.includes("/assets/v/app.") || !h.includes("</body>")) continue;
    const i = h.lastIndexOf("</body>");
    fs.writeFileSync(p, h.slice(0, i) + GA + h.slice(i)); added++;
  }
})(dist);

// TEF/TCF grader: make it findable (sitemap, home page, French course page).
if (process.env.LP_TEF_LIVE === "1") {
  const s = read("sitemap.xml");
  if (!s.includes("/tef-grader/")) write("sitemap.xml", s.replace("</urlset>", "  <url><loc>https://languagepath.org/tef-grader/</loc><changefreq>monthly</changefreq><priority>0.8</priority></url>\n</urlset>"));
  const tef = '<div class="lp-tef-cta" style="max-width:720px;margin:16px auto;border:1px solid var(--line,#23385c);border-radius:14px;padding:14px 16px;text-align:center"><b>Taking the TEF or TCF Canada French exam?</b><br>Write or say an answer and get it corrected in seconds. One free try.<br><a href="/tef-grader/" style="display:inline-block;margin-top:10px;padding:12px 22px;border-radius:999px;background:linear-gradient(180deg,#ffd36e,#f08a0a);color:#0a0f1a;font-weight:700;text-decoration:none">Check my French free</a></div>';
  for (const [f, mark] of [["index.html", '<div id="voyageHub"'], ["french.html", "<main"], ["french/index.html", "<main"]]) {
    if (!has(f)) continue;
    const h = read(f);
    if (h.includes('href="/tef-grader/"')) continue;
    if (!h.includes(mark)) { console.log("POSTBUILD: TEF card marker missing in", f); continue; }
    write(f, h.replace(mark, () => tef + mark));
  }
}

// Public contact address.
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (!/\.(html|txt|js|json)$/.test(p)) continue;
    const h = fs.readFileSync(p, "utf8");
    if (h.includes("languagepathorg@gmail.com")) fs.writeFileSync(p, h.split("languagepathorg@gmail.com").join("hello@languagepath.org"));
  }
})(dist);

// Parent-brand line in every page footer.
const BRAND = '<div class="lp-family" style="max-width:720px;margin:16px auto 0;padding:14px 12px 6px;border-top:1px solid #1f293d;text-align:center;font-size:13px;line-height:1.6"><a href="https://vnamspath.com" style="color:#f5a623;text-decoration:none;font-weight:800;display:inline-block;padding:8px 4px"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 64 64" style="vertical-align:-4px;margin-right:6px"><rect width="64" height="64" rx="15" fill="#0d1b2e"/><path d="M15 18 L32 47 L49 18" fill="none" stroke="#f5a623" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="49" cy="18" r="6.5" fill="#f5a623"/></svg>A VNAMSPath brand</a><div><a href="https://transformerpath.com" style="color:#c4ccda;text-decoration:none;display:inline-block;padding:10px 10px">TransformerPath</a><a href="https://clinicaltrialgrowth.com" style="color:#c4ccda;text-decoration:none;display:inline-block;padding:10px 10px">ClinicalTrialGrowth</a><a href="https://machinerulepath.com" style="color:#c4ccda;text-decoration:none;display:inline-block;padding:10px 10px">MachineRulePath</a><a href="https://vnamspath.com" style="color:#c4ccda;text-decoration:none;display:inline-block;padding:10px 10px">VNAMSPath</a></div></div>';
let branded = 0;
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== "assets") walk(p); continue; }
    if (!p.endsWith(".html")) continue;
    const h = fs.readFileSync(p, "utf8");
    const i = h.lastIndexOf("</footer>");
    if (i < 0 || h.includes('class="lp-family"')) continue;
    fs.writeFileSync(p, h.slice(0, i) + BRAND + h.slice(i)); branded++;
  }
})(dist);
console.log("POSTBUILD: brand line added to", branded, "footers");

// VNAMS family look: Urbanist headings, navy and amber, 3D hero, family logo.
const LOOK = `<style id="lp-family-look">
@font-face{font-family:Urbanist;src:url(/icons/urbanist.woff2) format("woff2");font-weight:100 900;font-display:swap}
:root,:root[data-theme="dark"]{--bg:#080c15;--panel:#0f1522;--panel2:#161f31;--line:#26324a;--bar:#05070c;--accent:#f5a623;--accent2:#ffd36e;--gold:#ffc04d;--onAccent:#0a0f1a;--accentGrad:linear-gradient(180deg,#ffd36e,#f08a0a);--grad:linear-gradient(180deg,#ffd36e,#f08a0a)}
:root[data-theme="light"]{--accent:#8a5200;--accent2:#a96800;--gold:#8a5200;--onAccent:#0a0f1a;--accentGrad:linear-gradient(180deg,#ffd36e,#f59a17);--grad:linear-gradient(180deg,#ffd36e,#f59a17)}
h1,h2,h3,.hero .t{font-family:Urbanist,system-ui,sans-serif!important;letter-spacing:-.02em}
header,header.lp-site{background:#080c15!important;border-bottom:1px solid #1f293d!important;box-shadow:none!important}
header.lp-site .themebtn{color:#fff;background:#0f1522}
header .htop .logo,header.lp-site .lp-htop .logo{content:url(/icons/languagepath-on-dark.svg);width:auto!important;height:34px!important;max-width:62vw;border-radius:0;box-shadow:none;background:none}
header .brandbtn{background:none!important;box-shadow:none!important}
.btn:not(.ghost),.btn.pri{box-shadow:0 8px 30px rgba(240,138,10,.28)!important;color:#0a0f1a!important}
#exercise .btn:not(.pri),#access .btn{color:var(--txt)!important;box-shadow:none!important}
.lp-hero{--txt:#eef4fb;--muted:#b8c2d6;--line:#2a3650;--glass:rgba(255,255,255,.06);--gold:#ffc04d;color:#eef4fb;width:min(1120px,94vw);margin-left:50%!important;transform:translateX(-50%);box-sizing:border-box;min-height:520px;padding:44px 43% 40px 36px!important;background:#080c15!important;border-color:#1f293d!important}
.lp-hero>*{position:relative;z-index:1}
.lp-hero>.lp-art{position:absolute;z-index:0;right:0;top:0;bottom:0;width:43%;pointer-events:none;display:flex;align-items:center}
.lp-art img{width:100%;height:auto;-webkit-mask-image:radial-gradient(closest-side,#000 74%,transparent);mask-image:radial-gradient(closest-side,#000 74%,transparent)}
.lp-art.live{display:block}
.lp-hero .k{color:#f5a623!important}
.lp-hero h1,.lp-hero h2,.lp-hero .t{font-size:clamp(2.1rem,3.6vw,3rem)!important;line-height:1.04!important;font-weight:800!important}
.lp-williams{display:flex;gap:22px;align-items:center;max-width:720px;margin:16px auto;padding:18px;border:1px solid #26324a;border-radius:22px;background:linear-gradient(120deg,#101726,#0b101b);color:#eef4fb;text-align:left;box-sizing:border-box}
.lp-williams img{width:150px;height:150px;flex:none;border-radius:16px;object-fit:cover}
@media(max-width:820px){.lp-hero{width:auto;margin-left:0!important;transform:none;min-height:0;padding:0 18px 22px!important}.lp-hero>.lp-art{position:relative;width:100%;height:270px;margin:0 0 12px;overflow:hidden}.lp-art img{max-width:300px;margin:0 auto}.lp-williams{flex-direction:column;text-align:center}}
</style>`;
const ART = '<div class="lp-art"><img src="/icons/island-language.webp" alt="" width="680" height="535" fetchpriority="high"></div><script defer src="/icons/hero-scene.js"></script>';
const WILLIAMS = '<div class="lp-williams"><img src="/icons/williams-present-627.webp" alt="Williams, a friendly ivory and amber robot" width="150" height="150" loading="lazy"><div><h3 style="margin:0 0 6px;font-size:1.35rem">Meet Williams</h3><p style="margin:0;color:#b8c2d6">Our AI assistant. Williams is coming to LanguagePath to answer your questions in your own language.</p></div></div>';
let looked = 0;
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== "assets") walk(p); continue; }
    if (!p.endsWith(".html")) continue;
    let h = fs.readFileSync(p, "utf8");
    const i = h.lastIndexOf("</body>");
    if (i < 0 || h.includes('id="lp-family-look"')) continue;
    h = h.slice(0, i) + LOOK + h.slice(i);
    if (h.includes('<div class="hero lp-hero">')) {
      h = h.replace('<div class="hero lp-hero">', () => '<div class="hero lp-hero">' + ART);
      h = h.replace('<div id="voyageHub"', () => WILLIAMS + '<div id="voyageHub"');
    }
    fs.writeFileSync(p, h); looked++;
  }
})(dist);
console.log("POSTBUILD: family look on", looked, "pages");

// Disclosed italki partner card (approved programme) on the home page and the Mandarin and French pages.
const italki = n => '<aside class="lp-tutor" style="max-width:720px;margin:16px auto;padding:16px 18px;border:1px solid var(--line,#26324a);border-radius:18px;text-align:center;box-sizing:border-box"><b style="font-size:1.1rem">Practise with a real ' + n + 'teacher</b><p style="margin:6px 0 12px;opacity:.8">Book 1-to-1 lessons on italki when you are ready to use what you have learned in conversation.</p><a href="https://www.italki.com/affshare?ref=af34057391" target="_blank" rel="sponsored nofollow noopener" style="display:inline-block;padding:12px 22px;border-radius:999px;background:linear-gradient(180deg,#ffd36e,#f08a0a);color:#0a0f1a;font-weight:700;text-decoration:none">Find a teacher on italki</a><p style="font-size:12px;opacity:.7;margin:10px 0 0">Partner link. LanguagePath may earn a commission if you book, at no extra cost to you.</p></aside>';
let tutors = 0;
for (const [f, n] of [["index.html", ""], ["mandarin.html", "Mandarin "], ["mandarin/index.html", "Mandarin "], ["mandarin-trainer/index.html", "Mandarin "], ["french.html", "French "], ["french/index.html", "French "]]) {
  if (!has(f)) continue;
  const h = read(f);
  if (h.includes('<aside class="lp-tutor"') && f !== "index.html") continue;
  if (h.includes("Find a teacher on italki")) continue;
  const mark = f === "index.html" ? '<div id="voyageHub"' : (h.includes("<footer") ? "<footer" : "</body>");
  if (!h.includes(mark)) { console.log("POSTBUILD: italki marker missing in", f); continue; }
  write(f, h.replace(mark, () => italki(n) + mark)); tutors++;
}
console.log("POSTBUILD: italki card on", tutors, "pages");

// Internal links: home to every language hub and travel page, hubs to their own pages, related pages to each other.
(function () {
  const paths = [...read("sitemap.xml").matchAll(/<loc>https:\/\/languagepath\.org(\/[^<]*)<\/loc>/g)].map(m => m[1].replace(/\/+$/, "") || "/");
  const file = p => (p === "/" ? ["index.html"] : [p.slice(1) + ".html", p.slice(1) + "/index.html"]).find(has);
  const name = p => p === "/tr" ? "Turkish" : p.split("/").pop().split("-").map(w => w.length < 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)).join(" ");
  const seg = p => p.split("/")[1] || "";
  const hubs = paths.filter(p => /^\/[^/]+\/lessons$/.test(p)).map(p => "/" + seg(p)).filter(h => paths.includes(h));
  const cities = paths.filter(p => /^\/travel\/[^/]+\/[^/]+$/.test(p));
  const chip = (p, label) => '<a href="' + p + '" style="display:inline-block;margin:4px;padding:9px 14px;border:1px solid #26324a;border-radius:999px;color:inherit;text-decoration:none;font-size:14px">' + label + "</a>";
  const group = (title, list) => list.length ? '<h2 style="font-size:1.1rem;margin:14px 0 8px">' + title + "</h2><div>" + list.join("") + "</div>" : "";
  let pages = 0, links = 0;
  for (const p of paths) {
    const f = file(p);
    if (!f) continue;
    let h = read(f);
    if (h.includes('class="lp-links"')) continue;
    // Travel pages had the footer above the page content; move it to the end of <main>.
    if (p.startsWith("/travel")) {
      const a = h.indexOf("<footer"), b = h.indexOf("</footer>", a) + 9, end = h.lastIndexOf("</main>");
      if (a >= 0 && b > 9 && end > b) { h = h.slice(0, a) + h.slice(b, end) + h.slice(a, b) + h.slice(end); write(f, h); }
    }
    const linked = new Set([...h.matchAll(/<a\b[^>]*?\shref="(?:https:\/\/languagepath\.org)?(\/[^"#?]*)/g)].map(m => m[1].replace(/\/+$/, "") || "/"));
    const need = q => q !== p && !linked.has(q);
    let html = "";
    if (p === "/") {
      html = group("Learn a language", hubs.filter(need).map(q => chip(q, name(q)))) + group("Phrases for your trip", cities.filter(need).map(q => chip(q, name(q))));
    } else if (hubs.includes(p)) {
      html = group("More " + name(p), paths.filter(q => q.startsWith(p + "/") && need(q)).map(q => chip(q, name(q))));
    } else if (hubs.includes("/" + seg(p))) {
      const hub = "/" + seg(p);
      html = group("More " + name(hub), [hub, ...paths.filter(q => q.startsWith(hub + "/"))].filter(need).slice(0, 12).map(q => chip(q, q === hub ? name(hub) + " home" : name(q))));
    } else if (cities.includes(p)) {
      const same = p.split("/").slice(0, 3).join("/") + "/";
      html = group("Phrases for other cities", [...cities].sort((a, b) => b.startsWith(same) - a.startsWith(same)).filter(need).map(q => chip(q, name(q))));
    }
    if (!html) continue;
    const nav = '<section class="lp-links" role="navigation" aria-label="Related pages" style="display:block;width:100%;max-width:900px;margin:24px auto;padding:0 16px;text-align:center;box-sizing:border-box">' + html + "</section>";
    const at = h.includes("<footer") ? h.lastIndexOf("<footer") : h.lastIndexOf("</body>");
    if (at < 0) continue;
    write(f, h.slice(0, at) + nav + h.slice(at)); pages++; links += (nav.match(/<a /g) || []).length;
  }
  console.log("POSTBUILD: internal links added:", links, "on", pages, "pages");
})();

// TEF/TCF grader: new $29 subscriptions are paused while the owner decides keep, change or hide.
// Free sample, licence keys and restore keep working. Delete this block to restore the button.
if (has("tef-grader/index.html")) {
  const h = read("tef-grader/index.html");
  const out = h.replace(/(["'`])https:\/\/buy\.stripe\.com\/[A-Za-z0-9_]+\1/g, '""').replace(">Subscriptions open soon.<", ">New subscriptions are paused for now. Existing licence keys keep working.<");
  if (/buy\.stripe\.com\/\w/.test(out) || !out.includes("paused for now")) throw new Error("TEF pause did not apply");
  write("tef-grader/index.html", out);
  if (has("pro-config.js")) write("pro-config.js", read("pro-config.js").replace(/,?\s*tef_grader_monthly:\s*"[^"]*"/g, ""));
  console.log("POSTBUILD: TEF subscribe button paused");
}

const headers = "/*\n  Content-Security-Policy: base-uri 'self'; object-src 'none'; frame-ancestors 'self'; upgrade-insecure-requests\n";
write("_headers", (has("_headers") ? read("_headers") + "\n" : "") + headers);
console.log("POSTBUILD: analytics added to", added, "static pages; TEF grader", process.env.LP_TEF_LIVE === "1" ? "live" : "held");
