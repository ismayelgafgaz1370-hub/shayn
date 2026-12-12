// Shayn Voice Engine Core — strict local-only voice.
// No browser SpeechSynthesis, cloud TTS, LiveKit, or external voice fallback.
import { shaynLocalVoiceRuntime } from './shaynLocalVoiceRuntime.js?v=1.4.2';
import { shaynKnowledgeCore } from './shaynKnowledgeCore.js?v=1.0.0';

let shaynKokoroWebTTS = null;
let kokoroLoadPromise = null;
const VERSION = '3.4.4';
let localTTSInitPromise = null;
let speaking = false;
let listening = false;
let mediaStream = null;
let recognition = null;
const history = [];

const now = () => new Date().toISOString();

function push(event, data = {}) {
  const item = { event, ...data, at: now() };
  history.push(item);
  if (history.length > 100) history.shift();
  try {
    window.dispatchEvent(new CustomEvent('shayn:voice-engine', { detail: item }));
  } catch (_) {}
  return item;
}

function codeFault(file, symbol, message, stage = 'runtime') {
  const errorText = String(message || 'unknown');
  return {
    file,
    symbol,
    stage,
    error: errorText,
    message: `مشکل در کد ${file} → ${symbol} | مرحله: ${stage} | خطا: ${errorText}`
  };
}

async function loadKokoro() {
  if (shaynKokoroWebTTS) return shaynKokoroWebTTS;
  if (!kokoroLoadPromise) {
    kokoroLoadPromise = import('./shaynKokoroWebTTS.js?v=229-kokoro')
      .then((module) => {
        if (!module || !module.shaynKokoroWebTTS) {
          throw new Error('kokoro_export_missing');
        }
        shaynKokoroWebTTS = module.shaynKokoroWebTTS;
        return shaynKokoroWebTTS;
      })
      .catch((err) => {
        kokoroLoadPromise = null;
        push('kokoro_import_error', { error: String(err && err.message ? err.message : err) });
        throw err;
      });
  }
  return kokoroLoadPromise;
}

async function ensureLocalTTS() {
  const kokoro = await loadKokoro();
  if (shaynLocalVoiceRuntime.getTTS && shaynLocalVoiceRuntime.getTTS() === kokoro) {
    return kokoro.status();
  }
  if (!localTTSInitPromise) {
    localTTSInitPromise = (async () => {
      try {
        const init = await kokoro.init();
        const registered = shaynLocalVoiceRuntime.registerTTS(kokoro);
        if (!registered || !registered.ok) {
          throw new Error((registered && registered.error) || 'tts_register_failed');
        }
        return init;
      } catch (err) {
        push('tts_init_error', { error: String(err && err.message ? err.message : err) });
        localTTSInitPromise = null;
        throw err;
      }
    })();
  }
  return localTTSInitPromise;
}

async function playSamples(result) {
  const samples = result && (result.samples || (result.audio && result.audio.samples));
  const sampleRate = Number(
    (result && result.sampleRate) ||
    (result && result.audio && result.audio.sampleRate) ||
    24000
  );
  if (!samples || !sampleRate) return { ok: false, error: 'tts_audio_missing' };

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error('web_audio_unavailable');

  const context = new AudioContextClass();
  const data = context.createBuffer(1, samples.length, sampleRate);
  data.copyToChannel(Float32Array.from(samples), 0);

  try {
    window.dispatchEvent(new CustomEvent('shayn:tts-diagnostic', {
      detail: {
        sampleRate,
        samples: samples.length,
        durationSec: samples.length / sampleRate,
        audioContextRate: context.sampleRate
      }
    }));
  } catch (_) {}

  const source = context.createBufferSource();
  source.buffer = data;
  source.connect(context.destination);
  await context.resume().catch(() => {});

  await new Promise((resolve, reject) => {
    source.onended = resolve;
    try {
      source.start(0);
    } catch (err) {
      reject(err);
    }
  });

  await context.close().catch(() => {});
  return {
    ok: true,
    sampleRate,
    samples: samples.length,
    durationSec: samples.length / sampleRate,
    audioContextRate: context.sampleRate
  };
}

