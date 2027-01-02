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
  const tef = '<div class="lp-tef-cta" style="max-width:720px;margin:16px auto;border:1px solid var(--line,#23385c);border-radius:14px;padding:14px 16px;text-align:center"><b>Taking the TEF or TCF Canada French exam?</b><br>Write or say an answer and get it corrected in seconds. One free try.<br><a href="/tef-grader/" style="display:inline-block;margin-top:10px;padding:12px 22px;border-radius:999px;background:#18c99e;color:#03151f;font-weight:700;text-decoration:none">Check my French free</a></div>';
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
const BRAND = '<div style="margin-top:8px;text-align:center"><a href="https://vnamspath.com" style="color:inherit;display:inline-block;padding:8px 4px;text-decoration:underline"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 64 64" style="vertical-align:-4px;margin-right:6px"><rect width="64" height="64" rx="15" fill="#0d1b2e"/><path d="M15 18 L32 47 L49 18" fill="none" stroke="#f5a623" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="49" cy="18" r="6.5" fill="#f5a623"/></svg>A VNAMSPath brand</a></div>';
let branded = 0;
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== "assets") walk(p); continue; }
    if (!p.endsWith(".html")) continue;
    const h = fs.readFileSync(p, "utf8");
    const i = h.lastIndexOf("</footer>");
    if (i < 0 || h.includes('href="https://vnamspath.com"')) continue;
    fs.writeFileSync(p, h.slice(0, i) + BRAND + h.slice(i)); branded++;
  }
})(dist);
console.log("POSTBUILD: brand line added to", branded, "footers");

const headers = "/*\n  Content-Security-Policy: base-uri 'self'; object-src 'none'; frame-ancestors 'self'; upgrade-insecure-requests\n";
write("_headers", (has("_headers") ? read("_headers") + "\n" : "") + headers);
console.log("POSTBUILD: analytics added to", added, "static pages; TEF grader", process.env.LP_TEF_LIVE === "1" ? "live" : "held");
