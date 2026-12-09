// Shayn Core local image generation.
// Runs the open-weights model inside the user's browser via WebGPU; no image API,
// agent, Replicate, Cloudflare or Pollinations request is used for inference.
let clientPromise = null;
let loaded = false;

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

export async function shaynLocalImageGeneration(prompt, options={}){
  if(!('gpu' in navigator)){
    const e=new Error('موتور تصویر داخلی شاین به WebGPU نیاز دارد و در این دستگاه در دسترس نیست.');
    e.provider='Shayn Core Local Image Engine'; e.status=0; e.endpoint='WebGPU'; throw e;
  }
  const client=await getClient();
  if(!loaded){
    const caps=await client.detect();
    if(!caps?.webgpu){
      const e=new Error('WebGPU روی این دستگاه فعال نیست؛ موتور تصویر داخلی شاین نمی‌تواند مدل را اجرا کند.');
      e.provider='Shayn Core Local Image Engine'; e.status=0; e.endpoint='WebGPU'; throw e;
    }
    const load=await client.load('sd-turbo',{backendPreference:['webgpu']},()=>{});
    if(!load?.ok){
      const e=new Error('مدل تصویر داخلی شاین بارگذاری نشد: '+(load?.message||load?.reason||'unknown'));
      e.provider='Shayn Core Local Image Engine'; e.status=0; e.endpoint='local-model'; throw e;
    }
    loaded=true;
  }
  const seed=Number.isFinite(Number(options.seed))?Number(options.seed):Math.floor(Math.random()*2147483647);
  const {promise}=client.generate({prompt:String(prompt||'').trim(),seed},()=>{},{busyPolicy:'queue',debounceMs:0});
  const result=await promise;
  if(!result?.ok || !result.blob){
    const e=new Error('موتور تصویر داخلی شاین تصویر تولید نکرد: '+(result?.message||result?.reason||'unknown'));
    e.provider='Shayn Core Local Image Engine'; e.status=0; e.endpoint='local-model'; throw e;
  }
  const dataUrl=await blobToDataUrl(result.blob);
  return {id:'shayn_core_image_'+Date.now(),status:'succeeded',provider:'Shayn Core Local Image Engine',output:[dataUrl],urls:[dataUrl],local:true,timeMs:result.timeMs||0};
}

export async function shaynLocalImageCapabilities(){
  try{
    const client=await getClient();
    return {providers:['Shayn Core Local Image Engine'],primary:'Shayn Core Local Image Engine',fallback:[],ready:true,webgpu:!!(await client.detect())?.webgpu};
  }catch(error){
    return {providers:['Shayn Core Local Image Engine'],primary:'Shayn Core Local Image Engine',fallback:[],ready:false,error:error?.message||String(error)};
  }
}
