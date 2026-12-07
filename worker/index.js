const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const MAX_BODY_BYTES = 96 * 1024;
const DEFAULT_TIMEOUT_MS = 25000;

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extraHeaders } });
}
function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean);
  const headers = { "Vary": "Origin", "Access-Control-Allow-Methods": "POST, GET, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Shayn-Client", "Access-Control-Max-Age": "86400" };
  if (allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}
function isAllowedOrigin(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean);
  return allowed.includes(origin);
}
function classifyTask(messages) {
  const text = messages.map(m => typeof m.content === "string" ? m.content : "").join("\n").toLowerCase();
  const complex = /(برنامه.?نویس|کدنویس|معمار|تحلیل عمیق|مرحله.?به.?مرحله|چندمرحله|مقایسه|استدلال|طراحی سیستم|اشکال.?زدایی|دیباگ|تحقیق جامع|اجرا کن|انجام بده|برنامه.?ریزی|قرارداد|حقوقی|مالی)/i.test(text)
    || text.length > 1800;
  const vision = messages.some(m => Array.isArray(m.content) && m.content.some(p => p && p.type === "image_url"));
  return vision ? "vision" : complex ? "reasoning" : "fast";
}
function providerConfig(env, kind) {
  const prefix = kind === "reasoning" ? "REASONING" : kind === "vision" ? "VISION" : "FAST";
  const key = env[prefix + "_API_KEY"] || env.PRIMARY_API_KEY;
  const base = env[prefix + "_API_BASE_URL"] || env.PRIMARY_API_BASE_URL;
  const model = env[prefix + "_MODEL"] || env.PRIMARY_MODEL;
  const path = env[prefix + "_CHAT_PATH"] || env.PRIMARY_CHAT_PATH || "/chat/completions";
  return key && base && model ? { key, base: base.replace(/\/+$/, ""), model, path } : null;
}
function fallbackConfig(env, excluded) {
  const candidates = ["FALLBACK", "SECONDARY"];
  for (const prefix of candidates) {
    const item = {
      key: env[prefix + "_API_KEY"], base: env[prefix + "_API_BASE_URL"],
      model: env[prefix + "_MODEL"], path: env[prefix + "_CHAT_PATH"] || "/chat/completions"
    };
    if (item.key && item.base && item.model && item.base !== excluded?.base) {
      item.base = item.base.replace(/\/+$/, "");
      return item;
    }
  }
  return null;
}
async function callProvider(provider, payload, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("provider_timeout"), timeoutMs);
  try {
    const response = await fetch(provider.base + provider.path, {
      method: "POST", signal: controller.signal,
      headers: { "Authorization": "Bearer " + provider.key, "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, model: provider.model })
    });
    const body = await response.text();
    if (!response.ok) throw new Error("provider_http_" + response.status + ": " + body.slice(0, 700));
    let data;
    try { data = JSON.parse(body); } catch { throw new Error("provider_invalid_json"); }
    const answer = data.choices?.[0]?.message?.content;
    if (!answer) throw new Error("provider_empty_response");
    return { answer, model: provider.model, usage: data.usage || null };
  } finally { clearTimeout(timer); }
}
async function enforceRateLimit(request, env) {
  if (!env.CACHE) return true;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = "rate:" + ip;
  const current = Number(await env.CACHE.get(key) || 0);
  const limit = Math.max(5, Number(env.RATE_LIMIT_PER_MINUTE) || 30);
  if (current >= limit) return false;
  await env.CACHE.put(key, String(current + 1), { expirationTtl: 60 });
  return true;
}
async function recordEvent(env, event) {
  if (!env.DB) return;
  try {
    await env.DB.prepare("INSERT INTO gateway_events (created_at, route, provider, model, success, latency_ms, error_code) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(new Date().toISOString(), event.route, event.provider, event.model, event.success ? 1 : 0, event.latencyMs, event.errorCode || null).run();
  } catch (error) { console.warn("Shayn telemetry write failed", error?.message || error); }
}
async function handleImageGeneration(request, env) {
  if (!isAllowedOrigin(request, env)) return json({ error: "origin_not_allowed" }, 403, corsHeaders(request, env));
  if (!(await enforceRateLimit(request, env))) return json({ error: "rate_limit_exceeded" }, 429, corsHeaders(request, env));
  const token = env.REPLICATE_API_KEY;
  if (!token) return json({ error: "replicate_not_configured" }, 503, corsHeaders(request, env));
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return json({ error: "request_too_large" }, 413, corsHeaders(request, env));
  let input;
  try { input = JSON.parse(raw); } catch { return json({ error: "invalid_json" }, 400, corsHeaders(request, env)); }
  const prompt = String(input.prompt || "").trim();
  const model = String(input.model || "black-forest-labs/flux-schnell").trim();
  if (!prompt) return json({ error: "prompt_required" }, 400, corsHeaders(request, env));
  if (!/^[a-z0-9._-]+\/[a-z0-9._-]+$/i.test(model)) return json({ error: "invalid_model" }, 400, corsHeaders(request, env));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("replicate_timeout"), 25000);
  try {
    const response = await fetch("https://api.replicate.com/v1/models/" + model + "/predictions", {
      method: "POST",
      signal: controller.signal,
      headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json", "Prefer": "wait=5" },
      body: JSON.stringify({ input: { prompt } })
    });
    const body = await response.text();
    if (!response.ok) return json({ error: "replicate_http_" + response.status, detail: body.slice(0, 800) }, response.status >= 400 && response.status < 500 ? response.status : 502, corsHeaders(request, env));
    let data;
    try { data = JSON.parse(body); } catch { return json({ error: "replicate_invalid_json" }, 502, corsHeaders(request, env)); }
    return json({ success: true, prediction: data }, 200, corsHeaders(request, env));
  } catch (error) {
    return json({ error: "replicate_network_error", detail: String(error?.message || error).slice(0, 500) }, 502, corsHeaders(request, env));
  } finally { clearTimeout(timer); }
}
async function handleImageStatus(request, env, predictionId) {
  if (!isAllowedOrigin(request, env)) return json({ error: "origin_not_allowed" }, 403, corsHeaders(request, env));
  const token = env.REPLICATE_API_KEY;
  if (!token) return json({ error: "replicate_not_configured" }, 503, corsHeaders(request, env));
  const id = String(predictionId || "").trim();
  if (!/^[a-z0-9_-]+$/i.test(id)) return json({ error: "invalid_prediction_id" }, 400, corsHeaders(request, env));
  try {
    const response = await fetch("https://api.replicate.com/v1/predictions/" + encodeURIComponent(id), {
      headers: { "Authorization": "Bearer " + token }
    });
    const body = await response.text();
    if (!response.ok) return json({ error: "replicate_http_" + response.status, detail: body.slice(0, 800) }, response.status >= 400 && response.status < 500 ? response.status : 502, corsHeaders(request, env));
    let data;
    try { data = JSON.parse(body); } catch { return json({ error: "replicate_invalid_json" }, 502, corsHeaders(request, env)); }
    return json({ success: true, prediction: data }, 200, corsHeaders(request, env));
  } catch (error) {
    return json({ error: "replicate_network_error", detail: String(error?.message || error).slice(0, 500) }, 502, corsHeaders(request, env));
  }
}
async function handleChat(request, env) {
  if (!isAllowedOrigin(request, env)) return json({ error: "origin_not_allowed" }, 403, corsHeaders(request, env));
  if (env.SHAYN_GATEWAY_TOKEN) {
    const supplied = request.headers.get("Authorization") || "";
    if (supplied !== "Bearer " + env.SHAYN_GATEWAY_TOKEN) return json({ error: "unauthorized" }, 401, corsHeaders(request, env));
  }
  if (!(await enforceRateLimit(request, env))) return json({ error: "rate_limit_exceeded" }, 429, corsHeaders(request, env));
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return json({ error: "request_too_large" }, 413, corsHeaders(request, env));
  let input;
  try { input = JSON.parse(raw); } catch { return json({ error: "invalid_json" }, 400, corsHeaders(request, env)); }
  if (!Array.isArray(input.messages) || input.messages.length < 1 || input.messages.length > 40) return json({ error: "invalid_messages" }, 400, corsHeaders(request, env));
  const messages = input.messages.filter(m => m && ["system", "user", "assistant"].includes(m.role) && (typeof m.content === "string" || Array.isArray(m.content)));
  if (!messages.length || messages.length !== input.messages.length) return json({ error: "invalid_message_shape" }, 400, corsHeaders(request, env));
  const route = classifyTask(messages);
  const primary = providerConfig(env, route);
  if (!primary) return json({ error: "provider_not_configured", route }, 503, corsHeaders(request, env));
  const fallback = fallbackConfig(env, primary);
  const payload = {
    messages,
    temperature: Number.isFinite(input.temperature) ? Math.min(1.2, Math.max(0, input.temperature)) : 0.5,
    max_tokens: Math.min(6000, Math.max(128, Number(input.max_tokens) || 1600))
  };
  const started = Date.now();
  let selected = primary;
  try {
    const result = await callProvider(primary, payload);
    await recordEvent(env, { route, provider: primary.base, model: result.model, success: true, latencyMs: Date.now() - started });
    return json({ success: true, reply: result.answer, route, model: result.model, fallbackUsed: false, usage: result.usage }, 200, corsHeaders(request, env));
  } catch (primaryError) {
    if (!fallback) {
      await recordEvent(env, { route, provider: primary.base, model: primary.model, success: false, latencyMs: Date.now() - started, errorCode: String(primaryError.message).slice(0, 120) });
      return json({ error: "all_providers_failed", detail: String(primaryError.message).slice(0, 500), route }, 502, corsHeaders(request, env));
    }
    selected = fallback;
    try {
      const result = await callProvider(fallback, payload);
      await recordEvent(env, { route, provider: fallback.base, model: result.model, success: true, latencyMs: Date.now() - started });
      return json({ success: true, reply: result.answer, route, model: result.model, fallbackUsed: true, usage: result.usage }, 200, corsHeaders(request, env));
    } catch (fallbackError) {
      await recordEvent(env, { route, provider: selected.base, model: selected.model, success: false, latencyMs: Date.now() - started, errorCode: String(fallbackError.message).slice(0, 120) });
      return json({ error: "all_providers_failed", detail: String(fallbackError.message).slice(0, 500), route }, 502, corsHeaders(request, env));
    }
  }
}
export default {
  async fetch(request, env) {
    const headers = corsHeaders(request, env);
    if (request.method === "OPTIONS") {
      if (!isAllowedOrigin(request, env)) return new Response(null, { status: 403, headers });
      return new Response(null, { status: 204, headers });
    }
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ service: "shayn-ai-gateway", status: "online", providersConfigured: !!providerConfig(env, "fast"), timestamp: new Date().toISOString() }, 200, headers);
    }
    if (request.method === "POST" && url.pathname === "/v1/chat") return handleChat(request, env);
    if (request.method === "POST" && url.pathname === "/v1/image") return handleImageGeneration(request, env);
    if (request.method === "GET" && url.pathname.startsWith("/v1/image/")) return handleImageStatus(request, env, url.pathname.split("/").pop());
    return json({ error: "not_found" }, 404, headers);
  }
};
