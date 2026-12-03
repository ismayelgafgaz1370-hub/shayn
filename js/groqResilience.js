// Shayn Groq resilience layer: reduce prompt size, retry rate limits, and use a lightweight fallback model.
(() => {
  'use strict';
  const originalFetch = window.fetch.bind(window);
  const GROQ = 'api.groq.com/openai/v1/chat/completions';
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  function compactBody(body) {
    try {
      const data = JSON.parse(body);
      if (!data || !Array.isArray(data.messages)) return body;

      const system = data.messages.find(m => m && m.role === 'system');
      const rest = data.messages.filter(m => m && m.role !== 'system');
      const keep = rest.slice(-7);

      // Keep requests comfortably below the shared TPM budget.
      data.messages = system ? [system, ...keep] : keep;
      data.max_completion_tokens = Math.min(Number(data.max_completion_tokens) || 700, 700);

      // Trim very large text history items while preserving the newest user request.
      data.messages = data.messages.map((m, i) => {
        if (!m || typeof m.content !== 'string') return m;
        const limit = i === data.messages.length - 1 ? 2500 : 900;
        return m.content.length > limit ? { ...m, content: m.content.slice(-limit) } : m;
      });
      return JSON.stringify(data);
    } catch {
      return body;
    }
  }

  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    if (!url.includes(GROQ) || !init?.body) return originalFetch(input, init);

    let body = compactBody(init.body);
    let lastResponse = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await originalFetch(input, { ...init, body });
      if (response.status !== 429) return response;
      lastResponse = response;

      let wait = 6500;
      const retryAfter = Number(response.headers.get('retry-after'));
      if (Number.isFinite(retryAfter) && retryAfter > 0) wait = Math.max(1000, retryAfter * 1000);
      await sleep(wait + attempt * 1000);
    }

    // Final lightweight fallback. This is only used after repeated 429 responses.
    try {
      const data = JSON.parse(body);
      data.model = 'llama-3.1-8b-instant';
      data.max_completion_tokens = Math.min(Number(data.max_completion_tokens) || 600, 600);
      body = JSON.stringify(data);
      const fallback = await originalFetch(input, { ...init, body });
      if (fallback.status !== 429) return fallback;
      return fallback;
    } catch {
      return lastResponse || originalFetch(input, { ...init, body });
    }
  };
})();