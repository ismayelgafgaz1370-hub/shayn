/* Shayn runtime/version verifier — build 228 */
(function(){
  'use strict';
  const BUILD='228';
  const MANIFEST_URL='./version.json?v='+BUILD;
  const state={build:BUILD,status:'starting',manifest:null,checks:[],error:null};

  async function sha256(buffer){
    if (!window.crypto?.subtle) throw new Error('Web Crypto SHA-256 unavailable');
    const digest=await window.crypto.subtle.digest('SHA-256',buffer);
    return Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
  }

  async function checkAsset(asset){
    const url=new URL(asset.path,document.baseURI);
    const response=await fetch(url.href,{cache:'no-store',credentials:'same-origin'});
    if(!response.ok) throw new Error(asset.path+' HTTP '+response.status);
    const bytes=await response.arrayBuffer();
    const actual='sha256-'+await sha256(bytes);
    const ok=actual===asset.sha256;
    state.checks.push({path:asset.path,ok,expected:asset.sha256,actual});
    return ok;
  }

  async function verify(){
    state.status='loading-manifest';
    const response=await fetch(MANIFEST_URL,{cache:'no-store',credentials:'same-origin'});
    if(!response.ok) throw new Error('version.json HTTP '+response.status);
    const manifest=await response.json();
    state.manifest=manifest;
    if(String(manifest.build)!==BUILD) throw new Error('build mismatch: manifest='+manifest.build+' runtime='+BUILD);
    state.status='checking-assets';
    for(const asset of (manifest.assets||[])) await checkAsset(asset);
    const failed=state.checks.filter(x=>!x.ok);
    state.status=failed.length?'mismatch':'verified';
    state.error=failed.length?('SHA-256 mismatch: '+failed.map(x=>x.path).join(', ')):null;
    window.ShaynRuntimeVerification=state;
    window.dispatchEvent(new CustomEvent('shayn:runtime-verified',{detail:state}));
    if(failed.length) console.error('[ShaynRuntime] VERSION MISMATCH',state);
    else console.info('[ShaynRuntime] VERIFIED',state);
    return state;
  }

  window.ShaynRuntimeVerifier={verify,state};
  window.addEventListener('DOMContentLoaded',()=>setTimeout(()=>verify().catch(error=>{
    state.status='error';
    state.error=String(error?.message||error);
    window.ShaynRuntimeVerification=state;
    console.error('[ShaynRuntime] verification failed',error);
  }),50));
})();