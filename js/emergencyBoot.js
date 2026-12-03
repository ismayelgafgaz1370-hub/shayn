// Shayn emergency boot: only activates if the main app failed before installing its power handler.
(() => {
  'use strict';
  window.setTimeout(() => {
    if (window.__shaynAppReady || typeof window.__shaynTogglePower === 'function') return;
    const $ = id => document.getElementById(id);
    const input = $('input');
    const send = $('sendBtn');
    if (!input || !send) return;
    let powered = localStorage.getItem('shayn.power') !== '0';
    let busy = false;
    const sync = () => {
      input.disabled = !powered;
      send.disabled = false;
      send.classList.toggle('is-ready', !!input.value.trim());
      send.setAttribute('aria-disabled', String(!input.value.trim() || busy || !powered));
      $('powerToggle')?.classList.toggle('is-on', powered);
      $('powerToggle')?.setAttribute('aria-pressed', String(powered));
    };
    window.__shaynTogglePower = () => {
      powered = !powered;
      localStorage.setItem('shayn.power', powered ? '1' : '0');
      if (!powered) {
        input.value = '';
        document.querySelectorAll('#messages .msg').forEach(el => el.remove());
        $('welcome')?.removeAttribute('hidden');
      }
      sync();
    };
    send.addEventListener('click', async () => {
      const text = input.value.trim();
      if (!text || busy || !powered) return;
      const key = (localStorage.getItem('shayn.api.groq') || localStorage.getItem('shayn.groq_api_key') || '').trim();
      if (!key) { alert('ابتدا کلید Groq را از تنظیمات وارد و ذخیره کنید.'); return; }
      const messages = $('messages');
      $('welcome')?.setAttribute('hidden', '');
      const add = (role, value) => {
        const row=document.createElement('div');
        row.className='msg msg--'+role;
        const b=document.createElement('div');
        b.className='msg__bubble';
        b.textContent=value;
        row.appendChild(b);
        messages?.appendChild(row);
        return row;
      };
      add('user', text);
      input.value='';
      busy=true;
      sync();
      try {
        const response=await fetch('https://api.groq.com/openai/v1/chat/completions',{
          method:'POST',
          headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},
          body:JSON.stringify({
            model:'openai/gpt-oss-120b',
            messages:[{role:'system',content:'تو شاین هستی. پاسخ را به فارسی ساده و طبیعی بده.'},{role:'user',content:text}],
            temperature:.7,
            max_completion_tokens:1200
          })
        });
        const data=await response.json().catch(()=>({}));
        if(!response.ok) throw new Error(data.error?.message||('HTTP '+response.status));
        add('assistant',String(data.choices?.[0]?.message?.content||'پاسخی دریافت نشد.'));
        messages.scrollTop=messages.scrollHeight;
      } catch(error) {
        add('assistant','خطا در دریافت پاسخ: '+(error.message||'خطای نامشخص'));
      } finally {
        busy=false;
        sync();
        input.focus();
      }
    });
    $('composerPlus')?.addEventListener('click',()=>{
      const tools=$('composerTools');
      if(tools) tools.toggleAttribute('hidden');
    });
    input.addEventListener('input',sync);
    input.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send.click();}
    });
    sync();
  },800);
})();