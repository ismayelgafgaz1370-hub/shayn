// Boots the local cognition layer before the chat application.
// The bridge only enriches Shayn's existing cloud chat request; other network calls are untouched.
import { localIntelligenceCore } from './localIntelligenceCore.js';

if (typeof window !== 'undefined' && !window.__shaynHybridBridgeInstalled) {
  window.__shaynHybridBridgeInstalled = true;
  const nativeFetch = window.fetch.bind(window);

  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : (input?.url || '');
    const isShaynCloudChat = /api\.groq\.com\/openai\/v1\/chat\/completions/i.test(url);
    if (!isShaynCloudChat || !init || typeof init.body !== 'string') {
      return nativeFetch(input, init);
    }

    try {
      const payload = JSON.parse(init.body);\n      if (/api\\.groq\\.com\\/openai\\/v1\\/chat\\/completions/i.test(url) && /llama-3\\.1-8b-instant/i.test(String(payload.model || ''))) { payload.model = 'openai/gpt-oss-20b'; }
      const messages = Array.isArray(payload.messages) ? payload.messages : [];
      const lastUser = [...messages].reverse().find(message => message?.role === 'user');
      const userText = typeof lastUser?.content === 'string' ? lastUser.content : '';
      if (userText) {
        const decision = await localIntelligenceCore.analyze(userText);
        const localContext = await localIntelligenceCore.buildContext(userText, decision);
        const systemMessage = messages.find(message => message?.role === 'system');
        if (systemMessage) {
          systemMessage.content = String(systemMessage.content || '') +
            '\n\n' + localContext;
        } else {
          messages.unshift({ role: 'system', content: localContext });
        }
        payload.messages = messages;
        init = { ...init, body: JSON.stringify(payload) };
      }
    } catch (error) {
      // A local cognition failure must never prevent the existing cloud request.
      console.warn('Shayn hybrid bridge fallback:', error?.message || error);
    }
    return nativeFetch(input, init);
  };
}
