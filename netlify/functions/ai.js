// LanguagePath AI proxy (Netlify Function v2 — Web Standard Request/Response).
// Keeps the LLM API key server-side so it is never exposed in the public JS bundle.
// Client sends an Anthropic-shaped request; we translate to OpenRouter and back.
// Free models only, with a daily cap so free practice cannot use up the requests the paid grader needs.
// Env vars (set in Netlify — never commit): OPENROUTER_API_KEY, AI_MODEL.

import { getStore } from "@netlify/blobs";
import { chat } from "./lib/ai.mjs";

const DAILY_PRACTICE = 30, MAX_INPUT = 20000, MAX_OUT = 1600;

// Best-effort counter (UTC day). If storage fails, practice still works.
async function underDailyCap() {
  try {
    const store = getStore({ name: "lp-ai-usage", consistency: "strong" });
    const day = new Date().toISOString().slice(0, 10);
    const used = (await store.get(day, { type: "json" }))?.n || 0;
    if (used >= DAILY_PRACTICE) return false;
    await store.setJSON(day, { n: used + 1 });
  } catch (e) {}
  return true;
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
  if (!(await underDailyCap())) return Response.json({ error: { message: "AI practice has reached today's limit. Please try again tomorrow." } }, { status: 429 });

  try {
    const maxTokens = Math.min(Math.max(Number(body.max_tokens) || 400, 1), MAX_OUT);
    const out = await chat(key, messages, maxTokens);
    if (!out.ok) return Response.json({ error: { message: "AI practice is temporarily unavailable." } }, { status: out.status === 429 ? 429 : 502 });
    return Response.json({ content: [{ type: "text", text: out.text }] });
  } catch (e) {
    return Response.json({ error: { message: "AI practice is temporarily unavailable." } }, { status: 500 });
  }
}
