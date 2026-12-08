// Dependency-free chart renderer for Chart Core. Uses SVG only.
function esc(v){return String(v??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));}
export function renderChart(el,spec){
  if(!el||!spec) return;
  const data=Array.isArray(spec.data)?spec.data:[], series=Array.isArray(spec.series)?spec.series:[];
  if(!data.length){el.textContent='داده‌ای برای نمودار وجود ندارد.';return;}
  const w=700,h=360,p=42,innerW=w-2*p,innerH=h-2*p;
  const vals=series.flatMap(s=>data.map(d=>Number(d?.[s.dataKey])).filter(Number.isFinite));
  const max=Math.max(1,...vals), min=Math.min(0,...vals);
  const sx=i=>p+(data.length===1?innerW/2:(i/(data.length-1))*innerW);
  const sy=v=>p+innerH-((v-min)/(max-min||1))*innerH;
  let body='<rect x="0" y="0" width="'+w+'" height="'+h+'" fill="transparent"/>';
  body+='<line x1="'+p+'" y1="'+p+'" x2="'+p+'" y2="'+(p+innerH)+'" stroke="currentColor"/><line x1="'+p+'" y1="'+(p+innerH)+'" x2="'+(p+innerW)+'" y2="'+(p+innerH)+'" stroke="currentColor"/>';
  if(spec.chartType==='pie'){
    const key=spec.valueKey||series[0]?.dataKey, total=data.reduce((a,d)=>a+(Number(d?.[key])||0),0)||1, cx=w/2,cy=h/2,r=110; let angle=-Math.PI/2;
    data.forEach((d,i)=>{const val=Math.max(0,Number(d?.[key])||0), da=val/total*Math.PI*2, x1=cx+r*Math.cos(angle),y1=cy+r*Math.sin(angle),x2=cx+r*Math.cos(angle+da),y2=cy+r*Math.sin(angle+da),large=da>Math.PI?1:0;body+='<path d="M '+cx+' '+cy+' L '+x1+' '+y1+' A '+r+' '+r+' 0 '+large+' 1 '+x2+' '+y2+' Z" fill="hsl('+((i*67)%360)+' 65% 58%)" stroke="currentColor" stroke-width="1"/>';angle+=da;});
  } else if(spec.chartType==='bar'){
    const n=data.length, bw=Math.max(8,innerW/n/Math.max(1,series.length)-8);
    data.forEach((d,i)=>series.forEach((s,j)=>{const v=Number(d?.[s.dataKey]);if(!Number.isFinite(v))return;const x=p+i*innerW/n+j*(bw+4)+4,y=sy(Math.max(v,0)), hh=Math.abs(sy(v)-sy(0));body+='<rect x="'+x+'" y="'+y+'" width="'+bw+'" height="'+hh+'" fill="hsl('+((j*67)%360)+' 65% 58%)"><title>'+esc(s.label||s.dataKey)+': '+v+'</title></rect>';}));
  } else if(spec.chartType==='scatter'){
    data.forEach((d,i)=>series.forEach((s,j)=>{const xVal=Number(d?.[spec.xKey]),yVal=Number(d?.[s.dataKey]);if(!Number.isFinite(xVal)||!Number.isFinite(yVal))return;const x=p+(i/Math.max(1,data.length-1))*innerW;body+='<circle cx="'+x+'" cy="'+sy(yVal)+'" r="5" fill="hsl('+((j*67)%360)+' 65% 58%)"><title>'+esc(s.label||s.dataKey)+': '+yVal+'</title></circle>';}));
  } else {
    series.forEach((s,j)=>{let path='';data.forEach((d,i)=>{const v=Number(d?.[s.dataKey]);if(!Number.isFinite(v))return;path+=(path?' L ':'M ')+sx(i)+' '+sy(v);});body+='<path d="'+path+'" fill="none" stroke="hsl('+((j*67)%360)+' 65% 58%)" stroke-width="3"/>';});
  }
  el.innerHTML='<div><strong>'+esc(spec.meta?.title||'نمودار شاین')+'</strong></div><svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(spec.meta?.description||'نمودار')+'">'+body+'</svg>';
}
if(typeof window!=='undefined') window.ShaynChartRenderer={render:renderChart};
