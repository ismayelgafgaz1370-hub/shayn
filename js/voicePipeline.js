// Shayn voice pipeline: browser STT/TTS bridge used by voice and video conversations.
// LiveKit remains the realtime transport; when a remote Voice Agent is available,
// its STT/TTS audio tracks take precedence. Browser speech APIs are the local fallback.

const RecognitionCtor = () => window.SpeechRecognition || window.webkitSpeechRecognition || null;

export function supportsSpeechToText() { return !!RecognitionCtor(); }
export function supportsTextToSpeech() { return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined'; }

export function createSpeechToText(options = {}) {
  const Recognition = RecognitionCtor();
  if (!Recognition) throw new Error('تبدیل صوت به متن در این مرورگر پشتیبانی نمی‌شود.');
  const recognition = new Recognition();
  recognition.lang = options.lang || 'fa-IR';
  recognition.continuous = options.continuous !== false;
  recognition.interimResults = options.interimResults !== false;
  recognition.maxAlternatives = 1;
  if (typeof options.onStart === 'function') recognition.onstart = options.onStart;
  if (typeof options.onResult === 'function') recognition.onresult = options.onResult;
  if (typeof options.onError === 'function') recognition.onerror = options.onError;
  if (typeof options.onEnd === 'function') recognition.onend = options.onEnd;
  return recognition;
}

export function stopSpeechToText(recognition) {
  try { recognition?.stop?.(); } catch (_) {}
}

export async function textToSpeech(text, options = {}) {
  const message = String(text || '').replace(/\\s+/g, ' ').trim();
  if (!message) return false;
  if (!supportsTextToSpeech()) throw new Error('تبدیل متن به صوت در این مرورگر پشتیبانی نمی‌شود.');
  const synth = window.speechSynthesis;
  try { synth.cancel(); } catch (_) {}
  const voices = synth.getVoices ? synth.getVoices() : [];
  const voice = voices.find(v => /^fa(-|_)?ir$/i.test(v.lang)) || voices.find(v => /^fa(-|_)/i.test(v.lang)) || voices.find(v => /persian|فارسی/i.test(v.name || ''));
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = options.lang || voice?.lang || 'fa-IR';
  if (voice) utterance.voice = voice;
  utterance.rate = Number.isFinite(options.rate) ? options.rate : 0.92;
  utterance.pitch = Number.isFinite(options.pitch) ? options.pitch : 1;
  utterance.volume = Number.isFinite(options.volume) ? options.volume : 1;
  await new Promise((resolve, reject) => {
    utterance.onend = resolve;
    utterance.onerror = () => reject(new Error('تبدیل متن به صوت انجام نشد.'));
    synth.resume?.();
    synth.speak(utterance);
  });
  return true;
}

export const shaynVoicePipeline = {
  supportsSpeechToText,
  supportsTextToSpeech,
  createSpeechToText,
  stopSpeechToText,
  textToSpeech,
  async runTurn({ transcript, speak = true, processText, speakText } = {}) {
    const text = String(transcript || '').trim();
    if (!text) return null;
    if (typeof processText !== 'function') return text;
    const result = await processText(text, { speakReply: !!speak, voicePipeline: true, sourceType: 'audio' });
    if (speak && typeof speakText === 'function' && typeof result === 'string' && result.trim()) await speakText(result);
    return result;
  }
};
