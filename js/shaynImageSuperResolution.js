// Shayn Core neural super-resolution: Real-ESRGAN x4 general-purpose ONNX.
// Runs on-device with ONNX Runtime Web (WASM). Model is downloaded once and browser-cached.
let runtimePromise = null;
let sessionPromise = null;

const MODEL_URL = 'https://huggingface.co/thisismert/real-esrgan-onnx/resolve/main/onnx/realesr-general-x4v3.onnx';
const WASM_BASE = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';

async function getRuntime(){
  if(!runtimePromise){
    runtimePromise = import('https://esm.sh/onnxruntime-web@1.20.1').then(ort=>{
      ort.env.wasm.wasmPaths = WASM_BASE;
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.simd = true;
      return ort;
    });
  }
  return runtimePromise;
}

async function getSession(){
  if(!sessionPromise){
    sessionPromise = (async()=>{
      const ort=await getRuntime();
      return ort.InferenceSession.create(MODEL_URL,{
        executionProviders:['wasm'],
        graphOptimizationLevel:'all'
      });
    })().catch(error=>{
      sessionPromise=null;
      throw error;
    });
  }
  return sessionPromise;
}

function imageDataToTensor(ort, imageData){
  const {width,height,data}=imageData;
  const plane=width*height;
  const input=new Float32Array(plane*3);
  for(let i=0;i<plane;i++){
    input[i]=data[i*4]/255;
    input[plane+i]=data[i*4+1]/255;
    input[plane*2+i]=data[i*4+2]/255;
  }
  return new ort.Tensor('float32',input,[1,3,height,width]);
}

function copyTile(output, outputWidth, target, targetWidth, targetHeight, x, y, sourceTileSize, crop, outScale=4){
  const srcWidth=sourceTileSize*outScale;
  const left=crop*outScale;
  const top=crop*outScale;
  const copySize=(sourceTileSize-2*crop)*outScale;
  const destX=(x+crop)*outScale;
  const destY=(y+crop)*outScale;
  const plane=outputWidth*outputWidth;
  for(let row=0;row<copySize;row++){
    const sy=top+row;
    const dy=destY+row;
    if(dy>=targetHeight) break;
    const maxW=Math.min(copySize,targetWidth-destX);
    for(let col=0;col<maxW;col++){
      const si=sy*outputWidth+left+col;
      const di=((dy*targetWidth)+(destX+col))*4;
      target[di]=Math.max(0,Math.min(255,Math.round(output[si]*255)));
      target[di+1]=Math.max(0,Math.min(255,Math.round(output[plane+si]*255)));
      target[di+2]=Math.max(0,Math.min(255,Math.round(output[plane*2+si]*255)));
      target[di+3]=255;
    }
  }
}

export async function shaynNeuralSuperResolution(blob, options={}){
  const started=Date.now();
  const bitmap=await createImageBitmap(blob);
  const source=document.createElement('canvas');
  source.width=bitmap.width;
  source.height=bitmap.height;
  const sourceCtx=source.getContext('2d',{willReadFrequently:true});
  sourceCtx.drawImage(bitmap,0,0);
  bitmap.close();

  const scale=4;
  const outputWidth=source.width*scale;
  const outputHeight=source.height*scale;
  const maxPixels=Number(options.maxOutputPixels||12000000);
  if(outputWidth*outputHeight>maxPixels){
    const factor=Math.sqrt(maxPixels/(outputWidth*outputHeight));
    const resized=document.createElement('canvas');
    resized.width=Math.max(1,Math.floor(source.width*factor));
    resized.height=Math.max(1,Math.floor(source.height*factor));
    const resizedCtx=resized.getContext('2d');
    if(!resizedCtx) throw new Error('ساخت تصویر ورودی برای Super-Resolution ممکن نشد.');
    resizedCtx.imageSmoothingEnabled=true;
    resizedCtx.imageSmoothingQuality='high';
    resizedCtx.drawImage(source,0,0,resized.width,resized.height);
    source.width=resized.width;
    source.height=resized.height;
    source.getContext('2d').drawImage(resized,0,0);
  }

  const ort=await getRuntime();
  const session=await getSession();
  const inputName=session.inputNames[0];
  const outputName=session.outputNames[0];
  const target=document.createElement('canvas');
  target.width=source.width*scale;
  target.height=source.height*scale;
  const targetCtx=target.getContext('2d',{willReadFrequently:true});
  const outputImage=targetCtx.createImageData(target.width,target.height);
  const tile=96;
  const overlap=8;
  const step=tile-overlap*2;

  for(let y=0;y<source.height;y+=step){
    for(let x=0;x<source.width;x+=step){
      const cropX=Math.max(0,x-overlap);
      const cropY=Math.max(0,y-overlap);
      const cropRight=Math.min(source.width,x+step+overlap);
      const cropBottom=Math.min(source.height,y+step+overlap);
      const w=cropRight-cropX;
      const h=cropBottom-cropY;
      const tileCanvas=document.createElement('canvas');
      tileCanvas.width=w;
      tileCanvas.height=h;
      const tileCtx=tileCanvas.getContext('2d',{willReadFrequently:true});
      tileCtx.drawImage(source,cropX,cropY,w,h,0,0,w,h);
      const pixels=tileCtx.getImageData(0,0,w,h);
      const tensor=imageDataToTensor(ort,pixels);
      const result=await session.run({[inputName]:tensor});
      const out=result[outputName];
      const dims=out.dims;
      const outH=dims[dims.length-2];
      const outW=dims[dims.length-1];
      const values=out.data;
      const cropLeft=x===0?0:overlap;
      const cropTop=y===0?0:overlap;
      const validW=Math.min(step,source.width-x);
      const validH=Math.min(step,source.height-y);
      const plane=outW*outH;
      const baseX=x*scale;
      const baseY=y*scale;
      for(let row=0;row<validH*scale;row++){
        for(let col=0;col<validW*scale;col++){
          const si=(cropTop*scale+row)*outW+(cropLeft*scale+col);
          const di=((baseY+row)*target.width+(baseX+col))*4;
          outputImage.data[di]=Math.max(0,Math.min(255,Math.round(values[si]*255)));
          outputImage.data[di+1]=Math.max(0,Math.min(255,Math.round(values[plane+si]*255)));
          outputImage.data[di+2]=Math.max(0,Math.min(255,Math.round(values[plane*2+si]*255)));
          outputImage.data[di+3]=255;
        }
      }
      tileCanvas.width=tileCanvas.height=1;
    }
  }
  targetCtx.putImageData(outputImage,0,0);
  return {
    blob:await new Promise((resolve,reject)=>target.toBlob(v=>v?resolve(v):reject(new Error('ساخت خروجی Super-Resolution ناموفق بود.')),'image/png')),
    model:'Real-ESRGAN-general-x4v3',
    scale:4,
    timeMs:Date.now()-started,
    width:target.width,
    height:target.height
  };
}

export async function shaynSuperResolutionCapabilities(){
  try{
    const ort=await getRuntime();
    return {available:true,model:'Real-ESRGAN-general-x4v3',backend:'wasm',providers:['wasm'],runtime:ort.version||'1.20.1'};
  }catch(error){
    return {available:false,model:'Real-ESRGAN-general-x4v3',backend:null,error:error?.message||String(error)};
  }
}
