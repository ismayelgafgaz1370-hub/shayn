// Shayn local voice asset bootstrap.
// The Pages build packages the Persian Geode/Ava-82M Kokoro model and the
// sherpa-onnx WASM runtime. No runtime cloud TTS is used.
import { shaynLocalVoiceRuntime } from './shaynLocalVoiceRuntime.js?v=1.4.0';
import { shaynKokoroWebTTS } from './shaynKokoroWebTTS.js?v=1';
const result = await shaynLocalVoiceRuntime.loadAssetManifest();
let ttsInit = null;
if (result?.ok && result.manifest?.assets?.tts?.persianGeode) {
  try {
    ttsInit = await shaynKokoroWebTTS.init();
    shaynLocalVoiceRuntime.registerTTS(shaynKokoroWebTTS);
  } catch (error) {
    ttsInit = {ok:false,error:String(error?.message||error)};
  }
}
if (typeof window !== 'undefined') {
  window.ShaynLocalVoiceAssets = Object.freeze({...result, tts:ttsInit});
}
export default Object.freeze({...result, tts:ttsInit});
