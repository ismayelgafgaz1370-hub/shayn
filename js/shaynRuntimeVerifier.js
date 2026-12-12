/* Shayn runtime/version verifier — build 228 */
(function(){
  'use strict';
  const BUILD='228';
  const MANIFEST_URL='./version.json?v='+BUILD;
  const state={build:BUILD,status:'starting',manifest:null,checks:[],error:null};

  async function checkAsset(asset){
    const url=new URL(asset.path,document.baseURI);
    const response=await fetch(url.href,{cache:'no-store',credentials:'same-origin'});
    if(!response.ok) throw new Error(asset.path+' HTTP '+response.status);
    const bytes=await response.arrayBuffer();
    const actualBytes=bytes.byteLength;
    const apiUrl='https://api.github.com/repos/ismayelgafgaz1370-hub/shayn/contents/'+asset.path.split('/').map(encodeURIComponent).join('/')+'?ref=main';
    const apiResponse=await fetch(apiUrl,{cache:'no-store'});
    if(!apiResponse.ok) throw new Error(asset.path+' GitHub API HTTP '+apiResponse.status);
    const api=await apiResponse.json();
    const ok=api.sha===asset.blobSha && (asset.bytes==null || Number(asset.bytes)===actualBytes);
    state.checks.push({path:asset.path,ok,expectedBlobSha:asset.blobSha,repoBlobSha:api.sha,bytes:actualBytes});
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
    state.error=failed.length?('GitHub blob mismatch: '+failed.map(x=>x.path).join(', ')):null;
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