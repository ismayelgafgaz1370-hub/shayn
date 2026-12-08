// Shayn VITS TTS — direct text -> VITS -> Web Audio -> speaker.
// Browser-native TTS, Android TTS, Tiny-Ava and LiveKit are not used by this path.

const SHAYN_VITS_BASE = 'https://raw.githubusercontent.com/gyroing/Persian-Piper-TTS-WebAssembly/master/';
const SHAYN_VITS_INIT_TIMEOUT = 12000;
const SHAYN_VITS_GENERATE_TIMEOUT = 15000;

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(label)), ms))
  ]);
}
let shaynVitsInstance = null;
let shaynVitsReady = null;
let shaynVitsAudioContext = null;
let shaynVitsSource = null;

function loadVitsScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-shayn-vits-src="' + src + '"]');
    if (existing) {
      if (existing.dataset.loaded === '1') return resolve();
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('VITS script load failed: ' + src)), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.dataset.shaynVitsSrc = src;
    script.addEventListener('load', () => { script.dataset.loaded = '1'; resolve(); }, { once: true });
    script.addEventListener('error', () => reject(new Error('VITS script load failed: ' + src)), { once: true });
    document.head.appendChild(script);
  });
}

function waitForVitsRuntime(timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    if (shaynVitsInstance) return resolve(shaynVitsInstance);
    const started = Date.now();

    const initialize = () => {
      if (shaynVitsInstance) return true;
      try {
        if (typeof window.initSherpaOnnxOfflineTts !== 'function') return false;
        const tts = window.initSherpaOnnxOfflineTts();
        if (!tts || tts.numSpeakers < 1) throw new Error('VITS model did not initialize');
        shaynVitsInstance = tts;
        resolve(tts);
        return true;
      } catch (error) {
        reject(error);
        return true;
      }
    };

    const previous = window.Module?.onRuntimeInitialized;
    window.Module = window.Module || {};
    window.Module.onRuntimeInitialized = function () {
      try { previous?.(); } catch (_) {}
      initialize();
    };

    if (window.Module.calledRun || window.Module.runtimeInitialized) initialize();

    const timer = setInterval(() => {
      if (shaynVitsInstance) {
        clearInterval(timer);
        return;
      }
      if (initialize()) {
        clearInterval(timer);
        return;
      }
      if (Date.now() - started > timeoutMs) {
        clearInterval(timer);
        reject(new Error('VITS WebAssembly initialization timeout'));
      }
    }, 100);
  });
}

async function ensureShaynVits() {
  if (shaynVitsReady) return shaynVitsReady;
  shaynVitsReady = (async () => {
    window.Module = {};
    window.Module.locateFile = (file) => SHAYN_VITS_BASE + file;

    // Register the callback BEFORE loading Emscripten so we never miss
    // onRuntimeInitialized.
    const runtimeReady = waitForVitsRuntime();

    await loadVitsScript(SHAYN_VITS_BASE + 'sherpa-onnx.js');
    await loadVitsScript(SHAYN_VITS_BASE + 'sherpa-onnx-wasm-main.js');

    return await runtimeReady;
  })().catch(error => {
    shaynVitsReady = null;
    console.warn('Shayn VITS initialization failed:', error);
    throw error;
  });
  return shaynVitsReady;
}

function normalizeVitsText(text) {
  return String(text || '')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[\u200b\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitVitsText(text, max = 700) {
  const clean = normalizeVitsText(text);
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!؟?…])\s+/).filter(Boolean);
  const chunks = [];
  let current = '';
  for (const sentence of sentences) {
    if (!current) { current = sentence; continue; }
    if ((current + ' ' + sentence).length <= max) current += ' ' + sentence;
    else { chunks.push(current); current = sentence; }
  }
  if (current) chunks.push(current);
  return chunks.length ? chunks : [clean.slice(0, max)];
}

function stopShaynVits() {
  try { shaynVitsSource?.stop?.(); } catch (_) {}
  shaynVitsSource = null;
  try { shaynVitsAudioContext?.suspend?.(); } catch (_) {}
}

