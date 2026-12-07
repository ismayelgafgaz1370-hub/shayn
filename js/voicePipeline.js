// Shayn unified voice pipeline.
// Voice input -> Voice/STT -> Shayn Core -> Router/Tools -> response -> TTS.
const STAGES = Object.freeze(['input','stt','core','decision','tools','response','output']);

let state = {
  active: false,
  stage: 'idle',
  transcript: '',
  lastError: '',
  updatedAt: 0
};

function publish(stage, extra = {}) {
  state = { ...state, stage, updatedAt: Date.now(), ...extra };
  try { window.dispatchEvent(new CustomEvent('shayn:voice-pipeline', { detail: { ...state } })); } catch (_) {}
  return state;
}

export const shaynVoicePipeline = {
  stages: STAGES,
  getState() { return { ...state }; },

  async runTurn({ transcript, processText, speak = true } = {}) {
    const text = String(transcript || '').trim();
    if (!text || typeof processText !== 'function') return null;

    state = { ...state, active: true, transcript: text, lastError: '' };
    publish('input');

    publish('stt', { transcript: text });

    // Shayn Core owns intent, memory, planning and execution routing.
    publish('core');
    publish('decision');

    // processText is Shayn's normal text pipeline, so all existing tools
    // (web/files/vision/code/etc.) remain available to voice requests.
    publish('tools');
    try {
      const result = await processText(text, { speakReply: !!speak, voicePipeline: true });
      publish('response', { result });
      if (speak) publish('output');
      return result;
    } catch (error) {
      state = { ...state, lastError: error?.message || String(error) };
      publish('response', { lastError: state.lastError });
      throw error;
    } finally {
      state = { ...state, active: false };
      try { window.dispatchEvent(new CustomEvent('shayn:voice-pipeline-end', { detail: { ...state } })); } catch (_) {}
    }
  }
};
