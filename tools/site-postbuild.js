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

const headers = "/*\n  Content-Security-Policy: base-uri 'self'; object-src 'none'; frame-ancestors 'self'; upgrade-insecure-requests\n";
write("_headers", (has("_headers") ? read("_headers") + "\n" : "") + headers);
console.log("POSTBUILD: analytics added to", added, "static pages; TEF grader", process.env.LP_TEF_LIVE === "1" ? "live" : "held");
