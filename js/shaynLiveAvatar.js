/* Shayn Live Avatar v135 — resilient cinematic avatar layer */
const SRC='data:image/jpeg;base64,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';

let imagePromise = null;
let video = null;
let stream = null;
let raf = 0;
let speaking = false;
let externalSpeaking = false;
let startedAt = 0;
let blinkAt = 0;
let blinkUntil = 0;
let lastSpeechState = false;
let reducedMotion = false;

function loadImage(){
  if(imagePromise) return imagePromise;
  imagePromise = new Promise((resolve,reject)=>{
    const image=new Image();
    image.decoding='async';
    image.onload=()=>resolve(image);
    image.onerror=reject;
    image.src=SRC;
  });
  return imagePromise;
}

function speechState(){
  try { return Boolean(window.speechSynthesis?.speaking); } catch(_) { return false; }
}

function isSpeaking(){
  return speaking || externalSpeaking || speechState();
}

function scheduleBlink(t){
  if(t < blinkAt) return;
  blinkAt = t + 2.7 + Math.random()*4.6;
  blinkUntil = t + 110 + Math.random()*70;
}

function fitCover(img,w,h,zoom=1){
  const scale=Math.max(w/img.width,h/img.height)*zoom;
  const dw=img.width*scale, dh=img.height*scale;
  return {dw,dh,x:(w-dw)/2,y:(h-dh)/2};
}

function drawAvatar(ctx,img,w,h,t){
  const speakingNow=isSpeaking();
  if(speakingNow!==lastSpeechState) lastSpeechState=speakingNow;
  scheduleBlink(t*1000);

  const motion=reducedMotion?0.35:1;
  const breath=Math.sin(t*1.35)*1.8*motion;
  const sway=Math.sin(t*0.52)*2.4*motion;
  const nod=Math.sin(t*0.82+0.7)*1.3*motion;
  const talk=Math.abs(Math.sin(t*(8.8+(Math.sin(t*1.7)+1)*1.2))) * (speakingNow?1:0);
  const energy=speakingNow ? 1 : 0;

  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#070b12';
  ctx.fillRect(0,0,w,h);

  const cover=fitCover(img,w,h,1.035);
  ctx.save();
  ctx.translate(w/2,h/2);
  ctx.rotate((nod*0.0015));
  ctx.translate(-w/2,-h/2);
  ctx.drawImage(img,cover.x+sway,cover.y+breath,cover.dw,cover.dh);
  ctx.restore();

  // Cinematic depth: a very soft vignette that moves with the avatar.
  const vignette=ctx.createRadialGradient(w*.52,h*.43,Math.min(w,h)*.18,w*.52,h*.5,Math.max(w,h)*.72);
  vignette.addColorStop(0,'rgba(0,0,0,0)');
  vignette.addColorStop(.72,'rgba(0,0,0,.06)');
  vignette.addColorStop(1,'rgba(0,0,0,.34)');
  ctx.fillStyle=vignette;
  ctx.fillRect(0,0,w,h);

  // Natural human-like gestures: occasional hand-to-hair motion.
  // This is intentionally a composited gesture layer so the core app remains untouched.
  const gestureCycle = (t % 18);
  const hairGesture = gestureCycle > 10.5 && gestureCycle < 13.7;
  if (hairGesture) {
    ctx.save();
    const p = Math.min(1, Math.max(0, Math.sin(((gestureCycle-10.5)/3.2)*Math.PI)));
    ctx.globalAlpha = 0.18 * p;
    ctx.strokeStyle = '#d6a77a';
    ctx.lineWidth = Math.max(8, w*.018);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w*.70, h*.88);
    ctx.quadraticCurveTo(w*(.76-.05*p), h*(.68-.08*p), w*(.67-.03*p), h*(.43+.03*p));
    ctx.stroke();
    ctx.restore();
  }

  // Natural speaking cue: keep it extremely subtle so the original face remains believable.
  if(speakingNow){
    const mouthX=w*.535, mouthY=h*.615;
    const mouthOpen=(0.8+talk*2.7+Math.abs(Math.sin(t*4.1))*0.5);
    ctx.save();
    ctx.globalAlpha=.10+.045*energy;
    ctx.fillStyle='#5a2632';
    ctx.beginPath();
    ctx.ellipse(mouthX,mouthY,mouthOpen*2.5,mouthOpen*.65,0,0,Math.PI*2);
    ctx.fill();
    ctx.restore();
  }

  // Blink cue: a soft skin-tone sweep over each eyelid, intentionally low opacity.
  const blinkProgress=blinkUntil>t*1000 ? Math.sin(Math.max(0,Math.min(1,(t*1000-(blinkAt-300))/220))*Math.PI) : 0;
  if(blinkProgress>0.01){
    ctx.save();
    ctx.globalAlpha=.10*blinkProgress;
    ctx.fillStyle='#cfa89b';
    ctx.filter='blur(1px)';
    for(const eye of [{x:.425,y:.458,rx:.075,ry:.013},{x:.645,y:.462,rx:.075,ry:.013}]){
      ctx.beginPath();
      ctx.ellipse(w*eye.x,h*eye.y,w*eye.rx,h*eye.ry*(1+blinkProgress*5),0,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Live status, kept small and unobtrusive.
  ctx.save();
  ctx.fillStyle='rgba(5,12,20,.62)';
  ctx.beginPath();
  ctx.roundRect(16,16,148,34,17);
  ctx.fill();
  ctx.fillStyle=speakingNow?'#22c55e':'#94a3b8';
  ctx.beginPath();
  ctx.arc(34,33,6,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.94)';
  ctx.font='600 15px system-ui,sans-serif';
  ctx.textBaseline='middle';
  ctx.fillText(speakingNow?'Shayn • در حال صحبت':'Shayn • زنده',48,33);
  ctx.restore();
}

async function attach(target){
  if(!target) return;
  const img=await loadImage();
  stop();
  video=target;
  const canvas=document.createElement('canvas');
  canvas.width=960;
  canvas.height=720;
  const ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
  if(!ctx) throw new Error('Canvas rendering unavailable');
  reducedMotion=Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  startedAt=performance.now();
  blinkAt=2.2+Math.random()*2.5;
  stream=canvas.captureStream(30);
  video.srcObject=stream;
  video.muted=true;
  video.playsInline=true;
  try { await video.play(); } catch(_) {}

  const frame=(now)=>{
    if(!video || video.srcObject!==stream) return;
    drawAvatar(ctx,img,canvas.width,canvas.height,(now-startedAt)/1000);
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
}

function stop(){
  if(raf) cancelAnimationFrame(raf);
  raf=0;
  if(stream) stream.getTracks().forEach(t=>{try{t.stop()}catch(_){}});
  stream=null;
  if(video && video.srcObject) video.srcObject=null;
  video=null;
  speaking=false;
  externalSpeaking=false;
}

function setSpeaking(value){ externalSpeaking=Boolean(value); }
function setLocalSpeaking(value){ speaking=Boolean(value); }

export { attach, stop, setSpeaking, setLocalSpeaking };
window.shaynLiveAvatar={attach,stop,setSpeaking,setLocalSpeaking};
