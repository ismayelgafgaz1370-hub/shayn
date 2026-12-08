// Shayn Image Output Normalizer & Renderer Asset Converter.
// Browser-native: no external package is required.
// Converts provider output into a validated displayable image asset and never
// exposes raw JSON/base64/URL-encoded provider payloads to the chat renderer.

const IMAGE_MIME = /^image\/(?:png|jpe?g|webp|gif|bmp|avif|svg\+xml)$/i;
const IMAGE_URL = /^(?:https?:|blob:|data:image\/)/i;

function decodePercent(value) {
  let out = String(value ?? '');
  for (let i = 0; i < 4; i += 1) {
    if (!/%[0-9a-f]{2}/i.test(out)) break;
    try {
      const next = decodeURIComponent(out);
      if (next === out) break;
      out = next;
    } catch (_) { break; }
  }
  return out;
}

function decodeHtmlEntities(value) {
  return String(value ?? '')
    .replace(/&#91;/g, '[').replace(/&#93;/g, ']')
    .replace(/&#123;/g, '{').replace(/&#125;/g, '}')
    .replace(/&quot;/g, '"').replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

function cleanString(value) {
  return decodePercent(decodeHtmlEntities(String(value ?? '').trim()));
}

function looksLikeBase64(value) {
  const v = String(value || '').replace(/\s+/g, '');
  return v.length >= 128 && v.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(v);
}

function dataUriFromBase64(value, mime = 'image/png') {
  const v = String(value || '').replace(/\s+/g, '');
  return 'data:' + mime + ';base64,' + v;
}

function collectCandidates(value, out = [], seen = new Set(), depth = 0) {
  if (depth > 8 || value == null) return out;
  if (typeof value === 'string') {
    const s = cleanString(value);
    if (!s || seen.has(s)) return out;
    seen.add(s);

    if (s.startsWith('data:image/')) out.push({ src: s, kind: 'data-url' });
    else if (/^https?:\/\/[^\s"'<>]+/i.test(s)) {
      out.push({ src: s.replace(/[)\]}>,"']+$/g, ''), kind: 'url' });
    } else if (looksLikeBase64(s)) {
      out.push({ src: dataUriFromBase64(s), kind: 'base64' });
    }

    // Provider payloads are often JSON strings or percent-encoded JSON.
    if (/^[\[{]/.test(s)) {
      try { collectCandidates(JSON.parse(s), out, seen, depth + 1); } catch (_) {}
    }
    return out;
  }

  if (value instanceof Blob) {
    if (value.type && IMAGE_MIME.test(value.type)) out.push({ blob: value, kind: 'blob', mime: value.type });
    return out;
  }

  if (value instanceof ArrayBuffer) {
    try { out.push({ blob: new Blob([value]), kind: 'array-buffer' }); } catch (_) {}
    return out;
  }

  if (ArrayBuffer.isView(value)) {
    try { out.push({ blob: new Blob([value.buffer]), kind: 'typed-array' }); } catch (_) {}
    return out;
  }

  if (Array.isArray(value)) {
    value.slice(0, 20).forEach(item => collectCandidates(item, out, seen, depth + 1));
    return out;
  }

  if (typeof value === 'object') {
    const preferred = ['src','url','image_url','imageUrl','image','images','output','outputs','data','result','content','file','files'];
    preferred.forEach(key => { if (key in value) collectCandidates(value[key], out, seen, depth + 1); });
    Object.entries(value).slice(0, 50).forEach(([key, item]) => {
      if (!preferred.includes(key)) collectCandidates(item, out, seen, depth + 1);
    });
  }
  return out;
}

async function validateImageCandidate(candidate, timeoutMs = 18000) {
  if (!candidate) throw new Error('هیچ خروجی تصویری قابل تشخیص نیست.');

  if (candidate.blob) {
    if (!candidate.blob.type || IMAGE_MIME.test(candidate.blob.type)) {
      const url = URL.createObjectURL(candidate.blob);
      try {
        const image = new Image();
        image.decoding = 'async';
        image.src = url;
        await image.decode();
        if (!image.naturalWidth || !image.naturalHeight) throw new Error('تصویر ابعاد معتبر ندارد.');
        return { src: url, width: image.naturalWidth, height: image.naturalHeight, mime: candidate.blob.type || 'image/png', revoke: url };
      } catch (error) {
        URL.revokeObjectURL(url);
        throw error;
      }
    }
    throw new Error('نوع Blob خروجی تصویر نیست: ' + candidate.blob.type);
  }

  const src = String(candidate.src || '');
  if (!IMAGE_URL.test(src)) throw new Error('خروجی استخراج‌شده URL یا data:image معتبر نیست.');

  const image = new Image();
  image.decoding = 'async';
  if (/^https?:\/\//i.test(src)) image.crossOrigin = 'anonymous';
  image.src = src;

  await new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('مهلت بارگذاری تصویر تمام شد.')), timeoutMs);
    image.onload = () => { window.clearTimeout(timer); resolve(); };
    image.onerror = () => { window.clearTimeout(timer); reject(new Error('خروجی پیدا شد اما مرورگر نتوانست آن را به‌عنوان تصویر decode کند.')); };
  });

  if (!image.naturalWidth || !image.naturalHeight) throw new Error('تصویر ابعاد معتبر ندارد.');
  return {
    src,
    width: image.naturalWidth,
    height: image.naturalHeight,
    mime: src.startsWith('data:image/') ? (src.match(/^data:([^;,]+)/i)?.[1] || 'image/png') : 'image/*'
  };
}

export async function normalizeImageOutput(raw, context = {}) {
  const candidates = collectCandidates(raw);
  if (!candidates.length) {
    const error = new Error('Image Output Normalizer: خروجی خام تصویر قابل استخراج نیست.');
    error.functionName = 'normalizeImageOutput';
    error.context = { ...context, rawType: typeof raw };
    throw error;
  }

  const failures = [];
  for (const candidate of candidates) {
    try {
      const asset = await validateImageCandidate(candidate);
      return {
        type: 'image',
        display: true,
        src: asset.src,
        width: asset.width,
        height: asset.height,
        mime: asset.mime,
        provider: context.provider || raw?.provider || '',
        sourceKind: candidate.kind
      };
    } catch (error) {
      failures.push({ kind: candidate.kind, message: error?.message || String(error) });
    }
  }

  const error = new Error(
    'Image Output Normalizer: خروجی استخراج شد اما هیچ تصویر معتبری قابل نمایش نبود.\n' +
    failures.map((item, index) => '• تلاش ' + (index + 1) + ' — ' + item.kind + ': ' + item.message).join('\n')
  );
  error.functionName = 'normalizeImageOutput';
  error.attempts = failures.length;
  error.details = failures;
  error.context = { ...context, candidateCount: candidates.length };
  throw error;
}

export function isNormalizedImage(value) {
  return !!value && value.type === 'image' && value.display === true && typeof value.src === 'string';
}

if (typeof window !== 'undefined') {
  window.ShaynImageOutputNormalizer = { normalizeImageOutput, isNormalizedImage };
}
