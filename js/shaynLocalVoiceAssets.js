// Shayn local voice asset bootstrap.
// The Pages build packages the Persian Geode/Ava-82M Kokoro model and the
// sherpa-onnx WASM runtime. No runtime cloud TTS is used.
import { shaynLocalVoiceRuntime } from './shaynLocalVoiceRuntime.js?v=1.4.1';
import { shaynKokoroWebTTS } from './shaynKokoroWebTTS.js?v=2259';

if (typeof window !== 'undefined') {
  window.ShaynLocalVoiceAssets = Object.freeze({ok:false, tts:{ok:false,error:'tts_initializing'}, pending:true});
}

const result = await shaynLocalVoiceRuntime.loadAssetManifest();
let ttsInit = null;

// Do not block real TTS on a manifest capability flag. The runtime itself is
// the source of truth: if the worker/model assets are reachable, initialize
// Kokoro and register it. This fixes the false "model not available" state
// caused by an incomplete/older manifest.
if (result?.ok) {
  try {
    ttsInit = await shaynKokoroWebTTS.init();
    const registered = shaynLocalVoiceRuntime.registerTTS(shaynKokoroWebTTS);
    if (!registered?.ok) {
      ttsInit = {ok:false,error:registered?.error||'tts_register_failed'};
    }
  } catch (error) {
    ttsInit = {ok:false,error:String(error?.message||error)};
  }
} else {
  ttsInit = {ok:false,error:result?.error||'voice_asset_manifest_unavailable'};
}

if (typeof window !== 'undefined') {
  window.ShaynLocalVoiceAssets = Object.freeze({...result, tts:ttsInit, pending:false});
}
export default Object.freeze({...result, tts:ttsInit});
