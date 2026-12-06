/**
 * Shayn Privacy Proxy — Cloudflare Worker
 *
 * Deploy this Worker at a private HTTPS hostname, then set:
 * localStorage.setItem('shayn.proxy_url', 'https://YOUR-WORKER.example.workers.dev')
 *
 * The Worker forwards only allowlisted Shayn AI provider routes.
 * It deliberately does not forward client IP headers such as
 * X-Forwarded-For, X-Real-IP, True-Client-IP or CF-Connecting-IP.
 *
 * This is a privacy relay, not a CAPTCHA/region bypass.
 */

const TARGETS = {
  openai: 'https://api.openai.com/v1/responses',
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  grok: 'https://api.x.ai/v1/chat/completions',
  replicate: 'https://api.replicate.com'
};

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin'
  };
}

function cleanHeaders(request) {
  const headers = new Headers();
  for (const [name, value] of request.headers) {
    const lower = name.toLowerCase();
    if ([
      'x-forwarded-for',
      'x-real-ip',
      'true-client-ip',
      'cf-connecting-ip',
      'cf-connecting-ipv6',
      'forwarded',
      'via',
      'proxy-authorization'
    ].includes(lower)) continue;
    if (lower === 'authorization' || lower === 'content-type') headers.set(name, value);
  }
  return headers;
}

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const headers = cors(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true, service: 'shayn-privacy-proxy' }), {
        status: 200,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }

    if (request.method === 'GET' && url.pathname === '/v1/replicate/account') {
      const upstreamHeaders = cleanHeaders(request);
      const response = await fetch('https://api.replicate.com/v1/account', { method: 'GET', headers: upstreamHeaders });
      const responseHeaders = new Headers(response.headers);
      responseHeaders.set('Access-Control-Allow-Origin', origin || '*');
      responseHeaders.set('Vary', 'Origin');
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers: responseHeaders });
    }

    const match = url.pathname.match(/^\/v1\/(openai|groq|grok|replicate)(\/.*)?$/);

    if (request.method === 'GET' && match && match[1] === 'replicate') {
      const upstreamHeaders = cleanHeaders(request);
      const response = await fetch(TARGETS.replicate + (match[2] || '') + url.search, {
        method: 'GET',
        headers: upstreamHeaders
      });
      const responseHeaders = new Headers(response.headers);
      responseHeaders.set('Access-Control-Allow-Origin', origin || '*');
      responseHeaders.set('Vary', 'Origin');
      responseHeaders.delete('set-cookie');
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders
      });
    }

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: { message: 'Only POST is allowed for this route.' } }), {
        status: 405,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }

    if (!match) {
      return new Response(JSON.stringify({ error: { message: 'Unknown Shayn proxy route.' } }), {
        status: 404,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }

    const target = TARGETS[match[1]];
    const upstreamHeaders = cleanHeaders(request);
    if (match[1] === 'replicate') {
      const response = await fetch(target + (match[2] || '') + url.search, { method: 'POST', headers: upstreamHeaders, body: await request.arrayBuffer() });
      const responseHeaders = new Headers(response.headers);
      responseHeaders.set('Access-Control-Allow-Origin', origin || '*');
      responseHeaders.set('Vary', 'Origin');
      responseHeaders.delete('set-cookie');
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers: responseHeaders });
    }
    const body = await request.arrayBuffer();

    const response = await fetch(target, {
      method: 'POST',
      headers: upstreamHeaders,
      body
    });

    const responseHeaders = new Headers(response.headers);
    responseHeaders.set('Access-Control-Allow-Origin', origin || '*');
    responseHeaders.set('Vary', 'Origin');
    responseHeaders.delete('set-cookie');

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders
    });
  }
};
