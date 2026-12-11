// Shayn local voice asset bootstrap.
// Runtime voice assets are produced by the GitHub Pages build and are never fetched from third-party services at runtime.
import { shaynLocalVoiceRuntime } from './shaynLocalVoiceRuntime.js?v=1.1';
const result = await shaynLocalVoiceRuntime.loadAssetManifest();
if (typeof window !== 'undefined') {
  window.ShaynLocalVoiceAssets = Object.freeze(result);
}
export default result;
