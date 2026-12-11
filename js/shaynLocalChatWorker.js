// Shayn Local Neural Chat Worker
// Browser-local inference: Transformers.js + ONNX Runtime. No AI API calls.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/+esm';

env.allowRemoteModels = true;
env.allowLocalModels = false;
env.useBrowserCache = true;

// Internal generative model: Qwen3 4B runs in-browser without Groq/OpenAI.
const PRIMARY_MODEL = 'onnx-community/Qwen3-4B-ONNX';
const FALLBACK_MODEL = 'onnx-community/Qwen3-1.7B-ONNX';
let generatorPromise = null;
let activeDevice = 'wasm';

function status(state, detail = '') {
  self.postMessage({ type: 'status', state, detail, model: PRIMARY_MODEL, fallbackModel: FALLBACK_MODEL, device: activeDevice });
}

async function createGenerator() {
  if (generatorPromise) return generatorPromise;
  generatorPromise = (async () => {
    const hasWebGPU = !!self.navigator?.gpu;
    if (hasWebGPU) {
      activeDevice = 'webgpu';
      status('loading', 'در حال آماده‌سازی مدل زبانی مولد داخلی شاین با WebGPU…');
      try {
        return await pipeline('text-generation', PRIMARY_MODEL, {
          device: 'webgpu',
          dtype: 'q4f16'
        });
      } catch (webgpuError) {
        console.warn('Shayn local chat WebGPU failed; retrying WASM:', webgpuError);
      }
    }
    activeDevice = 'wasm';
    status('loading', 'WebGPU در دسترس نبود؛ مدل زبانی مولد شاین با پردازنده اجرا می‌شود…');
    try {
      return await pipeline('text-generation', PRIMARY_MODEL, {
        device: 'wasm',
        dtype: 'q4'
      });
    } catch (primaryError) {
      console.warn('Shayn 1.5B local model failed; falling back to 0.5B:', primaryError);
      activeDevice = 'wasm';
      status('loading', 'مدل ۴B برای این دستگاه سنگین بود؛ مدل ۱.۷B داخلی شاین در حال آماده‌سازی است…');
      return await pipeline('text-generation', FALLBACK_MODEL, {
        device: 'wasm',
        dtype: 'q4'
      });
    }
  })().catch(error => {
    generatorPromise = null;
    status('error', error?.message || String(error));
    throw error;
  });
  return generatorPromise;
}

function extractAssistant(output) {
  const generated = output?.[0]?.generated_text;
  if (Array.isArray(generated)) {
    const assistant = [...generated].reverse().find(item => item?.role === 'assistant');
    return String(assistant?.content || '').trim();
  }
  return String(generated || '').trim();
}

self.onmessage = async (event) => {
  const data = event.data || {};
  if (data.type !== 'generate') return;
  const id = data.id;
  try {
    const generator = await createGenerator();
    status('generating', 'مدل زبانی مولد داخلی شاین در حال پاسخ‌گویی است…');
    const messages = Array.isArray(data.messages) ? data.messages
      .filter(m => m && (m.role === 'system' || m.role === 'user' || m.role === 'assistant'))
      .map(m => ({ role: m.role, content: String(m.content || '') }))
      .slice(-14) : [];
    if (!messages.some(m => m.role === 'user')) throw new Error('پیام کاربر برای هسته محلی وجود ندارد.');
    const options = data.options || {};
    const output = await generator(messages, {
      max_new_tokens: Math.min(1800, Math.max(64, Number(options.max_new_tokens || 1200))),
      temperature: options.temperature ?? 0.65,
      top_p: options.top_p ?? 0.9,
      repetition_penalty: options.repetition_penalty ?? 1.08,
      do_sample: true
    });
    const text = extractAssistant(output);
    if (!text) throw new Error('مدل محلی پاسخی تولید نکرد.');
    status('ready', 'مدل زبانی مولد داخلی شاین آماده است.');
    self.postMessage({ id, ok: true, text, device: activeDevice, model: PRIMARY_MODEL, local: true });
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      code: 'local_model_failed',
      error: error?.message || String(error),
      details: { model: PRIMARY_MODEL, fallbackModel: FALLBACK_MODEL, device: activeDevice }
    });
  }
};
