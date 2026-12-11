import { shaynNeuralSuperResolution, shaynSuperResolutionCapabilities } from './shaynImageSuperResolution.js?v=2';
// Shayn Core local image engine is retained as a compatibility module only.
// Device/GPU inference is intentionally disabled: image generation must use the cloud GPU pool.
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

function getResolutionProfile(deviceTier, options={}){
  const requested=String(options.resolution||'auto').toLowerCase();
  if(requested==='standard') return {label:'standard',width:512,height:512,scale:1};
  if(requested==='high') return deviceTier==='ultra'||deviceTier==='high'
    ? {label:'high',width:1024,height:1024,scale:2}
    : {label:'high-compatible',width:768,height:768,scale:1.5};
  if(requested==='ultra' && deviceTier==='ultra')
    return {label:'ultra',width:1536,height:1536,scale:3};
  if(deviceTier==='ultra') return {label:'ultra',width:1536,height:1536,scale:3};
  if(deviceTier==='high') return {label:'high',width:1024,height:1024,scale:2};
  if(deviceTier==='balanced') return {label:'balanced',width:768,height:768,scale:1.5};
  return {label:'standard',width:512,height:512,scale:1};
}

async function resizeBlobToTarget(blob, target){
  if(target.scale===1) return blob;
  const bitmap=await createImageBitmap(blob);
  const canvas=document.createElement('canvas');
  canvas.width=target.width;
  canvas.height=target.height;
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx){bitmap.close();return blob;}
  ctx.imageSmoothingEnabled=true;
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(bitmap,0,0,target.width,target.height);
  bitmap.close();
  return await new Promise((resolve,reject)=>{
    canvas.toBlob(out=>out?resolve(out):reject(new Error('تغییر اندازه خروجی انجام نشد.')),'image/png',0.95);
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
  const cores=Math.max(1,Number(navigator.hardwareConcurrency||2));
  const memory=Math.max(0,Number(navigator.deviceMemory||0));
  const strongGpu=!!caps.webgpu && !!caps.shaderF16;
  const score=(strongGpu?5:0)+(caps.webgpu?3:0)+(memory>=8?3:memory>=4?2:1)+(cores>=12?3:cores>=8?2:cores>=4?1:0);

  if(score>=10) return {
    tier:'ultra',
    model:'janus-pro-1b',
    promptSuffix:'high detail, refined lighting, realistic materials, intricate details, professional image quality'
  };
  if(score>=7) return {
    tier:'high',
    model:'sd-turbo',
    promptSuffix:'high detail, refined lighting, realistic materials, crisp professional image'
  };
  if(score>=4) return {
    tier:'balanced',
    model:'sd-turbo',
    promptSuffix:'detailed, clean lighting, sharp subject'
  };
  return {
    tier:'compatibility',
    model:'sd-turbo',
    promptSuffix:'clear subject, clean composition'
  };
}

function getGenerationProfile(profile, options={}){
  const requested=String(options.quality||'auto').toLowerCase();
  if(requested==='low') return {tier:'compatibility',suffix:'clear subject, clean composition'};
  if(requested==='high' && profile.tier==='compatibility') return {tier:'compatibility',suffix:'detailed, clean lighting, sharp subject'};
  return {tier:profile.tier,suffix:profile.promptSuffix};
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
      activeQualityTier=model==='janus-pro-1b' ? 'ultra' : profile.tier;
      activeBackend=load?.backendUsed || (model==='janus-pro-1b' ? 'webgpu' : (caps.webgpu ? 'webgpu' : 'wasm'));
      loaded=true;
      return;
    }
    if(model!==attempts[attempts.length-1]){
      try{ await client.unload(); }catch{}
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
  // Device/GPU inference is disabled. Never use the phone's GPU for image generation.
  throw makeError('تولید تصویر با GPU گوشی این دستگاه غیرفعال است؛ تولید تصویر فقط از GPU Pool ابری استفاده می‌کند.','local-gpu-disabled');
  const cleanPrompt=String(prompt||'').trim();
  if(!cleanPrompt) throw makeError('برای تولید تصویر باید توضیح تصویر وارد شود.','input');

  const client=await getClient();

  if(!loaded){
    const caps=await detectBackends(client);
    const profile=getDeviceProfile(caps);
    if(!caps.webgpu && !caps.wasm){
      throw makeError('این دستگاه هیچ backend قابل استفاده‌ای برای اجرای محلی مدل تصویر شاین ندارد.','local-backend');
    }
    await loadModel(client,caps,profile);
  }

  const caps=await detectBackends(client);
  const profile=getDeviceProfile(caps);
  const generationProfile=getGenerationProfile(profile,options);
  const resolutionProfile=getResolutionProfile(generationProfile.tier,options);
  const qualityPrompt=generationProfile.suffix
    ? cleanPrompt+', '+generationProfile.suffix
    : cleanPrompt;

  const seed=Number.isFinite(Number(options.seed))
    ? Number(options.seed)
    : Math.floor(Math.random()*2147483647);

  const {promise}=client.generate(
    {model:activeModel,prompt:qualityPrompt,seed},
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

  let finalBlob=result.blob;
  let superResolution=null;
  let superResolutionWarning=null;
  if(resolutionProfile.scale>1){
    try{
      const enhanced=await shaynNeuralSuperResolution(result.blob,{
        maxOutputPixels:generationProfile.tier==='compatibility'?6000000:12000000
      });
      finalBlob=await resizeBlobToTarget(enhanced.blob,resolutionProfile);
      superResolution={
        applied:true,
        model:enhanced.model,
        scale:enhanced.scale,
        timeMs:enhanced.timeMs
      };
    }catch(error){
      superResolutionWarning=error?.message||String(error);
      finalBlob=await resizeBlobToTarget(result.blob,resolutionProfile);
      superResolution={applied:false,model:'Real-ESRGAN-general-x4v3',fallback:'high-quality canvas resize'};
    }
  }
  const dataUrl=await blobToDataUrl(finalBlob);

  return {
    id:'shayn_core_image_'+Date.now(),
    status:'succeeded',
    provider:'Shayn Core Local Image Engine',
    model:activeModel,
    qualityTier:activeQualityTier,
    requestedQuality:String(options.quality||'auto'),
    deviceTier:generationProfile.tier,
    resolution:resolutionProfile.label,
    outputWidth:resolutionProfile.width,
    outputHeight:resolutionProfile.height,
    superResolution,
    superResolutionWarning,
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
      providers:['Cloud GPU Pool'],
      primary:'Cloud GPU Pool',
      fallback:[],
      ready:false,
      webgpu:caps.webgpu,
      wasm:caps.wasm,
      shaderF16:caps.shaderF16,
      activeBackend:activeBackend,
      activeModel:activeModel,
      qualityTier:activeQualityTier,
      superResolution:await shaynSuperResolutionCapabilities()
    };
  }catch(error){
    return {
      providers:['Cloud GPU Pool'],
      primary:'Cloud GPU Pool',
      fallback:[],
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
