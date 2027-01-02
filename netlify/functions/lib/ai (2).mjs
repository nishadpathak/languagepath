// Shared OpenRouter call for AI practice and the TEF/TCF grader.
// Runs on free models; the account allows a limited number of free requests per day.
// Models are tried in order inside one time budget (the gateway drops slow requests at about 30 s).
// Env: OPENROUTER_API_KEY (or AI_API_KEY); AI_MODEL optionally overrides the first choice.
const FREE_MODELS = [
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", effort: "none" },
  { id: "z-ai/glm-5.3:free", effort: "low" },
  { id: "nvidia/nemotron-3.5-lightning:free", effort: "none" },
];
const BUDGET_MS = 25000;

export async function chat(key, messages, maxTokens, temperature) {
  const list = process.env.AI_MODEL ? [{ id: process.env.AI_MODEL }, ...FREE_MODELS] : FREE_MODELS;
  const deadline = Date.now() + BUDGET_MS;
  let status = 502;
  for (const m of list) {
    const left = deadline - Date.now();
    if (left < 3000) break;
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + key },
        body: JSON.stringify({ model: m.id, messages, max_tokens: maxTokens, temperature, ...(m.effort ? { reasoning: { effort: m.effort } } : {}) }),
        signal: AbortSignal.timeout(left),
      });
      const data = await r.json().catch(() => ({}));
      const text = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || "";
      if (r.ok && text.trim()) return { ok: true, text, model: m.id };
      status = r.ok ? 502 : r.status;
      console.warn("ai upstream", m.id, r.status, data.error && data.error.message);
    } catch (e) {
      console.warn("ai upstream", m.id, String(e));
    }
  }
  return { ok: false, status };
}
