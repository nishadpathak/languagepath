// Shared OpenRouter call for AI practice and the TEF/TCF grader.
// Runs on free models; the account allows a limited number of free requests per day.
// Env: OPENROUTER_API_KEY (or AI_API_KEY); AI_MODEL optionally overrides the first choice.
const FREE_MODELS = ["google/gemma-4-31b-it:free", "z-ai/glm-5.3:free", "nvidia/nemotron-3.5-lightning:free"];

export async function chat(key, messages, maxTokens, temperature) {
  const first = process.env.AI_MODEL || FREE_MODELS[0];
  const models = [first, ...FREE_MODELS.filter(m => m !== first)].slice(0, 3);
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + key },
    body: JSON.stringify({ models, messages, max_tokens: maxTokens, temperature, reasoning: { exclude: true } }),
  });
  const data = await r.json().catch(() => ({}));
  const text = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || "";
  if (!r.ok || !text.trim()) {
    console.warn("ai upstream", r.status, data.error && data.error.message);
    return { ok: false, status: r.ok ? 502 : r.status };
  }
  return { ok: true, text, model: data.model };
}