async function speakWithShaynVits(text) {
  const chunks = splitVitsText(text);
  if (!chunks.length) return false;

  const tts = await withTimeout(ensureShaynVits(), SHAYN_VITS_INIT_TIMEOUT, 'VITS initialization timeout');
  if (!shaynVitsAudioContext) {
    shaynVitsAudioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: tts.sampleRate || 22050 });
  }
  if (shaynVitsAudioContext.state !== 'running') {
    await shaynVitsAudioContext.resume();
  }
  if (shaynVitsAudioContext.state !== 'running') {
    throw new Error('VITS AudioContext is not running');
  }

  const generated = [];
  let sampleRate = tts.sampleRate || 22050;
  for (const chunk of chunks) {
    let audio;
    if (typeof tts.generateAsync === 'function') {
      audio = await withTimeout(tts.generateAsync({ text: chunk, sid: 0, speed: 1 }), SHAYN_VITS_GENERATE_TIMEOUT, 'VITS generation timeout');
    } else {
      audio = await withTimeout(Promise.resolve(tts.generate({ text: chunk, sid: 0, speed: 1 })), SHAYN_VITS_GENERATE_TIMEOUT, 'VITS generation timeout');
    }
    if (!audio?.samples?.length) continue;
    sampleRate = audio.sampleRate || sampleRate;
    generated.push(audio.samples);
  }
  if (!generated.length) return false;
  // Detect a silent/invalid model result before trying to play it.
  let peak = 0;
  for (const samples of generated) {
    for (let i = 0; i < samples.length; i += Math.max(1, Math.floor(samples.length / 2000))) peak = Math.max(peak, Math.abs(samples[i] || 0));
  }
  if (!Number.isFinite(peak) || peak < 0.0001) return false;

  let total = 0;
  for (const samples of generated) total += samples.length;
  const silence = Math.round(sampleRate * 0.08);
  const merged = new Float32Array(total + silence * Math.max(0, generated.length - 1));
  let offset = 0;
  generated.forEach((samples, index) => {
    merged.set(samples, offset);
    offset += samples.length;
    if (index < generated.length - 1) offset += silence;
  });

  try { shaynVitsSource?.stop?.(); } catch (_) {}
  const buffer = shaynVitsAudioContext.createBuffer(1, merged.length, sampleRate);
  buffer.copyToChannel(merged, 0);
  const source = shaynVitsAudioContext.createBufferSource();
  source.buffer = buffer;
  source.connect(shaynVitsAudioContext.destination);
  shaynVitsSource = source;

  return await new Promise((resolve, reject) => {
    let settled = false;
    const playbackTimeoutMs = Math.max(4000, Math.ceil((merged.length / sampleRate) * 1000) + 3000);
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(playbackTimeout);
      if (shaynVitsSource === source) shaynVitsSource = null;
      resolve(ok);
    };
    source.onended = () => finish(true);
    const playbackTimeout = setTimeout(() => finish(true), playbackTimeoutMs);
    try {
      source.start(0);
    } catch (error) {
      if (shaynVitsSource === source) shaynVitsSource = null;
      reject(error);
    }
  });
}

export const shaynVitsTts = {
  ready: ensureShaynVits,
  speak: speakWithShaynVits,
  stop: stopShaynVits,
  resume: async () => {
    if (!shaynVitsAudioContext) return false;
    try {
      await shaynVitsAudioContext.resume();
      return shaynVitsAudioContext.state === 'running';
    } catch (_) {
      return false;
    }
  },
};
window.shaynVitsTts = shaynVitsTts;

// Prime the audio output without downloading the model. User interaction resumes it.
try {
  shaynVitsAudioContext = new (window.AudioContext || window.webkitAudioContext)();
  const resume = () => { shaynVitsAudioContext?.resume?.().catch?.(() => {}); };
  ['pointerdown', 'touchstart', 'keydown'].forEach(type => window.addEventListener(type, resume, { passive: true }));
} catch (_) {}
