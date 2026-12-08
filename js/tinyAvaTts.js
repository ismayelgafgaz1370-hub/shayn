// Shayn Tiny-Ava v2 browser TTS bridge.
let worker = null;
let readyPromise = null;
let requestId = 0;
let activeAudio = [];
let audioContext = null;
let nextPlayTime = 0;

function getWorker() {
  if (worker) return worker;
  worker = new Worker('./js/tinyAvaTtsWorker.js?v=3');
  return worker;
}
function stopAudio() {
  for (const source of activeAudio) { try { source.stop(); } catch (_) {} }
  activeAudio = [];
  nextPlayTime = 0;
}
function enqueue(samples, sampleRate) {
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)({sampleRate});
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  const buffer = audioContext.createBuffer(1, samples.length, sampleRate);
  buffer.getChannelData(0).set(samples);
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.connect(audioContext.destination);
  const now = audioContext.currentTime;
  const start = Math.max(now + 0.01, nextPlayTime);
  source.start(start);
  nextPlayTime = start + buffer.duration + 0.08;
  activeAudio.push(source);
  source.onended = () => { activeAudio = activeAudio.filter(x => x !== source); };
}
function unlockAudio() {
  try {
    if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  } catch (_) {}
}
window.addEventListener('pointerdown', unlockAudio, {passive:true});
window.addEventListener('touchstart', unlockAudio, {passive:true});
window.addEventListener('keydown', unlockAudio, {passive:true});

function ensureReady() {
  if (readyPromise) return readyPromise;
  const w = getWorker();
  readyPromise = new Promise((resolve, reject) => {
    const onMessage = e => {
      if (e.data?.type === 'ready') { w.removeEventListener('message', onMessage); resolve(true); }
      if (e.data?.type === 'error') { w.removeEventListener('message', onMessage); reject(new Error(e.data.message || e.data.msg || 'Tiny-Ava load failed')); }
    };
    w.addEventListener('message', onMessage);
    w.postMessage({type:'load'});
  }).catch(error => { readyPromise = null; throw error; });
  return readyPromise;
}
export const tinyAvaTts = {
  async speak(text, options = {}) {
    unlockAudio();
    const message = String(text || '').replace(/\s+/g, ' ').trim();
    if (!message) return false;
    await ensureReady();
    stopAudio();
    const w = getWorker();
    const id = ++requestId;
    nextPlayTime = audioContext?.currentTime || 0;
    return new Promise((resolve, reject) => {
      const onMessage = e => {
        const m = e.data || {};
        if (m.id !== id && m.type !== 'ready') return;
        if (m.type === 'status') {
          window.dispatchEvent(new CustomEvent('shayn:tiny-ava-status', {detail:m}));
        } else if (m.type === 'chunk' && m.id === id) {
          enqueue(m.audio, m.sampleRate);
        } else if (m.type === 'done' && m.id === id) {
          w.removeEventListener('message', onMessage);
          window.dispatchEvent(new CustomEvent('shayn:tiny-ava-done', {detail:m.stats || {}}));
          resolve(true);
        } else if (m.type === 'error' && m.id === id) {
          w.removeEventListener('message', onMessage);
          reject(new Error(m.message || m.msg || 'Tiny-Ava TTS failed'));
        }
      };
      w.addEventListener('message', onMessage);
      w.postMessage({
        type:'speak', id, text:message,
        voice: options.voice || localStorage.getItem('shayn.tiny_ava_voice') || 'mana',
        speed: Number(options.speed || localStorage.getItem('shayn.tiny_ava_speed') || 1),
        pitchShift: Number(options.pitchShift || 0),
        pitchRange: Number(options.pitchRange || 1.05)
      });
    });
  },
  stop() {
    const w = getWorker();
    const id = ++requestId;
    w.postMessage({type:'cancel', id});
    stopAudio();
    return true;
  },
  load() { unlockAudio(); return ensureReady(); },
  unlock() { unlockAudio(); return true; }
};
window.tinyAvaTts = tinyAvaTts;
