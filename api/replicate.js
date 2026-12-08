// Enzonic serverless bridge for Replicate.
// Keeps Replicate API calls same-origin from Shayn, avoiding browser CORS/network issues.
const REPLICATE_ORIGIN = 'https://api.replicate.com';

export default async function handler(request) {
  try {
    const method = request?.method || 'GET';
    const requestUrl = request?.url ? new URL(request.url) : null;
    const rawPath = requestUrl?.pathname || '/api/replicate';
    const requestedPath = requestUrl?.searchParams?.get('path') || '';
    const path = requestedPath || rawPath.replace(/^\/api\/replicate/, '') || '/v1/account';
    const targetPath = path.startsWith('/v1/') ? path : '/v1' + (path.startsWith('/') ? path : '/' + path);
    const headers = {};
    const auth = request?.headers?.get?.('authorization') || request?.headers?.get?.('Authorization') || '';
    if (auth) headers.Authorization = auth;
    headers['Content-Type'] = request?.headers?.get?.('content-type') || 'application/json';
    const body = method === 'GET' || method === 'HEAD' ? undefined : await request.text();
    const response = await fetch(REPLICATE_ORIGIN + targetPath, {
      method,
      headers,
      body,
      cache: 'no-store'
    });
    const text = await response.text();
    return new Response(text, {
      status: response.status,
      headers: {
        'content-type': response.headers.get('content-type') || 'application/json',
        'cache-control': 'no-store'
      }
    });
  } catch (error) {
    return new Response(JSON.stringify({
      error: 'Replicate bridge failed',
      message: error?.message || String(error)
    }), {
      status: 502,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
    });
  }
}
