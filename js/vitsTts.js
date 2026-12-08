// Shayn VITS TTS — direct text -> VITS -> Web Audio -> speaker.
// Browser-native TTS, Android TTS, Tiny-Ava and LiveKit are not used by this path.

const SHAYN_VITS_BASE = 'https://raw.githubusercontent.com/gyroing/Persian-Piper-TTS-WebAssembly/master/';
const SHAYN_VITS_INIT_TIMEOUT = 120000;
const SHAYN_VITS_GENERATE_TIMEOUT = 30000;
const SHAYN_VITS_DIAGNOSTIC_KEY = 'shayn.vits.last_diagnostic';

function recordVitsDiagnostic(data) {
  const diagnostic = { time: new Date().toISOString(), ...data };
  try { localStorage.setItem(SHAYN_VITS_DIAGNOSTIC_KEY, JSON.stringify(diagnostic)); } catch (_) {}
  window.dispatchEvent(new CustomEvent('shayn:vits-diagnostic', { detail: diagnostic }));
  console.info('[Shayn VITS]', diagnostic);
  return diagnostic;
}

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

function makeWavBlob(samples, sampleRate) {
  const dataLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);
  const write = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
  write(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, dataLength, true);
  let p = 44;
  for (let i = 0; i < samples.length; i++, p += 2) {
    const v = Math.max(-1, Math.min(1, Number(samples[i]) || 0));
    view.setInt16(p, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

let shaynVitsAudio = null;

function stopShaynVits() {
  try { shaynVitsAudio?.pause?.(); } catch (_) {}
  try { if (shaynVitsAudio?.src?.startsWith('blob:')) URL.revokeObjectURL(shaynVitsAudio.src); } catch (_) {}
  shaynVitsAudio = null;
  try { shaynVitsSource?.stop?.(); } catch (_) {}
  shaynVitsSource = null;
  try { shaynVitsAudioContext?.suspend?.(); } catch (_) {}
}

async function speakWithShaynVits(text) {
  const chunks = splitVitsText(text);
  recordVitsDiagnostic({ stage: 'input', inputText: String(text || ''), normalizedText: normalizeVitsText(text), chunks: chunks.length });
  if (!chunks.length) return false;

  let tts;
  try {
    tts = await withTimeout(ensureShaynVits(), SHAYN_VITS_INIT_TIMEOUT, 'VITS initialization timeout');
    recordVitsDiagnostic({ stage: 'model-ready', sampleRate: tts.sampleRate || 22050, numSpeakers: tts.numSpeakers });
  } catch (error) {
    recordVitsDiagnostic({ stage: 'model-error', error: error?.message || String(error) });
    throw error;
  }
  if (!shaynVitsAudioContext) {
    // Let Android/Chrome choose its native output sample rate. The generated
    // VITS buffer keeps its own sample rate, so forcing 22050 Hz here is not
    // necessary and can make some mobile audio outputs fail silently.
    shaynVitsAudioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (shaynVitsAudioContext.state !== 'running') {
    await shaynVitsAudioContext.resume();
  }
  if (shaynVitsAudioContext.state !== 'running') {
    recordVitsDiagnostic({ stage: 'audio-context-error', state: shaynVitsAudioContext.state, sampleRate: shaynVitsAudioContext.sampleRate });
    throw new Error('VITS AudioContext is not running');
  }
  recordVitsDiagnostic({ stage: 'audio-context-ready', state: shaynVitsAudioContext.state, sampleRate: shaynVitsAudioContext.sampleRate });

  const generated = [];
  let sampleRate = tts.sampleRate || 22050;
  for (const chunk of chunks) {
    let audio;
    if (typeof tts.generateAsync === 'function') {
      audio = await withTimeout(tts.generateAsync({ text: chunk, sid: 0, speed: 1 }), SHAYN_VITS_GENERATE_TIMEOUT, 'VITS generation timeout');
    } else {
      audio = await withTimeout(Promise.resolve(tts.generate({ text: chunk, sid: 0, speed: 1 })), SHAYN_VITS_GENERATE_TIMEOUT, 'VITS generation timeout');
    }
    if (!audio?.samples?.length) {
      recordVitsDiagnostic({ stage: 'generation-empty', chunk });
      continue;
    }
    sampleRate = audio.sampleRate || sampleRate;
    generated.push(audio.samples);
    recordVitsDiagnostic({ stage: 'samples-generated', chunk, sampleCount: audio.samples.length, sampleRate, firstSamples: Array.from(audio.samples.slice(0, 8)) });
  }
  if (!generated.length) {
    recordVitsDiagnostic({ stage: 'no-audio-samples' });
    return false;
  }
  // Detect a silent/invalid model result before trying to play it.
  let peak = 0;
  for (const samples of generated) {
    for (let i = 0; i < samples.length; i += Math.max(1, Math.floor(samples.length / 2000))) peak = Math.max(peak, Math.abs(samples[i] || 0));
  }
  if (!Number.isFinite(peak) || peak < 0.0001) {
    recordVitsDiagnostic({ stage: 'silent-audio', peak, sampleRate });
    return false;
  }
  recordVitsDiagnostic({ stage: 'samples-valid', peak, sampleRate, generatedChunks: generated.length });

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
  const bufferData = buffer.getChannelData(0);
  let bufferPeak = 0;
  let bufferNonZero = 0;
  for (let i = 0; i < bufferData.length; i += Math.max(1, Math.floor(bufferData.length / 4000))) {
    const value = Math.abs(bufferData[i] || 0);
    bufferPeak = Math.max(bufferPeak, value);
    if (value > 0.00001) bufferNonZero++;
  }
  recordVitsDiagnostic({ stage: 'buffer-ready', channels: buffer.numberOfChannels, length: buffer.length, sampleRate: buffer.sampleRate, duration: buffer.duration, peak: bufferPeak, nonZeroSamplesChecked: bufferNonZero });
  if (!buffer.length || !Number.isFinite(buffer.duration) || bufferPeak < 0.0001) {
    recordVitsDiagnostic({ stage: 'buffer-invalid', length: buffer.length, duration: buffer.duration, peak: bufferPeak });
    return false;
  }
  // Primary mobile playback path: hand the generated WAV to the browser's
  // native media output. This bypasses Web Audio routing/autoplay quirks.
  try {
    const wavUrl = URL.createObjectURL(makeWavBlob(merged, sampleRate));
    const audio = new Audio(wavUrl);
    audio.preload = 'auto';
    audio.volume = 1;
    audio.playsInline = true;
    shaynVitsAudio = audio;
    const playResult = audio.play();
    if (playResult?.then) await playResult;
    recordVitsDiagnostic({ stage: 'native-audio-started', duration: audio.duration || (merged.length / sampleRate), readyState: audio.readyState });
    return await new Promise((resolve) => {
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        try { audio.pause(); } catch (_) {}
        try { URL.revokeObjectURL(wavUrl); } catch (_) {}
        if (shaynVitsAudio === audio) shaynVitsAudio = null;
        resolve(ok);
      };
      audio.onended = () => { recordVitsDiagnostic({ stage: 'native-audio-ended' }); finish(true); };
      audio.onerror = () => { recordVitsDiagnostic({ stage: 'native-audio-error', error: audio.error?.message || 'HTMLAudio playback error' }); finish(false); };
      setTimeout(() => finish(true), Math.max(4000, Math.ceil((merged.length / sampleRate) * 1000) + 3000));
    });
  } catch (error) {
    recordVitsDiagnostic({ stage: 'native-audio-error', error: error?.message || String(error) });
  }

  const source = shaynVitsAudioContext.createBufferSource();
  source.buffer = buffer;
  const gain = shaynVitsAudioContext.createGain();
  gain.gain.value = 1;
  source.connect(gain);
  gain.connect(shaynVitsAudioContext.destination);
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
    source.onended = () => {
      recordVitsDiagnostic({ stage: 'playback-ended' });
      finish(true);
    };
    const playbackTimeout = setTimeout(() => finish(true), playbackTimeoutMs);
    try {
      if (shaynVitsAudioContext.state !== 'running') {
        throw new Error('AudioContext stopped before VITS playback');
      }
      source.start(0);
      recordVitsDiagnostic({
        stage: 'playback-started',
        bufferDuration: buffer.duration,
        contextState: shaynVitsAudioContext.state,
        destinationChannels: shaynVitsAudioContext.destination?.channelCount || 0,
        destinationMaxChannels: shaynVitsAudioContext.destination?.maxChannelCount || 0
      });
    } catch (error) {
      if (shaynVitsSource === source) shaynVitsSource = null;
      recordVitsDiagnostic({ stage: 'playback-error', error: error?.message || String(error) });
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
window.shaynVitsDiagnostic = () => {
  try { return JSON.parse(localStorage.getItem(SHAYN_VITS_DIAGNOSTIC_KEY) || 'null'); } catch (_) { return null; }
};

// Prime the audio output without downloading the model. User interaction resumes it.
try {
  shaynVitsAudioContext = new (window.AudioContext || window.webkitAudioContext)();
  const resume = () => { shaynVitsAudioContext?.resume?.().catch?.(() => {}); };
  ['pointerdown', 'touchstart', 'keydown'].forEach(type => window.addEventListener(type, resume, { passive: true }));
} catch (_) {}
