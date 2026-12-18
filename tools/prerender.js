#!/usr/bin/env node
/* LanguagePath prerender: writes dist/<route>/index.html for every sitemap URL.
   Each file is the normal app shell (the app still boots and takes over), but with the
   route's own <title>, meta description, OG tags, self-canonical, <html lang/dir>, and the
   rendered view's HTML already in the markup, so crawlers see real content without JS.
   Titles/descriptions come from the app itself (updateMeta()/renderTravel()) running in
   headless Chrome, so there is one source of truth for page metadata.

   Usage: node tools/prerender.js          (needs puppeteer-core + Chrome; CHROME_PATH to override)
   Output: dist/ (publish directory), plus dist/404.html and dist/prerender-report.json */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const root = path.join(__dirname, "..");
const dist = path.join(root, "dist");
const ORIGIN = "https://languagepath.org";
let puppeteer, CHROME = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/opt/google/chrome/chrome"].find(p => fs.existsSync(p));
try { puppeteer = require("puppeteer"); if (!CHROME) CHROME = puppeteer.executablePath(); } // Netlify build: full puppeteer downloads Chrome
catch (e) { try { puppeteer = require("puppeteer-core"); } catch (e2) { console.error("npm i puppeteer (or puppeteer-core + CHROME_PATH)"); process.exit(1); } }

