/* Shayn runtime/version verifier — build 229 */
(function(){
  'use strict';
  const BUILD='229';
  const MANIFEST_URL='./version.json?v='+BUILD;
  const state={build:BUILD,status:'starting',manifest:null,checks:[],error:null};

  function hex(buffer){
    return Array.from(new Uint8Array(buffer)).map(b=>b.toString(16).padStart(2,'0')).join('');
  }

  async function sha256(bytes){
    if (!globalThis.crypto?.subtle) return null;
    return hex(await crypto.subtle.digest('SHA-256',bytes));
  }

  async function gitBlobSha(bytes){
    if (!globalThis.crypto?.subtle) return null;
    const header=new TextEncoder().encode('blob '+bytes.byteLength+'\\0');
    const data=new Uint8Array(header.byteLength+bytes.byteLength);
    data.set(header,0);
    data.set(new Uint8Array(bytes),header.byteLength);
    return hex(await crypto.subtle.digest('SHA-1',data));
  }

  async function checkAsset(asset){
    const url=new URL(asset.path,document.baseURI);
    const response=await fetch(url.href,{cache:'no-store',credentials:'same-origin'});
    if(!response.ok) throw new Error(asset.path+' HTTP '+response.status);
    const bytes=await response.arrayBuffer();
    const actualBytes=bytes.byteLength;
    const actualSha256=await sha256(bytes);
    const actualGitBlobSha=await gitBlobSha(bytes);
    const apiUrl='https://api.github.com/repos/ismayelgafgaz1370-hub/shayn/contents/'+asset.path.split('/').map(encodeURIComponent).join('/')+'?ref=main';
    const apiResponse=await fetch(apiUrl,{cache:'no-store'});
    if(!apiResponse.ok) throw new Error(asset.path+' GitHub API HTTP '+apiResponse.status);
    const api=await apiResponse.json();
    const gitHubSha=String(api.sha||'');
    const shaOk=!asset.blobSha || actualGitBlobSha===asset.blobSha;
    const repoShaOk=!asset.blobSha || gitHubSha===asset.blobSha;
    const sha256Ok=!asset.sha256 || actualSha256===asset.sha256;
    const bytesOk=asset.bytes==null || Number(asset.bytes)===actualBytes;
    const ok=shaOk && repoShaOk && sha256Ok && bytesOk;
    state.checks.push({
      path:asset.path,ok,bytes:actualBytes,bytesOk,
      expectedBlobSha:asset.blobSha||null,actualGitBlobSha,repoBlobSha:gitHubSha,repoShaOk,
      expectedSha256:asset.sha256||null,actualSha256,sha256Ok
    });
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
    state.error=failed.length?'Runtime asset mismatch: '+failed.map(x=>x.path).join(', '):null;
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
    window.dispatchEvent(new CustomEvent('shayn:runtime-verified',{detail:state}));
    console.error('[ShaynRuntime] verification failed',error);
  }),50));
})();