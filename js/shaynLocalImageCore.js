// Shayn Core local image generation.
// Local-first browser inference: WebGPU when available, experimental WASM fallback otherwise.
// No image API, agent, Replicate, Cloudflare or Pollinations request is used for inference.
let clientPromise = null;
let loaded = false;
let activeBackend = null;
let activeModel = null;
let activeQualityTier = null;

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

function getDeviceProfile(caps){
  const cores=Number(navigator.hardwareConcurrency||2);
  const memory=Number(navigator.deviceMemory||0);
  const strongGpu=!!caps.webgpu && !!caps.shaderF16;
  if(strongGpu && cores>=8 && memory>=8) return {tier:'high',model:'janus-pro-1b'};
  if(caps.webgpu && (cores>=4 || memory>=4)) return {tier:'balanced',model:'sd-turbo'};
  return {tier:'compatibility',model:'sd-turbo'};
}

async function loadModel(client, caps, profile){
  const preferred=profile.model;
  const attempts=preferred==='janus-pro-1b' ? ['janus-pro-1b','sd-turbo'] : ['sd-turbo'];
  let lastReason='unknown';

  for(const model of attempts){
    if(model==='janus-pro-1b' && !caps.webgpu) continue;
    const preferences=model==='janus-pro-1b'
      ? ['webgpu']
      : (caps.webgpu ? ['webgpu','wasm'] : ['wasm']);

    const load=await client.load(model,{
      backendPreference:preferences,
      wasmPaths:WASM_PATHS,
      wasmNumThreads:Math.max(1,Math.min(4,Number(navigator.hardwareConcurrency||2))),
      wasmSimd:true
    },()=>{});

    if(load?.ok){
      activeModel=model;
      activeQualityTier=model==='janus-pro-1b' ? 'high' : profile.tier;
      activeBackend=model==='janus-pro-1b' ? 'webgpu' : (caps.webgpu ? 'webgpu' : 'wasm');
      loaded=true;
      return;
    }
    lastReason=load?.message||load?.reason||lastReason;
  }

  throw makeError(
    caps.webgpu || caps.wasm
      ? 'مدل تصویر داخلی شاین بارگذاری نشد: '+lastReason
      : 'این دستگاه نه WebGPU قابل استفاده دارد و نه WASM مناسب برای اجرای مدل تصویر شاین.',
    'local-backend'
  );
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
    await loadModel(client,caps,getDeviceProfile(caps));
  }

  const seed=Number.isFinite(Number(options.seed))
    ? Number(options.seed)
    : Math.floor(Math.random()*2147483647);

  const {promise}=client.generate(
    {model:activeModel,prompt:cleanPrompt,seed},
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
    model:activeModel,
    qualityTier:activeQualityTier,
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
      activeBackend:activeBackend,
      activeModel:activeModel,
      qualityTier:activeQualityTier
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
      activeModel:null,
      qualityTier:null,
      error:error?.message||String(error)
    };
  }
}
