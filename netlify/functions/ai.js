// LanguagePath AI proxy (Netlify Function v2 — Web Standard Request/Response).
// Keeps the LLM API key server-side so it is never exposed in the public JS bundle.
// Client sends an Anthropic-shaped request; we translate to OpenRouter and back.
// Free models only, with a site-wide daily cap so free practice cannot use up the requests the paid grader needs,
// and a per-visitor daily cap (hashed IP) so one visitor cannot use up the whole day.
// A valid Pro licence key (x-lp-key) gets its own daily cap instead, matching what pro.html sells.
// Env vars (set in Netlify — never commit): OPENROUTER_API_KEY, AI_MODEL.

import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import { chat } from "./lib/ai.mjs";
import { readLicense } from "./lib/license.mjs";
import { getSession } from "./lib/store.mjs";

const DAILY_PRACTICE = 30, DAILY_PER_VISITOR = 10, DAILY_PRO = 100, MAX_INPUT = 20000, MAX_OUT = 1600;

// Returns the purchase id for a valid, unexpired Pro key, otherwise null.
async function proLicence(key) {
  let p = null; try { p = readLicense(key); } catch (e) {}
  if (!p || p.kind !== "pro") return null;
  let rec = null; try { rec = p.sid && await getSession(p.sid); } catch (e) {}
  const exp = rec ? rec.expiry : p.exp;
  return exp && exp > Date.now() / 1000 ? String(p.sid || key) : null;
}

// Best-effort counters (UTC day). If storage fails, practice still works.
// Returns null when allowed, otherwise the message to show.
async function overCap(req, context) {
  try {
    const store = getStore({ name: "lp-ai-usage", consistency: "strong" });
    const day = new Date().toISOString().slice(0, 10);
    const pro = await proLicence(req.headers.get("x-lp-key") || "");
    if (pro) {
      const k = day + ":pro:" + crypto.createHash("sha256").update(pro).digest("hex").slice(0, 32);
      const n = (await store.get(k, { type: "json" }))?.n || 0;
      if (n >= DAILY_PRO) return "You have reached today's AI practice limit. It resets at midnight UTC.";
      await store.setJSON(k, { n: n + 1 });
      return null;
    }
    const ip = (context && context.ip) || req.headers.get("x-nf-client-connection-ip") || "unknown";
    const who = day + ":" + crypto.createHmac("sha256", process.env.LICENSE_SECRET || "lp").update("ai:" + ip).digest("hex").slice(0, 32);
    const mine = (await store.get(who, { type: "json" }))?.n || 0;
    if (mine >= DAILY_PER_VISITOR) return "You have used today's free AI practice. Please come back tomorrow.";
    const used = (await store.get(day, { type: "json" }))?.n || 0;
    if (used >= DAILY_PRACTICE) return "AI practice has reached today's limit. Please try again tomorrow.";
    await store.setJSON(who, { n: mine + 1 });
    await store.setJSON(day, { n: used + 1 });
  } catch (e) {}
  return null;
}

export default async function handler(req, context) {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

  let body;
  try { body = await req.json(); } catch (e) { return Response.json({ error: { message: "Bad JSON" } }, { status: 400 }); }

  const key = process.env.OPENROUTER_API_KEY || process.env.AI_API_KEY;
  if (!key) return Response.json({ error: { message: "AI is temporarily unavailable." } }, { status: 500 });

  const messages = [];
  const ctx = typeof body.context === "string" && body.context.trim() ? body.context : "";
  let sys = body.system || "";
  if (ctx) {
    sys = (sys ? sys + "\n" : "") +
      "IMPORTANT — lesson-aware practice. The learner knows only these words/phrases so far:\n" + ctx +
      "\nBuild replies using almost exclusively these. Keep everything at a beginner level. " +
      "After the target-language reply, add a short line starting with '↳ ' giving a brief English hint.";
  }
  if (sys) messages.push({ role: "system", content: sys });
  (body.messages || []).forEach(m => messages.push({ role: m.role, content: typeof m.content === "string" ? m.content : JSON.stringify(m.content) }));

  if (JSON.stringify(messages).length > MAX_INPUT) return Response.json({ error: { message: "That message is too long." } }, { status: 413 });
  const capped = await overCap(req, context);
  if (capped) return Response.json({ error: { message: capped } }, { status: 429 });

  try {
    const maxTokens = Math.min(Math.max(Number(body.max_tokens) || 400, 1), MAX_OUT);
    const out = await chat(key, messages, maxTokens);
    if (!out.ok) return Response.json({ error: { message: "AI practice is temporarily unavailable." } }, { status: out.status === 429 ? 429 : 502 });
    return Response.json({ content: [{ type: "text", text: out.text }] });
  } catch (e) {
    return Response.json({ error: { message: "AI practice is temporarily unavailable." } }, { status: 500 });
  }
}
