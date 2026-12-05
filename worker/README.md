# Shayn AI Gateway — deployment notes

This Worker is a backend foundation. It is not active on GitHub Pages until it is deployed to a Cloudflare account and the Shayn frontend is connected to its URL.

## 1. Deploy

From this directory, authenticate with Cloudflare and deploy:

```bash
npx wrangler login
npx wrangler deploy
```

## 2. Configure provider secrets

Add keys as Worker secrets. Never put provider keys in `index.html`, JavaScript files, localStorage, or `wrangler.toml`.

```bash
npx wrangler secret put PRIMARY_API_KEY
npx wrangler secret put FALLBACK_API_KEY
```

Set non-secret routing variables in the Cloudflare Worker dashboard or with Wrangler:

- `PRIMARY_API_BASE_URL` — OpenAI-compatible API base URL
- `PRIMARY_MODEL` — default model identifier
- `FAST_MODEL` — optional fast model
- `REASONING_MODEL` — optional reasoning model
- `VISION_MODEL` — optional image-capable model
- `FALLBACK_API_BASE_URL` and `FALLBACK_MODEL` — fallback provider
- `ALLOWED_ORIGINS` — exact comma-separated Shayn web origins, no wildcard

For separate model routes, add the matching `FAST_API_KEY`, `REASONING_API_KEY`, or `VISION_API_KEY` secrets and their `*_API_BASE_URL` / `*_MODEL` variables. Provider endpoints must support the OpenAI-compatible Chat Completions request shape used by this first gateway version.

## 3. Optional storage and rate limiting

Create a Cloudflare KV namespace and bind it as `CACHE` to enable per-IP rate limiting. Create a D1 database and bind it as `DB`; then apply `../db/migrations/0001_gateway_events.sql` to store operational telemetry. The Worker runs without these optional bindings, but rate limiting and durable telemetry will be unavailable.

## 4. Security and activation

- Configure Cloudflare Access or an equivalent single-user access policy before exposing the endpoint publicly.
- `ALLOWED_ORIGINS` is browser-origin protection, not user authentication.
- `SHAYN_GATEWAY_TOKEN` is optional for server-to-server clients; do not embed it in browser code.
- The frontend still uses its existing provider path until a later integration step is completed and tested.
- Do not claim a model provider is connected until a real health check and chat round-trip succeed.

## Endpoints

- `GET /health` — service health and basic configuration status
- `POST /v1/chat` — task-routed model request with one fallback attempt
