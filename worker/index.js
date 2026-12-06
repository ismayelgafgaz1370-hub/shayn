const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const MAX_BODY_BYTES = 96 * 1024;
const DEFAULT_TIMEOUT_MS = 25000;
const SHAYN_WORKER_BUILD = '132';

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extraHeaders } });
}
function allowedOrigins(env) {
  const configured = String(env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean);
  return [...new Set([
    "https://ismayelgafgaz1370-hub.github.io",
    ...configured
  ])];
}
function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = allowedOrigins(env);
  const headers = { "Vary": "Origin", "Access-Control-Allow-Methods": "POST, GET, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Shayn-Client", "Access-Control-Max-Age": "86400" };
  if (allowed.includes(origin) || origin === "") headers["Access-Control-Allow-Origin"] = origin || "*";
  return headers;
}
function isAllowedOrigin(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  return allowedOrigins(env).includes(origin);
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
  let primary = providerConfig(env, route);
  // Groq retired/removed some legacy models. Keep Shayn on a current Groq model
  // when an old llama model is still present in Worker environment variables.
  if (primary && route === "fast" && /api\.groq\.com$/i.test(primary.base) && /llama-3\.1-8b-instant/i.test(primary.model)) {
    primary = { ...primary, model: env.GROQ_MODEL || "openai/gpt-oss-20b" };
  }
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
      return json({ service: "shayn-ai-gateway", status: "online", build: SHAYN_WORKER_BUILD, providersConfigured: !!providerConfig(env, "fast"), replicateRelay: true, timestamp: new Date().toISOString() }, 200, { ...headers, "x-shayn-stage": "health", "x-shayn-build": SHAYN_WORKER_BUILD });
    }

    // Replicate relay for Shayn image generation. The browser may be unable
    // to call Replicate directly because of CORS/network restrictions, so
    // the same protected Worker can forward the request to Replicate.
    const replicateMatch = url.pathname.match(/^\/v1\/replicate(\/.*)?$/);
    if (replicateMatch && (request.method === "GET" || request.method === "POST")) {
      const requestId = crypto.randomUUID();
      const relayHeaders = new Headers(headers);
      relayHeaders.set("x-shayn-request-id", requestId);
      relayHeaders.set("x-shayn-stage", "replicate-relay");

      if (!isAllowedOrigin(request, env)) {
        relayHeaders.set("x-shayn-failure-stage", "origin-check");
        return json({ error: "origin_not_allowed", stage: "origin-check", requestId }, 403, relayHeaders);
      }
      if (!(await enforceRateLimit(request, env))) {
        relayHeaders.set("x-shayn-failure-stage", "rate-limit");
        return json({ error: "rate_limit_exceeded", stage: "rate-limit", requestId }, 429, relayHeaders);
      }

      const upstreamPath = replicateMatch[1] || "";
      const upstreamUrl = "https://api.replicate.com" + upstreamPath + url.search;
      relayHeaders.set("x-shayn-upstream-url", "https://api.replicate.com" + upstreamPath);

      const upstreamHeaders = new Headers();
      for (const [name, value] of request.headers) {
        const lower = name.toLowerCase();
        if (lower === "authorization" || lower === "content-type" || lower === "prefer" || lower === "cancel-after") {
          upstreamHeaders.set(name, value);
        }
      }

      const init = { method: request.method, headers: upstreamHeaders };
      if (request.method === "POST") init.body = await request.arrayBuffer();

      try {
        const upstream = await fetch(upstreamUrl, init);
        relayHeaders.set("x-shayn-upstream-status", String(upstream.status));
        relayHeaders.set("x-shayn-upstream-ok", upstream.ok ? "1" : "0");
        const responseHeaders = new Headers(relayHeaders);
        responseHeaders.set("content-type", upstream.headers.get("content-type") || "application/json");
        const upstreamRequestId = upstream.headers.get("x-request-id");
        if (upstreamRequestId) responseHeaders.set("x-shayn-upstream-request-id", upstreamRequestId);
        return new Response(upstream.body, {
          status: upstream.status,
          statusText: upstream.statusText,
          headers: responseHeaders
        });
      } catch (error) {
        relayHeaders.set("x-shayn-failure-stage", "replicate-fetch");
        return json({
          error: "replicate_upstream_failed",
          stage: "replicate-fetch",
          requestId,
          detail: String(error?.message || error).slice(0, 300)
        }, 502, relayHeaders);
      }
    }

    // Vision relay: keep Groq off the browser path and return proper CORS diagnostics.
    if (request.method === "POST" && url.pathname === "/v1/groq") {
      const requestId = crypto.randomUUID();
      if (!isAllowedOrigin(request, env)) return json({ error: "origin_not_allowed", stage: "origin-check", requestId }, 403, headers);
      if (!(await enforceRateLimit(request, env))) return json({ error: "rate_limit_exceeded", stage: "rate-limit", requestId }, 429, headers);
      const raw = await request.text();
      if (raw.length > MAX_BODY_BYTES) return json({ error: "request_too_large", requestId }, 413, headers);
      let input;
      try { input = JSON.parse(raw); } catch { return json({ error: "invalid_json", requestId }, 400, headers); }
      if (!Array.isArray(input.messages) || !input.messages.length) return json({ error: "invalid_messages", requestId }, 400, headers);
      const envKey = env.VISION_API_KEY || env.GROQ_API_KEY || env.PRIMARY_API_KEY;
      const supplied = request.headers.get("Authorization") || "";
      const auth = envKey ? "Bearer " + envKey : supplied;
      if (!auth || !/^Bearer\\s+\\S+$/i.test(auth)) return json({ error: "vision_api_key_missing", requestId }, 503, headers);
      const model = String(input.model || env.VISION_MODEL || "qwen/qwen3.8-27b");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort("vision_timeout"), 30000);
      try {
        const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST", signal: controller.signal,
          headers: { "Authorization": auth, "Content-Type": "application/json" },
          body: JSON.stringify({ ...input, model })
        });
        const body = await upstream.text();
        const out = new Response(body, { status: upstream.status, statusText: upstream.statusText, headers: { ...headers, "content-type": upstream.headers.get("content-type") || "application/json", "x-shayn-request-id": requestId, "x-shayn-stage": "groq-vision-relay" } });
        return out;
      } catch (error) {
        return json({ error: "groq_upstream_failed", stage: "groq-fetch", requestId, detail: String(error?.message || error).slice(0, 300) }, 502, headers);
      } finally { clearTimeout(timer); }
    }

    // OpenAI Realtime client-secret relay. The browser may provide a standard API key
    // for this short test, but the key is used only server-side to mint a short-lived
    // client secret and is never embedded in the realtime session itself.
    if (request.method === "POST" && url.pathname === "/v1/realtime/client_secrets") {
      const requestId = crypto.randomUUID();
      if (!isAllowedOrigin(request, env)) return json({ error: "origin_not_allowed", stage: "origin-check", requestId }, 403, headers);
      if (!(await enforceRateLimit(request, env))) return json({ error: "rate_limit_exceeded", stage: "rate-limit", requestId }, 429, headers);
      const supplied = request.headers.get("Authorization") || "";
      const envKey = env.OPENAI_API_KEY || "";
      const auth = envKey ? "Bearer " + envKey : supplied;
      if (!auth || !/^Bearer\\s+sk-[A-Za-z0-9_-]+$/i.test(auth)) return json({ error: "openai_api_key_missing", requestId }, 503, headers);
      let input = {};
      try { input = await request.json(); } catch (_) {}
      const session = {
        type: "realtime",
        model: String(input.model || env.OPENAI_REALTIME_MODEL || "gpt-realtime-2.1"),
        instructions: String(input.instructions || "تو شاین هستی؛ یک دستیار فارسی صمیمی و طبیعی. کوتاه و مستقیم جواب بده. وسط مکالمه کاربر را قطع نکن مگر لازم باشد. با لحن طبیعی و دوستانه صحبت کن."),
        audio: { output: { voice: String(input.voice || env.OPENAI_REALTIME_VOICE || "alloy") } }
      };
      try {
        const upstream = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
          method: "POST",
          headers: { "Authorization": auth, "Content-Type": "application/json" },
          body: JSON.stringify({ expires_after: { anchor: "created_at", seconds: 600 }, session })
        });
        const body = await upstream.text();
        return new Response(body, { status: upstream.status, statusText: upstream.statusText, headers: { ...headers, "content-type": upstream.headers.get("content-type") || "application/json", "x-shayn-request-id": requestId, "x-shayn-stage": "openai-realtime-client-secret" } });
      } catch (error) {
        return json({ error: "openai_realtime_upstream_failed", stage: "openai-fetch", requestId, detail: String(error?.message || error).slice(0, 300) }, 502, headers);
      }
    }

    if (request.method === "POST" && url.pathname === "/v1/chat") {
      const requestId = crypto.randomUUID();
      try {
        const response = await handleChat(request, env);
        const diagnosticHeaders = new Headers(response.headers);
        diagnosticHeaders.set("x-shayn-request-id", requestId);
        diagnosticHeaders.set("x-shayn-stage", "chat-gateway");
        if (!response.ok) diagnosticHeaders.set("x-shayn-failure-stage", "provider");
        return new Response(response.body, { status: response.status, statusText: response.statusText, headers: diagnosticHeaders });
      } catch (error) {
        const diagnosticHeaders = new Headers(headers);
        diagnosticHeaders.set("x-shayn-request-id", requestId);
        diagnosticHeaders.set("x-shayn-stage", "chat-gateway");
        diagnosticHeaders.set("x-shayn-failure-stage", "worker-exception");
        return json({
          error: "worker_exception",
          stage: "worker-exception",
          requestId,
          detail: String(error?.message || error).slice(0, 500)
        }, 500, diagnosticHeaders);
      }
    }
    return json({ error: "not_found", stage: "router", path: url.pathname }, 404, headers);
  }
};
