// Shayn Local Neural Chat Core
import { shaynCognitiveOrchestrator } from './shaynCognitiveOrchestrator.js?v=301';
// Runs a chat model in the user's browser. No Groq/OpenAI/Gemini/API is used for normal chat.
// The model is downloaded once from the public model repository and then cached by the browser.
let worker = null;
let requestId = 0;
const pending = new Map();
const REQUEST_TIMEOUT_MS = 90000;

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
    const preparedMessages = Array.isArray(messages) ? [...messages] : [];
    if (options.cognitive !== false) {
      try {
        const lastUserMessage = [...preparedMessages].reverse().find(message => message?.role === 'user');
        const userText = typeof lastUserMessage?.content === 'string'
          ? lastUserMessage.content
          : Array.isArray(lastUserMessage?.content)
            ? lastUserMessage.content.map(part => typeof part === 'string' ? part : part?.text || '').join(' ')
            : '';
        if (userText.trim()) {
          const conversationContext = preparedMessages
            .filter(message => message !== lastUserMessage && ['user', 'assistant'].includes(message?.role))
            .map(message => message.role + ': ' + (typeof message.content === 'string' ? message.content : ''))
            .join('\n')
            .slice(-8000);
          const cognitivePlan = shaynCognitiveOrchestrator.createPlan(userText, conversationContext);
          const cognitiveGuidance = String(cognitivePlan?.guidance || '').trim();
          if (cognitiveGuidance) {
            const systemIndex = preparedMessages.findIndex(message => message?.role === 'system');
            if (systemIndex >= 0) {
              const currentSystem = String(preparedMessages[systemIndex].content || '');
              if (!currentSystem.includes('پروتکل شناختی شاین:')) {
                preparedMessages[systemIndex] = {
                  ...preparedMessages[systemIndex],
                  content: currentSystem + '\n\n' + cognitiveGuidance
                };
              }
            } else {
              preparedMessages.unshift({ role: 'system', content: cognitiveGuidance });
            }
          }
        }
      } catch (cognitiveError) {
        console.warn('Shayn cognitive planning skipped:', cognitiveError?.message || cognitiveError);
      }
    }
    const id = ++requestId;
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
          messages: preparedMessages,
          options: {
            max_new_tokens: Math.min(1200, Math.max(64, Number(options.max_new_tokens || 480))),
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