export const shaynVoiceEngineCore = {
  version: VERSION,

  status() {
    const state = shaynLocalVoiceRuntime.status();
    return {
      version: VERSION,
      independentCore: true,
      strictLocalOnly: true,
      browserSpeechUsed: false,
      externalEngineUsed: false,
      networkAllowed: false,
      localSTTReady: !!(state.stt && state.stt.ready),
      localTTSReady: !!(state.tts && state.tts.ready),
      core1Connected: true,
      architecture: state.architecture || shaynLocalVoiceRuntime.architecture,
      active: speaking || listening,
      speaking,
      listening,
      runtime: state
    };
  },

  capabilities() {
    return { ...this.status(), voices: shaynLocalVoiceRuntime.voices(), knowledge: shaynKnowledgeCore.status() };
  },

  knowledge() { return shaynKnowledgeCore; },

  async searchKnowledge(query, options = {}) { return shaynKnowledgeCore.retrieve(query, options); },

  getVoices() {
    return shaynLocalVoiceRuntime.voices();
  },

  setVoice(gender, name) {
    return shaynLocalVoiceRuntime.setVoice(gender, name);
  },

  registerLocalModel(type, model) {
    if (type === 'stt') return shaynLocalVoiceRuntime.registerSTT(model);
    if (type === 'tts') return shaynLocalVoiceRuntime.registerTTS(model);
    return { ok: false, error: 'invalid_model_type' };
  },

  async speak(text, options = {}) {
    const value = String(text || '').trim();
    if (!value) return { ok: false, error: 'empty_text' };

    speaking = true;
    try {
      await ensureLocalTTS();
      push('tts_start', { backend: 'sherpa-onnx/kokoro' });

      const selectedVoice = shaynLocalVoiceRuntime.voices().selected;
      const result = await shaynLocalVoiceRuntime.synthesize(value, {
        ...options,
        voice: options.voice || selectedVoice
      });

      if (!result || (!result.ok && !result.samples && !(result.audio && result.audio.samples))) {
        throw new Error((result && result.error) || 'tts_failed');
      }

      const played = await playSamples(result);
      speaking = false;
      push('tts_end', {
        backend: played.backend || result.backend || 'shayn-core-native-synth',
        ok: played.ok
      });

      return {
        ok: played.ok,
        backend: played.backend || result.backend || 'shayn-core-native-synth',
        result
      };
    } catch (err) {
      speaking = false;
      const message = String(err && err.message ? err.message : err);
      push('tts_error', {
        error: message,
        diagnostic: codeFault(
          'js/shaynKokoroWebTTS.js',
          'shaynKokoroWebTTS.process/worker',
          message,
          'synthesis'
        )
      });
      return { ok: false, error: message };
    }
  },

  stopSpeaking() {
    speaking = false;
    push('tts_stop');
    return true;
  },

  createRecognition(options = {}) {
    if (!this.status().localSTTReady) return null;
    if (recognition) return recognition;

    const self = this;
    recognition = {
      lang: options.lang || 'fa-IR',
      continuous: options.continuous !== false,
      interimResults: true,
      maxAlternatives: 1,
      onstart: null,
      onresult: null,
      onerror: null,
      onend: null,

      async start() {
        if (listening) return;
        listening = true;
        if (this.onstart) this.onstart();

        try {
          const result = await self.startListening(options);
          if (result && result.ok && result.transcript && this.onresult) {
            this.onresult({
              resultIndex: 0,
              results: [{
                0: { transcript: result.transcript },
                isFinal: true
              }]
            });
          }
          if ((!result || !result.ok) && this.onerror) {
            this.onerror({ error: (result && result.error) || 'stt_failed' });
          }
        } catch (err) {
          if (this.onerror) {
            this.onerror({ error: String(err && err.message ? err.message : err) });
          }
        } finally {
          listening = false;
          if (this.onend) this.onend();
        }
      },

      stop() {
        self.stopListening();
        if (this.onend) this.onend();
      }
    };

    return recognition;
  },

  async startListening(options = {}) {
    if (!this.status().localSTTReady) {
      return {
        ok: false,
        error: 'local_stt_model_missing',
        message: 'مدل Whisper/Parakeet محلی شاین نصب نشده است.'
      };
    }

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('microphone_api_unavailable');
      }

      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      listening = true;
      push('stt_start', { backend: 'sherpa-onnx/whisper-or-parakeet' });
      const result = await shaynLocalVoiceRuntime.transcribe(mediaStream, options);

      listening = false;
      if (mediaStream) mediaStream.getTracks().forEach((track) => track.stop());
      mediaStream = null;

      push('stt_end', { backend: 'sherpa-onnx', ok: !!(result && result.ok) });
      return result && result.ok
        ? { ...result, backend: 'sherpa-onnx' }
        : { ok: false, error: (result && result.error) || 'stt_failed' };
    } catch (err) {
      listening = false;
      if (mediaStream) mediaStream.getTracks().forEach((track) => track.stop());
      mediaStream = null;
      push('stt_error', { error: String(err && err.message ? err.message : err) });
      return { ok: false, error: String(err && err.message ? err.message : err) };
    }
  },

  stopListening() {
    if (mediaStream) mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
    listening = false;
    push('stt_stop');
    return true;
  },

  getRecognition() {
    return recognition;
  },

  getHistory() {
    return history.slice();
  },

  runtime() {
    return shaynLocalVoiceRuntime;
  }
};

if (typeof window !== 'undefined') {
  window.ShaynVoiceEngineCore = shaynVoiceEngineCore;
  window.ShaynVoiceEngineCoreLoadStatus = {
    ok: true,
    version: VERSION,
    file: 'js/shaynVoiceEngineCore.js'
  };
  window.dispatchEvent(new CustomEvent('shayn:voice-engine-ready', {
    detail: { version: VERSION }
  }));
}
