// Shayn Local Neural Chat Core
// Runs a chat model in the user's browser. No Groq/OpenAI/Gemini/API is used for normal chat.
// The model is downloaded once from the public model repository and then cached by the browser.
import { shaynLocalKnowledgeCircuit } from './shaynLocalKnowledgeCircuit.js?v=1';

let worker = null;
let requestId = 0;
const pending = new Map();
const REQUEST_TIMEOUT_MS = 120000;

function getWorker() {
  if (worker) return worker;
  worker = new Worker('./js/shaynLocalChatWorker.js?v=283', { type: 'module' });
  worker.onmessage = (event) => {
    const data = event.data || {};
    if (data.type === 'status') {
      window.dispatchEvent(new CustomEvent('shayn:local-chat-status', { detail: data }));
      return;
    }
    const task = pending.get(data.id);
    if (!task) return;
    pending.delete(data.id);
    if (data.ok) task.resolve(data);
    else task.reject(Object.assign(new Error(data.error || 'هسته گفت‌وگوی محلی آماده نشد.'), {
      code: data.code || 'local_chat_error',
      details: data.details || null
    }));
  };
  worker.onerror = (error) => {
    const message = error?.message || 'خطای Worker هسته گفت‌وگوی محلی.';
    for (const task of pending.values()) task.reject(new Error(message));
    pending.clear();
    worker = null;
  };
  return worker;
}

export const shaynLocalChatCore = {
  id: 'shayn-local-neural-chat',
  name: 'مدل زبانی مولد داخلی شاین',
  model: 'onnx-community/Qwen3-4B-ONNX',
  ready: false,

  async generate(messages, options = {}) {
    const id = ++requestId;
    let connectedMessages = Array.isArray(messages) ? [...messages] : [];
    try {
      const userMessage = [...connectedMessages].reverse().find(m => m?.role === 'user' && String(m?.content || '').trim());
      const currentYear = new Date().getFullYear();
      connectedMessages.unshift({
        role: 'system',
        content:
          'سیاست دانش شاین: این مدل نباید برای معرفی توانایی یا پاسخ به کاربر ادعا کند که دانشش در سال 2024 یا هر تاریخ قدیمی دیگری متوقف شده است. ' +
          'برای واقعیت‌های وابسته به زمان، به‌ویژه اطلاعات 2025 و 2026، اگر شواهد زنده وب در پیام‌ها یا مدار دانش وجود دارد، همان شواهد را مبنا قرار بده و آن را با دانسته‌های داخلی ترکیب کن. ' +
          'اگر سؤال به اطلاعات روز یا جدید مربوط است، بدون شواهد زنده تاریخ یا جزئیات جدید را حدس نزن. سال جاری سامانه: ' + currentYear + '.'
      });
      if (userMessage) {
        const circuit = await shaynLocalKnowledgeCircuit.buildContext(String(userMessage.content || ''), { includeAIKnowledge: true });
        if (circuit?.context) {
          connectedMessages.unshift({ role: 'system', content: 'از مدار دانش محلی متصل به هسته گفت‌وگوی محلی برای زمینه و شواهد استفاده کن.\\n\\n' + circuit.context });
        }
      }
    } catch (error) {
      window.dispatchEvent(new CustomEvent('shayn:local-knowledge-circuit', { detail: { status: 'failed', error: error?.message || String(error) } }));
    }
    const activeWorker = getWorker();
    const result = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(Object.assign(new Error('هسته گفت‌وگوی محلی بیش از حد منتظر ماند.'), { code: 'local_chat_timeout' }));
      }, REQUEST_TIMEOUT_MS);
      pending.set(id, {
        resolve: (value) => { clearTimeout(timeout); resolve(value); },
        reject: (error) => { clearTimeout(timeout); reject(error); }
      });
      try {
        activeWorker.postMessage({
          id,
          type: 'generate',
          messages: connectedMessages,
          options: {
            max_new_tokens: Math.min(1800, Math.max(64, Number(options.max_new_tokens || 720))),
            temperature: Math.min(1.0, Math.max(0.15, Number(options.temperature ?? 0.65))),
            top_p: Math.min(1, Math.max(0.5, Number(options.top_p ?? 0.9))),
            repetition_penalty: Math.min(1.5, Math.max(1, Number(options.repetition_penalty ?? 1.08)))
          }
        });
      } catch (error) {
        clearTimeout(timeout);
        pending.delete(id);
        reject(error);
      }
    });
    this.ready = true;
    return result;
  },
  status() {
    return {
      id: this.id,
      name: this.name,
      model: this.model,
      local: true,
      cloudRequired: false,
      generative: true,
      available: true
    };
  }
};

if (typeof window !== 'undefined') {
  window.shaynLocalChatCore = shaynLocalChatCore;
}