const shell = fs.readFileSync(path.join(root, "index.html"), "utf8");
const urls = [...fs.readFileSync(path.join(root, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
const routes = urls.map(u => new URL(u).pathname.replace(/\/+$/, "") || "/").filter(r => !/\.[a-z]+$/i.test(r) && !r.startsWith("/events/") && (r === "/" || !fs.existsSync(path.join(root, r, "index.html")))); // .html legal; /events/ are static pages are static files

const STATIC_EXT = /\.(html|js|json|png|svg|ico|txt|xml|webp|jpg|css|webmanifest)$/i;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain", ".xml": "application/xml" };
function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      const p = decodeURIComponent(req.url.split("?")[0]);
      let f = path.join(root, p);
      if (!STATIC_EXT.test(p) || !fs.existsSync(f) || !fs.statSync(f).isFile()) f = path.join(root, "index.html");
      rsp.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(rsp);
    }).listen(0, "127.0.0.1", () => res(srv));
  });
}
const crypto = require("crypto");
// QA page-weight fix: inline CSS + the 650 KB lesson/app script move out of every HTML page into
// content-hashed files under /assets/v/ (served with immutable caching, see netlify.toml).
const hash8 = b => crypto.createHash("sha256").update(b).digest("hex").slice(0, 10);
const ASSETS = {}; // filled in main() once dist/ exists
function externalize(h, isHome) {
  h = h.replace(/<style>[\s\S]*?<\/style>\s*<style>[\s\S]*?<\/style>|<style>[\s\S]*?<\/style>/, m => m === ASSETS.cssSrc ? `<link rel="stylesheet" href="${ASSETS.css}">` : m);
  h = h.split(ASSETS.jsTag).join(`<script src="${ASSETS.js}"></script>`);
  h = h.replace('<script src="/data.js"></script>', `<script src="${ASSETS.data}"></script>`);
  if (!isHome) h = h.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/, (m, j) => { try { const d = JSON.parse(j); d["@graph"] = d["@graph"].filter(x => x["@type"] === "Organization" || x["@type"] === "WebSite"); return `<script type="application/ld+json">${JSON.stringify(d)}</script>`; } catch (e) { return m; } });
  return h;
}
function prepAssets() {
  const vdir = path.join(dist, "assets", "v"); fs.mkdirSync(vdir, { recursive: true });
  const cssM = shell.match(/<style>[\s\S]*?<\/style>\s*<style>[\s\S]*?<\/style>/) || shell.match(/<style>[\s\S]*?<\/style>/);
  ASSETS.cssSrc = cssM[0];
  const css = [...cssM[0].matchAll(/<style>([\s\S]*?)<\/style>/g)].map(x => x[1]).join("\n");
  const jsM = [...shell.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(x => x[1].includes("LESSON SCRIPTS"));
  ASSETS.jsTag = jsM[0];
  const coursesBuf = fs.readFileSync(path.join(root, "courses.js")); const cName = `/assets/v/courses.${hash8(coursesBuf)}.js`;
  fs.writeFileSync(path.join(dist, cName), coursesBuf);
  const cdir = path.join(vdir, "courses"); fs.mkdirSync(cdir, { recursive: true }); const CF = {};
  for (const f of fs.readdirSync(path.join(root, "courses")).filter(f => f.endsWith(".js"))) { const b = fs.readFileSync(path.join(root, "courses", f)); const code = f.slice(0, -3); const n = `/assets/v/courses/${code}.${hash8(b)}.js`; fs.writeFileSync(path.join(dist, n), b); CF[code] = n; }
  const js = "window.LP_COURSE_FILES=" + JSON.stringify(CF) + ";\n" + jsM[1].replace('sc.src="/courses.js"', `sc.src="${cName}"`);
  const dataBuf = fs.readFileSync(path.join(root, "data.js"));
  for (const [k, ext, body] of [["css", "css", css], ["js", "js", js], ["data", "js", dataBuf]]) {
    const name = `/assets/v/${k === "js" ? "app" : k}.${hash8(body)}.${ext}`; fs.writeFileSync(path.join(dist, name), body); ASSETS[k] = name;
  }
  if (js === jsM[1]) console.warn("WARN: courses.js loader not rewritten");
}
// QA: give foreign-script cells in the static guide a lang= (from the page's pack) and dir="rtl" for RTL scripts.
const RTL_RX = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/, NONLATIN_RX = /[\u0370-\u03FF\u0400-\u04FF\u0530-\u08FF\u0900-\u0DFF\u0E00-\u0FFF\u1000-\u139F\u1780-\u17FF\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uFB1D-\uFEFF]/;
function tagForeign(html, tts) { const l = String(tts || "").split("-")[0];
  return html.replace(/ dir="auto">([^<]*)/g, (all, txt) => { if (!NONLATIN_RX.test(txt)) return all; return `${l ? ` lang="${l}"` : ""} dir="${RTL_RX.test(txt) ? "rtl" : "auto"}">${txt}`; }); }
const NAME_FALLBACK = "Alex";
const fixNames = s => String(s || "").split("__NAME__").join(NAME_FALLBACK);
const { buildGuides } = require("./guides.js");
const { score, textOf } = require("./content-quality.js");
const escAttr = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const escText = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
function setMeta(html, sel, re, val) { return re.test(html) ? html.replace(re, val) : html; }

function build(route, m) {
  m = { ...m, title: fixNames(m.title), desc: fixNames(m.desc) };
  if (route === "/") return externalize(shell.replace(/<html lang="en">/, '<html lang="en" dir="ltr" data-prerendered="/" data-view="home" data-canonical="https://languagepath.org/">'), true); // home keeps its hand-written global meta + markup
  const canon = ORIGIN + (route === "/" ? "/" : route);
  let h = shell;
  h = h.replace(/<html lang="[^"]*">/, `<html lang="en" dir="ltr" data-pack-dir="${escAttr(m.packDir || "ltr")}" data-prerendered="${escAttr(route)}" data-view="${escAttr(m.view)}" data-canonical="${escAttr(canon)}">`);
  h = h.replace(/<title>[^<]*<\/title>/, `<title>${escText(m.title)}</title>`);
  h = h.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${escAttr(m.desc)}">`);
  h = h.replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${escAttr(m.title)}">`);
  h = h.replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${escAttr(m.desc)}">`);
  h = h.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${escAttr(canon)}">`);
  h = h.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${escAttr(canon)}">`);
  h = h.replace(/(<meta name="twitter:title" content=")[^"]*(">)/, `$1${escAttr(m.title)}$2`);
  h = h.replace(/(<meta name="twitter:description" content=")[^"]*(">)/, `$1${escAttr(m.desc)}$2`);
  if (m.guide) h = h.replace("<!--LP_GUIDE-->", () => tagForeign(fixNames(m.guide), m.tts));
  if (m.viewHTML) m = { ...m, viewHTML: fixNames(m.viewHTML) };
  if (m.ads) h = h.replace(/<html ([^>]*)>/, '<html $1 data-ads="1">');
  if (m.view && m.view !== "home" && m.viewHTML) {
    // activate the rendered view in static markup; the app re-renders it on boot
    h = h.replace('<section class="view active" id="view-home">', '<section class="view" id="view-home">');
    const re = new RegExp(`<section class="view" id="view-${m.view}">([\\s\\S]*?)</section>`);
    if (re.test(h)) h = h.replace(re, () => `<section class="view active" id="view-${m.view}">${m.viewHTML}</section>`);
  } else if (m.view === "home" && m.viewHTML) {
    h = h.replace(/<section class="view active" id="view-home">[\s\S]*?\n  <\/section>\n(?=\s*(?:<!--[\s\S]*?-->\s*)?<section class="view" id="view-lessons">)/, () => `<section class="view active" id="view-home">${m.viewHTML}</section>\n`);
  }
  return externalize(h, false);
}

// SEO/AI-crawler pass for every non-home page:
// - inactive app views (incl. the hidden homepage) move into <template> so non-JS crawlers only read this page's content;
//   a tiny inline script puts them back before the app boots, so in-app navigation still works.
// - exactly one h1: the home tagline is never an h1 off the home view; hubs get "Learn <language>"; other pages
//   promote the active view's first heading.
const RESTORE_VIEWS = '<script>document.querySelectorAll("template[data-lp-view]").forEach(function(t){t.parentNode.replaceChild(t.content,t)})</script>';
const SITE = "https://languagepath.org";
const ORG = { "@type": "Organization", "@id": SITE + "/#organization", name: "LanguagePath", url: SITE + "/" };
const plainTitle = t => String(t || "").replace(/\s*[|—]\s*LanguagePath\s*$/, "").trim();
function schemaFor(r, homeActive) {
  const segs = r.route.split("/").filter(Boolean), graph = [];
  const crumbs = [{ name: "LanguagePath", url: SITE + "/" }];
  if (segs.length > 1) crumbs.push({ name: segs[0] === "travel" ? "Travel phrases" : (r.langName || segs[0]), url: SITE + "/" + segs[0] });
  crumbs.push({ name: segs.length === 1 && homeActive && r.langName ? r.langName : (plainTitle(r.title) || segs[segs.length - 1]), url: SITE + r.route });
  graph.push({ "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.url })) });
  if (segs.length === 1 && homeActive && r.langName) graph.push({ "@type": "Course", "@id": SITE + r.route + "#course", name: `Learn ${r.langName} free`, description: r.desc, url: SITE + r.route,
    provider: ORG, isAccessibleForFree: true, inLanguage: "en", about: r.langName,
    offers: { "@type": "Offer", category: "Free", price: 0, priceCurrency: "USD" },
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online" } });
  return `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}</script>`;
}
function seoPost(r, h) {
  const homeActive = /<section class="view active" id="view-home">/.test(h);
  if (homeActive && r.langName) h = h.replace(/(<h1 class="t" style="margin:6px 0 10px">)Figure it out\. Say it\. (<em>Remember it\.<\/em><\/h1>)/, (m, a, b) => `${a}Learn ${escText(r.langName)}: figure it out, say it, ${b.replace("Remember", "remember")}`);
  if (!homeActive) h = h.replace(/<h1 class="t" style="margin:6px 0 10px">([\s\S]*?)<\/h1>/, '<p class="t" style="margin:6px 0 10px">$1</p>');
  h = h.replace(/(<section class="view" id="view-[a-z0-9-]+">)([\s\S]*?)(<\/section>)/g, (all, a, inner, c) => inner.trim() ? `${a}<template data-lp-view>${inner}</template>${c}` : all);
  if (h.includes("<template data-lp-view>")) h = h.replace(/<script src="\/assets\/v\/data\./, m => RESTORE_VIEWS + m);
  const visible = h.replace(/<template data-lp-view>[\s\S]*?<\/template>/g, "");
  h = h.replace("</head>", () => schemaFor(r, homeActive) + "</head>");
  if (!/<h1[\s>]/.test(visible)) h = h.replace(/(<section class="view active" id="view-[a-z0-9-]+">[\s\S]*?)<h2( class="vtitle")?([^>]*)>([\s\S]*?)<\/h2>/, (m, pre, vt, rest, txt) => `${pre}<h1 class="${vt ? "vtitle" : "lp-ph1"}"${rest}>${txt}</h1>`);
  return h;
}

(async () => {
  if (!CHROME) { console.error("No Chrome found; set CHROME_PATH"); process.exit(1); }
  fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist, { recursive: true });
  // copy static assets (everything the site serves) into dist/
  const skip = new Set(["dist", "private", "tools", "docs", "netlify", "node_modules", ".git", ".github", "guide", "README.md", ".gitignore", ".env.example", "package.json", "package-lock.json", "netlify.toml",
    // leftovers from the old Next.js version of the site: not part of the static site, never publish them
    "src", "prisma", "public", "scripts", "next.config.ts", "tsconfig.json", "eslint.config.mjs", "postcss.config.mjs", "vitest.config.ts"]);
  (function cp(src, dst) {
    for (const e of fs.readdirSync(src, { withFileTypes: true })) {
      if (skip.has(e.name) && src === root) continue;
      if (e.name.startsWith(".")) continue;
      const s = path.join(src, e.name), d = path.join(dst, e.name);
      if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); cp(s, d); } else fs.copyFileSync(s, d);
    }
  })(root, dist);

  prepAssets();
  const srv = await serve(); const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
  const report = []; const CONC = 6; let i = 0;
  async function worker() {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on("request", r => { const u = r.url(); (u.startsWith(base) || u.startsWith("data:")) ? r.continue() : r.abort(); });
    await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
    while (i < routes.length) {
      const route = routes[i++];
      try {
        await page.goto(base + route, { waitUntil: "networkidle0", timeout: 30000 });
        await new Promise(r => setTimeout(r, 150));
        const m = await page.evaluate(() => {
          const act = document.querySelector("section.view.active");
          const view = act ? act.id.replace(/^view-/, "") : "home";
          try { if (act && window.lpTagForeign) window.lpTagForeign(act); } catch (e) {}
          const clone = act ? act.cloneNode(true) : null;
          if (clone) clone.querySelectorAll("script,iframe,ins.adsbygoogle").forEach(n => n.remove());
          return {
            title: document.title,
            desc: (document.querySelector('meta[name="description"]') || {}).content || "",
            lang: document.documentElement.lang, dir: document.documentElement.getAttribute("dir"), packDir: document.documentElement.getAttribute("data-pack-dir"),
            view, viewHTML: clone ? clone.innerHTML : "",
            h1: (act && (act.querySelector("h1,h2") || {}).textContent || "").trim(),
            textLen: act ? act.innerText.length : 0,
            curated: (typeof CURATED !== "undefined" && typeof activeLang !== "undefined") ? (() => { const seg = location.pathname.split("/")[2]; const pk = (typeof PACKS !== "undefined" && PACKS[activeLang]) || {}; const k = Object.keys(CURATED).find(k => { const [a, b] = k.split("|"); return b === seg && (a === activeLang || a === pk.tts || a === (pk.tts || "").split("-")[0]); }); return k ? { title: CURATED[k].title, meta: CURATED[k].meta } : null; })() : null,
            tts: (typeof PACKS !== "undefined" && typeof activeLang !== "undefined" && PACKS[activeLang]) ? PACKS[activeLang].tts : "",
            langName: (typeof PACKS !== "undefined" && typeof activeLang !== "undefined" && PACKS[activeLang]) ? PACKS[activeLang].name : ""
          };
        });
        report.push({ route, ...m });
      } catch (e) { report.push({ route, error: String(e).slice(0, 200) }); }
    }
    await page.close();
  }
  await Promise.all(Array.from({ length: CONC }, worker));
  // Language list + lesson counts for the app-only route rewrites (_redirects)
  const pg = await browser.newPage(); await pg.goto(base + "/", { waitUntil: "networkidle0" });
  const langs = await pg.evaluate(() => Object.keys(PACKS).map(k => [k, (PACKS[k].lessons && PACKS[k].lessons.length) || 0]));
  await pg.evaluate(() => new Promise(r => ensureCourses(r)));
  const gdata = await pg.evaluate(() => { const packs = {}; for (const k of Object.keys(PACKS)) packs[k] = JSON.parse(JSON.stringify(PACKS[k]));
    const lifelines = {}, hears = {}; for (const c of TRAVEL) { lifelines[c.lang] = cityLifelines(c.lang); hears[c.lang] = cityHears(c.lang); }
    return { packs, curated: JSON.parse(JSON.stringify(CURATED)), travel: JSON.parse(JSON.stringify(TRAVEL)), lifelines, hears, trip: JSON.parse(JSON.stringify(TP_LANG_TRIP)), programs: Object.fromEntries(Object.entries(TP_PROGRAMS).map(([k, v]) => [k, v.link])), labels: Object.fromEntries(Object.entries(TP_PROGRAMS).map(([k, v]) => [k, v.label])), gocity: [...TP_GOCITY] }; });
  await browser.close(); srv.close();

  // Own descriptions for the city travel pages (they used to inherit the homepage text plus a path suffix).
  const CITY_LANG = { istanbul: "Turkish", madrid: "Spanish", barcelona: "Spanish", lisbon: "Portuguese", beijing: "Mandarin Chinese", shanghai: "Mandarin Chinese", dubai: "Arabic", "abu-dhabi": "Arabic" };
  for (const r of report) { const cm = r.route.match(/^\/travel\/[a-z-]+\/([a-z-]+)$/); if (!cm || !CITY_LANG[cm[1]]) continue;
    const city = cm[1].split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
    r.desc = `Free ${CITY_LANG[cm[1]]} phrases for ${city}: what to say at the airport, in taxis, hotels, restaurants and shops, with pronunciation and practice. No sign-up.`; }
  for (const r of report) if (r.route === "/travel") { r.title = "Travel phrases by city — speak the local language | LanguagePath"; r.desc = "Free pocket phrase guides for travellers: the sentences you actually need in Dubai, Istanbul, Lisbon, Madrid, Beijing and more, with pronunciation. No sign-up."; }
  // QA: hand-written distinct titles for app views that share a screen
  const TITLE_OVERRIDE = { "/path": "Your learning path — step-by-step language plan | LanguagePath", "/voyage": "Language voyage map: explore world languages | LanguagePath" };
  for (const r of report) if (TITLE_OVERRIDE[r.route]) r.title = TITLE_OVERRIDE[r.route];
  // Prefer curated topic titles/descriptions; then make every title unique.
  for (const r of report) if (r.curated && r.curated.title && !r.route.startsWith("/travel")) { r.title = r.curated.title + " — LanguagePath"; if (r.curated.meta) r.desc = r.curated.meta; }
  const seen = { [(shell.match(/<title>([^<]*)<\/title>/) || [])[1]]: [{ route: "/", title: "" }] };
  for (const r of report) if (!r.error && r.route !== "/") (seen[r.title] = seen[r.title] || []).push(r);
  for (const [t, rs] of Object.entries(seen)) if (rs.length > 1) for (const r of rs) {
    const segs = r.route.split("/").filter(Boolean).map(s => s.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()));
    r.title = t.replace(/ — LanguagePath$/, "") + " (" + segs.join(" · ") + ") — LanguagePath";
  }
  const descSeen = { [(shell.match(/<meta name="description" content="([^"]*)"/) || [])[1]]: 1 };
  for (const r of report) if (!r.error && r.route !== "/") { if (descSeen[r.desc]) r.desc = r.desc.replace(/\.?\s*$/, "") + " — " + r.route.split("/").filter(Boolean).join(" / ") + "."; descSeen[r.desc] = 1; }

  // Written guides + ad eligibility (only content-rich, mostly-unique pages may ever load ads)
  const guides = buildGuides(gdata);
  const scored = score(report.filter(r => !r.error && guides[r.route]).map(r => ({ route: r.route, kind: guides[r.route].kind,
    text: textOf(guides[r.route].html) + (r.view === "topic" ? " " + textOf(r.viewHTML || "") : "") })));
  for (const r of report) { r.guide = guides[r.route] ? guides[r.route].html : ""; r.ads = !!(scored[r.route] && scored[r.route].eligible); }
  fs.writeFileSync(path.join(dist, "ads-allowlist.json"), JSON.stringify(Object.entries(scored).map(([route, v]) => ({ route, ...v })), null, 1));
  for (const r of report) {
    if (r.error) continue;
    const out = r.route === "/" ? path.join(dist, "index.html") : path.join(dist, r.route + ".html"); // /x/y.html: Netlify serves /x/y with no trailing-slash 301
    fs.mkdirSync(path.dirname(out), { recursive: true });
    let outH = build(r.route, r); const tg = /<h1 class="t" style="margin:6px 0 10px">([\s\S]*?)<\/h1>/; // one h1 per page: home tagline is an h1 only when the home view is active
    if (!/<section class="view active" id="view-home"/.test(outH) && (outH.match(/<h1[\s>]/g) || []).length > 1) outH = outH.replace(tg, '<p class="t" style="margin:6px 0 10px">$1</p>');
    const tm = r.route.match(/^\/travel\/([a-z-]+)\/([a-z-]+)$/), TL = { istanbul: "Turkish", madrid: "Spanish", barcelona: "Spanish", lisbon: "Portuguese", beijing: "Mandarin Chinese", shanghai: "Mandarin Chinese", dubai: "Arabic", "abu-dhabi": "Arabic" };
    if (tm && TL[tm[2]]) { const L = TL[tm[2]], sub = ("guide_travel_" + tm[1] + "_" + tm[2]).replace(/-/g, "_"), anchor = '<h2 class="vtitle">🧠 How this works';
      const box = `<aside class="lp-tutor-slot" style="margin:18px 0;padding:12px 14px;border:1px solid #d9e1ec;border-radius:12px"><b>Practise ${L} with a real tutor before your trip</b><br>Book 1-to-1 ${L} lessons on italki and arrive ready to order, ask directions and bargain. <a href="https://www.italki.com/affshare?ref=af34057391" target="_blank" rel="sponsored nofollow noopener" onclick="tpClick('italki','${sub}')">Find a ${L} tutor on italki</a><p class="disc" style="font-size:12px;margin:6px 0 0">This is a partner link. LanguagePath may earn a commission if you book through it, at no extra cost to you.</p></aside>`;
      if (!outH.includes(anchor)) throw new Error("italki anchor missing on " + r.route); outH = outH.replace(anchor, box + anchor); }
    if (r.route !== "/") outH = seoPost(r, outH);
    fs.writeFileSync(out, outH);
  }
  // Real 404 page (static, no app boot so it never renders a fake page)
  fs.copyFileSync(path.join(root, "404.html"), path.join(dist, "404.html"));
  // App-only top-level views get their own static head (unique title/description/og/canonical) instead of the homepage's.
  const SHELL_HEADS = {
    seeit: ["See It — picture-based language practice | LanguagePath", "Practise vocabulary visually: see an object or scene, say the word aloud in your target language, then reveal and check. Free, no account."],
    reallife: ["Real Life — practise everyday conversations | LanguagePath", "Role-play real situations such as shops, taxis, cafés and introductions in your target language. Speak, reveal, check. Free, no account."],
    join: ["Join LanguagePath — get involved", "Get involved with LanguagePath, the free language trainer for learning by reasoning out real sentences.", 1],
    request: ["Request a language or feature | LanguagePath", "Ask LanguagePath to add a language, topic or feature to the free language trainer.", 1],
    admin: ["Admin | LanguagePath", "LanguagePath administration page.", 1]
  };
  { const shell = fs.readFileSync(path.join(dist, "index.html"), "utf8"); const A = t => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    for (const [v, [t, d, noidx]] of Object.entries(SHELL_HEADS)) { if (fs.existsSync(path.join(dist, v + ".html"))) continue; const u = "https://languagepath.org/" + v;
      let h = shell.replace(/<title>[^<]*<\/title>/, "<title>" + A(t) + "</title>")
        .replace(/(<meta name="description" content=")[^"]*/, "$1" + A(d)).replace(/(<meta property="og:title" content=")[^"]*/, "$1" + A(t))
        .replace(/(<meta property="og:description" content=")[^"]*/, "$1" + A(d)).replace(/(<meta property="og:url" content=")[^"]*/, "$1" + u)
        .replace(/(<link rel="canonical" href=")[^"]*/, "$1" + u);
      if (noidx) h = h.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">');
      fs.writeFileSync(path.join(dist, v + ".html"), h); } }
  // _redirects: prerendered files are served as-is (Netlify serves /x/index.html for /x).
  // App-only views that are not prerendered rewrite to the shell; anything else gets the real 404.
  const APP_VIEWS = ["join", "request", "admin", "learn", "recall", "build", "shadow", "quiz", "chat", "chunks", "progress", "path", "map", "voyage", "topic", "beginner", "pronunciation", "listening", "phrases", "grammar", "conversations", "seeit", "reallife", "travel"];
  const rules = ["# Generated by tools/prerender.js; do not edit by hand.", "# App-only routes (not prerendered) -> app shell. Unknown URLs fall through to /404.html (real 404)."];
  for (const top of ["join", "request", "admin", "seeit", "reallife", "path", "voyage", "map", "learn", "travel"]) if (!fs.existsSync(path.join(dist, top + ".html"))) rules.push(`/${top}  /index.html  200`);
  for (const [lang, n] of langs) {
    for (const v of APP_VIEWS) if (!fs.existsSync(path.join(dist, lang, v + ".html"))) rules.push(`/${lang}/${v}  /${lang}.html  200`);
    const max = Math.max(n, 40);
    for (let k = 1; k <= max; k++) rules.push(`/${lang}/lesson-${k}  /${lang}/lessons.html  200`);
  }
  // Two-letter language codes people type (/de, /es, /ja ...) go to the course hub; existing routes always win.
  const ISO = { es: "spanish", zh: "mandarin", ar: "arabic", fr: "french", de: "german", pt: "portuguese", te: "telugu", fa: "farsi", bn: "bengali", nl: "dutch", el: "greek", gu: "gujarati", he: "hebrew", hi: "hindi", id: "indonesian", it: "italian", ja: "japanese", kn: "kannada", ko: "korean", ms: "malay", mr: "marathi", pl: "polish", pa: "punjabi", ro: "romanian", ru: "russian", sw: "swahili", sv: "swedish", ta: "tamil", th: "thai", uk: "ukrainian", ur: "urdu", vi: "vietnamese", tl: "tagalog", jv: "javanese", ha: "hausa", my: "burmese", az: "azerbaijani", am: "amharic", ne: "nepali", sr: "serbian", si: "sinhala", km: "khmer", lo: "lao", hu: "hungarian", zu: "zulu", cs: "czech", bg: "bulgarian", hy: "armenian", ka: "georgian", so: "somali", yo: "yoruba", ig: "igbo", ca: "catalan", fi: "finnish", da: "danish", no: "norwegian", ml: "malayalam", or: "odia", ps: "pashto", uz: "uzbek", om: "oromo", su: "sundanese", ku: "kurdish", af: "afrikaans", kk: "kazakh", sk: "slovak", be: "belarusian" };
  rules.push("# Two-letter language codes -> course hub");
  for (const [code, slug] of Object.entries(ISO)) {
    if (!fs.existsSync(path.join(dist, slug + ".html"))) continue;
    if (fs.existsSync(path.join(dist, code + ".html")) || fs.existsSync(path.join(dist, code)) || fs.existsSync(path.join(root, code))) continue;
    rules.unshift(`/${code}/*  /${slug}/:splat  301`); rules.unshift(`/${code}  /${slug}  301`);
  }
  fs.writeFileSync(path.join(dist, "_redirects"), rules.join("\n") + "\n");
  fs.writeFileSync(path.join(dist, "prerender-report.json"), JSON.stringify(report.map(({ viewHTML, curated, guide, ...r }) => r), null, 1));
  const bad = report.filter(r => r.error || r.textLen < 80);
  console.log(`PRERENDER: ${report.length - report.filter(r => r.error).length}/${routes.length} routes written to dist/; ${bad.length} errors/thin pages`);
  bad.slice(0, 20).forEach(r => console.log("  " + r.route + " " + (r.error || ("thin text " + r.textLen))));
  if (report.some(r => r.error)) process.exit(1);
})();
