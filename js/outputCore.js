/* Shayn Media Output Gateway v2
 * Single gateway for image/audio/video/file outputs.
 */
(()=> {
  const IMAGE_EXT=/\.(png|jpe?g|webp|gif|avif|bmp|svg)(?:$|[?#])/i;
  const AUDIO_EXT=/\.(mp3|wav|ogg|oga|m4a|aac|flac|opus)(?:$|[?#])/i;
  const VIDEO_EXT=/\.(mp4|webm|mov|m4v|ogv|avi|mkv)(?:$|[?#])/i;
  const FILE_EXT=/\.(pdf|docx?|xlsx?|pptx?|csv|txt|rtf|zip|json)(?:$|[?#])/i;

  function parse(v) {
    if (typeof v !== 'string') return v;
    const s=v.trim();
    if (!s) return '';
    try { return JSON.parse(s); } catch (_) { return s; }
  }

  function collect(v, out=[], seen=new Set(), depth=0) {
    if (v==null || depth>8) return out;
    if (typeof v==='string') {
      const p=parse(v);
      if (p!==v) return collect(p,out,seen,depth+1);
      const s=v.trim();
      if (s) out.push(s);
      return out;
    }
    if (v instanceof Blob || v instanceof URL) { out.push(v); return out; }
    if (typeof v!=='object' || seen.has(v)) return out;
    seen.add(v);
    if (Array.isArray(v)) { v.forEach(x=>collect(x,out,seen,depth+1)); return out; }
    const priority=['output','url','mediaUrl','image_url','audio_url','video_url','file_url','download_url','content','result','data'];
    for (const k of priority) if (v[k]!=null) collect(v[k],out,seen,depth+1);
    return out;
  }

  function dataMime(s,hint='') {
    const m=String(s).match(/^data:([^;,]+)/i);
    if (m) return m[1].toLowerCase();
    const clean=String(s).replace(/^data:[^,]+,/,'').replace(/\s/g,'');
    if (!/^[A-Za-z0-9+/=_-]{80,}$/.test(clean)) return '';
    try {
      const b=atob(clean.replace(/-/g,'+').replace(/_/g,'/'));
      if (b.startsWith('\x89PNG')) return 'image/png';
      if (b.startsWith('\xFF\xD8\xFF')) return 'image/jpeg';
      if (b.startsWith('GIF8')) return 'image/gif';
      if (b.startsWith('RIFF') && b.slice(8,12)==='WEBP') return 'image/webp';
      if (b.startsWith('ID3') || (b.charCodeAt(0)===255 && (b.charCodeAt(1)&224)===224)) return 'audio/mpeg';
      if (b.startsWith('OggS')) return 'audio/ogg';
      if (b.startsWith('RIFF') && b.slice(8,12)==='WAVE') return 'audio/wav';
      if (b.slice(4,8)==='ftyp') return 'video/mp4';
      if (b.startsWith('%PDF')) return 'application/pdf';
      if (b.startsWith('PK')) return 'application/zip';
    } catch (_) {}
    return hint==='image'?'image/png':hint==='audio'?'audio/mpeg':hint==='video'?'video/mp4':'';
  }

  function base64Blob(s,mime) {
    const clean=String(s).replace(/^data:[^,]+,/,'').replace(/\s/g,'').replace(/-/g,'+').replace(/_/g,'/');
    const padded=clean+'='.repeat((4-clean.length%4)%4);
    const raw=atob(padded), bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
    return new Blob([bytes],{type:mime||'application/octet-stream'});
  }

  function typeFor(s,hint='') {
    if (hint && hint!=='auto') return hint;
    if (typeof s!=='string') return '';
    const x=s.split('?')[0].split('#')[0].toLowerCase();
    if (IMAGE_EXT.test(x)) return 'image';
    if (AUDIO_EXT.test(x)) return 'audio';
    if (VIDEO_EXT.test(x)) return 'video';
    if (FILE_EXT.test(x)) return 'file';
    return '';
  }

  function addNode(container,node) {
    const row=document.createElement('div');
    row.className='msg msg--agent';
    const bubble=document.createElement('div');
    bubble.className='msg__bubble';
    bubble.appendChild(node);
    row.appendChild(bubble);
    container.appendChild(row);
  }

  function addFile(container,url) {
    const a=document.createElement('a');
    a.className='shayn-output-file';
    a.href=url;
    a.target='_blank';
    a.rel='noopener';
    a.textContent='📎 فایل خروجی شاین — باز کردن / دانلود';
    addNode(container,a);
  }

  function renderOne(value,hint,container) {
    if (value instanceof Blob) {
      const mime=(value.type||'').toLowerCase();
      const url=URL.createObjectURL(value);
      return renderOne(url,mime.startsWith('image/')?'image':mime.startsWith('audio/')?'audio':mime.startsWith('video/')?'video':mime.startsWith('application/')?'file':hint,container);
    }
    const s=String(value??'').trim();
    if(!s) return false;
    const data=dataMime(s,hint);
    if(data && !/^https?:\/\//i.test(s)) {
      const url=s.startsWith('data:')?s:URL.createObjectURL(base64Blob(s,data));
      return renderOne(url,data.startsWith('image/')?'image':data.startsWith('audio/')?'audio':data.startsWith('video/')?'video':'file',container);
    }
    if(!/^(?:https?:\/\/|blob:|data:)/i.test(s)) return false;
    const kind=typeFor(s,hint);
    // When the URL has no media extension (common with CDN/API signed URLs),
    // Core 5's media type is authoritative.
    if (!kind && hint && hint !== 'auto') {
      if (hint === 'image') {
        const img=document.createElement('img'); img.className='msg__image'; img.src=s; img.alt='تصویر خروجی شاین'; img.loading='lazy';
        if(typeof window.openImageViewer==='function') img.addEventListener('click',()=>window.openImageViewer(s,'shayn-output-image'));
        addNode(container,img); return true;
      }
      if (hint === 'audio') {
        const audio=document.createElement('audio'); audio.className='msg__audio'; audio.controls=true; audio.preload='metadata'; audio.src=s;
        addNode(container,audio); return true;
      }
      if (hint === 'video') {
        const video=document.createElement('video'); video.className='msg__video'; video.controls=true; video.playsInline=true; video.preload='metadata'; video.src=s;
        addNode(container,video); return true;
      }
      if (hint === 'file') { addFile(container,s); return true; }
    }
    if(kind==='image'){
      const img=document.createElement('img'); img.className='msg__image'; img.src=s; img.alt='تصویر خروجی شاین'; img.loading='lazy';
      if(typeof window.openImageViewer==='function') img.addEventListener('click',()=>window.openImageViewer(s,'shayn-output-image'));
      addNode(container,img); return true;
    }
    if(kind==='audio'){
      const audio=document.createElement('audio'); audio.className='msg__audio'; audio.controls=true; audio.preload='metadata'; audio.src=s;
      addNode(container,audio); return true;
    }
    if(kind==='video'){
      const video=document.createElement('video'); video.className='msg__video'; video.controls=true; video.playsInline=true; video.preload='metadata'; video.src=s;
      addNode(container,video); return true;
    }
    if(kind==='file'){ addFile(container,s); return true; }
    return false;
  }

  function render(value,mediaType='auto',container=document.getElementById('messages')){
    if(!container) return false;
    const parsed=parse(value);
    const candidates=collect(parsed);
    let ok=false;
    for(const candidate of candidates) if(renderOne(candidate,mediaType,container)) ok=true;
    if(ok) {
      document.getElementById('welcome')?.remove();
      container.scrollTop=container.scrollHeight;
    }
    return ok;
  }
  window.ShaynOutputCore={version:'2.0.0',render};
})();