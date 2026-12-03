// Shayn emergency boot: keeps core controls usable if an optional runtime throws.
// It only activates when app.js did not finish booting.
(() => {
  'use strict';
  window.setTimeout(() => {
    if (window.__shaynAppReady) return;
    const $ = id => document.getElementById(id);
    const input = $('input');
    const send = $('sendBtn');
    if (!input || !send) return;

    console.warn('[Shayn] app.js did not finish booting; emergency controls enabled.');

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

    window.__shaynTogglePower = window.__shaynTogglePower || (() => {
      powered = !powered;
      localStorage.setItem('shayn.power', powered ? '1' : '0');
      if (!powered) {
        input.value = '';
        document.querySelectorAll('#messages .msg').forEach(el => el.remove());
        $('welcome')?.removeAttribute('hidden');
      }
      sync();
    });

    if (!send.dataset.emergencyBound) {
      send.dataset.emergencyBound = '1';
      send.addEventListener('click', async () => {
        const text = input.value.trim();
        if (!text || busy || !powered) return;
        const key = (localStorage.getItem('shayn.api.groq') || localStorage.getItem('shayn.groq_api_key') || '').trim();
        if (!key) {
          alert('ابتدا کلید Groq را از تنظیمات وارد و ذخیره کنید.');
          return;
        }
        const messages = $('messages');
        const welcome = $('welcome');
        welcome?.setAttribute('hidden', '');
        const user = document.createElement('div');
        user.className = 'msg msg--user';
        user.innerHTML = '<div class="msg__bubble"></div>';
        user.querySelector('.msg__bubble').textContent = text;
        messages?.appendChild(user);
        input.value = '';
        busy = true;
        sync();
        try {
          const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method:'POST',
            headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},
            body:JSON.stringify({
              model:'openai/gpt-oss-120b',
              messages:[
                {role:'system',content:'تو شاین هستی. پاسخ را به فارسی ساده و طبیعی بده.'},
                {role:'user',content:text}
              ],
              temperature:0.7,
              max_completion_tokens:1200
            })
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.error?.message || ('HTTP '+response.status));
          const answer = String(data.choices?.[0]?.message?.content || '').trim() || 'پاسخی دریافت نشد.';
          const row = document.createElement('div');
          row.className = 'msg msg--assistant';
          row.innerHTML = '<div class="msg__bubble"></div>';
          row.querySelector('.msg__bubble').textContent = answer;
          messages?.appendChild(row);
          messages.scrollTop = messages.scrollHeight;
        } catch (error) {
          const row = document.createElement('div');
          row.className = 'msg msg--assistant';
          row.innerHTML = '<div class="msg__bubble"></div>';
          row.querySelector('.msg__bubble').textContent = 'خطا در دریافت پاسخ: ' + (error.message || 'خطای نامشخص');
          messages?.appendChild(row);
        } finally {
          busy = false;
          sync();
          input.focus();
        }
      });
    }

    $('composerPlus')?.addEventListener('click', () => {
      const tools = $('composerTools');
      if (!tools) return;
      if (tools.hasAttribute('hidden')) tools.removeAttribute('hidden');
      else tools.setAttribute('hidden','');
    });

    input.addEventListener('input', sync);
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send.click();
      }
    });

    sync();
  }, 800);
})();