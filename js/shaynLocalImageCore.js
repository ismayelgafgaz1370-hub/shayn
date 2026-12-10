// Shayn Core local image generation.
// Local-first browser inference: WebGPU when available, experimental WASM fallback otherwise.
// No image API, agent, Replicate, Cloudflare or Pollinations request is used for inference.
let clientPromise = null;
let loaded = false;
let activeBackend = null;

const WASM_PATHS = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/';

async function getClient(){
  if(!clientPromise){
    clientPromise = import('https://esm.sh/web-txt2img@0.3.1')
      .then(mod => mod.Txt2ImgWorkerClient.createDefault());
  }
  return clientPromise;
}

function blobToDataUrl(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result||''));
    reader.onerror=()=>reject(reader.error||new Error('نتوانستم تصویر داخلی را بخوانم.'));
    reader.readAsDataURL(blob);
  });
}

function makeError(message, endpoint='local-model'){
  const e=new Error(message);
  e.provider='Shayn Core Local Image Engine';
  e.status=0;
  e.endpoint=endpoint;
  return e;
}

async function detectBackends(client){
  const caps=await client.detect();
  return {
    webgpu:!!caps?.webgpu,
    wasm:!!caps?.wasm,
    shaderF16:!!caps?.shaderF16
  };
}

async function loadLocalModel(client, caps){
  const preferences=caps.webgpu ? ['webgpu','wasm'] : ['wasm'];
  const load=await client.load('sd-turbo',{
    backendPreference:preferences,
    wasmPaths:WASM_PATHS,
    wasmNumThreads:1,
    wasmSimd:true
  },()=>{});

  if(!load?.ok){
    const reason=load?.message||load?.reason||'unknown';
    throw makeError(
      caps.webgpu || caps.wasm
        ? 'مدل تصویر داخلی شاین بارگذاری نشد: '+reason
        : 'این دستگاه نه WebGPU قابل استفاده دارد و نه WASM مناسب برای اجرای مدل تصویر شاین.',
      'local-backend'
    );
  }

  activeBackend=caps.webgpu ? 'webgpu' : 'wasm';
  loaded=true;
}

export async function shaynLocalImageGeneration(prompt, options={}){
  const cleanPrompt=String(prompt||'').trim();
  if(!cleanPrompt) throw makeError('برای تولید تصویر باید توضیح تصویر وارد شود.','input');

  const client=await getClient();

  if(!loaded){
    const caps=await detectBackends(client);
    if(!caps.webgpu && !caps.wasm){
      throw makeError('این دستگاه هیچ backend قابل استفاده‌ای برای اجرای محلی مدل تصویر شاین ندارد.','local-backend');
    }
    await loadLocalModel(client,caps);
  }

  const seed=Number.isFinite(Number(options.seed))
    ? Number(options.seed)
    : Math.floor(Math.random()*2147483647);

  const {promise}=client.generate(
    {prompt:cleanPrompt,seed},
    ()=>{},
    {busyPolicy:'queue',debounceMs:0}
  );

  const result=await promise;

  if(!result?.ok || !result.blob){
    const reason=result?.message||result?.reason||'unknown';
    throw makeError(
      'موتور تصویر داخلی شاین تصویر تولید نکرد: '+reason,
      'local-model'
    );
  }

  const dataUrl=await blobToDataUrl(result.blob);

  return {
    id:'shayn_core_image_'+Date.now(),
    status:'succeeded',
    provider:'Shayn Core Local Image Engine',
    backend:activeBackend,
    output:[dataUrl],
    urls:[dataUrl],
    local:true,
    timeMs:result.timeMs||0
  };
}

export async function shaynLocalImageCapabilities(){
  try{
    const client=await getClient();
    const caps=await detectBackends(client);
    return {
      providers:['Shayn Core Local Image Engine'],
      primary:'Shayn Core Local Image Engine',
      fallback:['WASM local inference'],
      ready:caps.webgpu||caps.wasm,
      webgpu:caps.webgpu,
      wasm:caps.wasm,
      shaderF16:caps.shaderF16,
      activeBackend:activeBackend
    };
  }catch(error){
    return {
      providers:['Shayn Core Local Image Engine'],
      primary:'Shayn Core Local Image Engine',
      fallback:['WASM local inference'],
      ready:false,
      webgpu:false,
      wasm:false,
      activeBackend:null,
      error:error?.message||String(error)
    };
  }
}
