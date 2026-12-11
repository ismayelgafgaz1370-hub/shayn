// Shayn local voice asset bootstrap.
// The Pages build packages the Persian Geode/Ava-82M Kokoro model and the
// sherpa-onnx WASM runtime. No runtime cloud TTS is used.
import { shaynLocalVoiceRuntime } from './shaynLocalVoiceRuntime.js?v=1.4.0';
import { shaynKokoroWebTTS } from './shaynKokoroWebTTS.js?v=2256';
if (typeof window !== 'undefined') {
  window.ShaynLocalVoiceAssets = Object.freeze({ok:false, tts:{ok:false,error:'tts_initializing'}, pending:true});
}
const result = await shaynLocalVoiceRuntime.loadAssetManifest();
let ttsInit = null;
const manifest = result?.manifest || {};
const hasPersianTTS = !!(
  manifest?.assets?.tts?.persianGeode ||
  manifest?.assetsPath === 'tts/kokoro-fa/' ||
  manifest?.model === 'Geode-TTS-fa'
);
if (result?.ok && hasPersianTTS) {
  try {
    ttsInit = await shaynKokoroWebTTS.init();
    const registered = shaynLocalVoiceRuntime.registerTTS(shaynKokoroWebTTS);
    if (!registered?.ok) ttsInit = {ok:false,error:registered?.error||'tts_register_failed'};
  } catch (error) {
    ttsInit = {ok:false,error:String(error?.message||error)};
  }
} else if (result?.ok) {
  ttsInit = {ok:false,error:'persian_tts_assets_not_declared_in_manifest'};
}
if (typeof window !== 'undefined') {
  window.ShaynLocalVoiceAssets = Object.freeze({...result, tts:ttsInit, pending:false});
}
export default Object.freeze({...result, tts:ttsInit});
