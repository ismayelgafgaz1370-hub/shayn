// Shayn chat runtime — lightweight, dependency-free browser module.
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

// Shayn owner role: this device is the administrator/owner and logout must not downgrade it.
try {
  localStorage.setItem('shayn.user.role', 'admin');
  localStorage.setItem('shayn.user.label', 'مدیر');
} catch {}
window.SHAYN_USER_ROLE = 'admin';
window.SHAYN_USER_LABEL = 'مدیر';

  const input = $('input');
  const sendBtn = $('sendBtn');
  const messagesEl = $('messages');
  const welcome = $('welcome');
  const composerNote = null;
  const apiKeyInput = $('groqApiKey');
  const HISTORY_KEY = 'shayn.chat_history';
  const API_KEY = 'shayn.groq_api_key';
  let history = [];
  let sending = false;
  let activeRequestController = null;
  let powerEpoch = 0;
  let pendingImage = null;

  // Always keep the conversation pinned to the newest visible message.\n  function autoScrollChatToLatest() {\n    if (!messagesEl) return;\n    const scroll = () => {\n      const lastMessage = messagesEl.querySelector('.msg:last-of-type');\n      if (lastMessage) {\n        lastMessage.scrollIntoView({ block: 'end', inline: 'nearest', behavior: 'auto' });\n      }\n      messagesEl.scrollTop = messagesEl.scrollHeight;\n    };\n    scroll();\n    requestAnimationFrame(scroll);\n    requestAnimationFrame(() => setTimeout(scroll, 50));\n  }\n\n  const chatAutoScrollObserver = messagesEl ? new MutationObserver(() => autoScrollChatToLatest()) : null;\n  if (chatAutoScrollObserver && messagesEl) {\n    chatAutoScrollObserver.observe(messagesEl, { childList: true, subtree: true, characterData: true });\n    messagesEl.addEventListener('load', autoScrollChatToLatest, true);\n  }\n\n  // MOBILE KEYBOARD LOCK: while the Android keyboard is open, Shayn must not
  // move focus to app controls or programmatically dismiss/reopen the keyboard.
  // The keyboard can still be dismissed by the phone's native keyboard/back control.
  (() => {
    const root = document.documentElement;
    let keyboardWasOpen = false;
    let lockedInput = null;
    const rememberKeyboardState = () => {
      const open = root.classList.contains('keyboard-open');
      if (open && !keyboardWasOpen) {
        lockedInput = document.activeElement === input ? input : (input?.matches(':focus') ? input : null);
      }
      if (!open) lockedInput = null;
      keyboardWasOpen = open;
    };
    document.addEventListener('focusin', event => {
      if (!root.classList.contains('keyboard-open') || !input) return;
      if (event.target === input) return;
      // Do not steal focus back synchronously; that can make Android hide/reopen
      // the IME. The important rule is that Shayn itself never blurs the input.
      if (lockedInput === input) {
        try { input.setAttribute('data-keyboard-lock', '1'); } catch {}
      }
    }, true);
    document.addEventListener('pointerdown', event => {
      if (!root.classList.contains('keyboard-open') || !input) return;
      const target = event.target instanceof Element ? event.target : null;
      if (!target || target === input || target.closest('input, textarea, [contenteditable="true"]')) return;
      // Keep the text field focused so app controls cannot cause a keyboard
      // dismissal/reopen cycle. Do not call focus() here; the current focus is
      // intentionally left untouched to avoid another IME animation.
      if (document.activeElement === input) {
        lockedInput = input;
        event.preventDefault();
      }
    }, true);
    const observer = new MutationObserver(rememberKeyboardState);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    rememberKeyboardState();
  })();

  // Mobile keyboard layout is handled natively by the viewport meta's
  // interactive-widget=resizes-content behavior. Do not resize/fix the app
  // from visualViewport events; Android can otherwise animate the whole page.


  function setNote(message, isError = false) {
    if (composerNote) {
      composerNote.textContent = message;
      composerNote.style.color = isError ? '#ef4444' : '';
    }
    if (message && (String(message).startsWith('LIVE-DIAG') || String(message).includes('گفتگوی زنده') || isError)) {
      const btn = document.getElementById('composerVoiceBtn');
      if (btn) {
        const label = btn.querySelector('span');
        if (label) label.textContent = message;
        btn.setAttribute('title', message);
        btn.setAttribute('aria-label', message);
      }
    }
  }

  function getApiKey() {
    return (
      window.GROQ_API_KEY ||
      localStorage.getItem('shayn.api.groq') ||
      localStorage.getItem(API_KEY) ||
      window.SHAYN_GROQ_API_KEY ||
      ''
    ).trim();
  }

  function getOpenAIKey() {
    return (
      localStorage.getItem('shayn.api.openai') ||
      window.SHAYN_OPENAI_API_KEY ||
      ''
    ).trim();
  }

  function getRealtimeKey() {
    const clean = (value) => String(value || '')
      .trim()
      .replace(/^Bearer\\s+/i, '')
      .replace(/^['"`]|['"`]$/g, '')
      .trim();
    const realtime = clean(localStorage.getItem('shayn.api.realtime') || window.SHAYN_REALTIME_API_KEY);
    const openai = clean(localStorage.getItem('shayn.api.openai') || window.OPENAI_API_KEY || window.SHAYN_OPENAI_API_KEY);
    return realtime || openai || '';
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('خواندن تصویر انجام نشد.'));
      reader.readAsDataURL(file);
    });
  }

  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-100))); }
    catch (error) { console.warn('Could not save chat history:', error); }
  }

  function renderImageMessage(file, role = 'user') {
    if (welcome) welcome.hidden = true;
    const row = document.createElement('div');
    row.className = 'msg ' + (role === 'user' ? 'msg--user' : 'msg--assistant');
    const bubble = document.createElement('div');
    bubble.className = 'msg__bubble msg__image-bubble';
    const img = document.createElement('img');
    img.className = 'msg__image';
    img.alt = file.name || 'تصویر ارسال‌شده';
    img.src = URL.createObjectURL(file);
    bubble.appendChild(img);
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    autoScrollChatToLatest();
    return row;
  }

  function renderAssistantImage(dataUrl, alt = 'تصویر ساخته‌شده توسط شاین') {
    if (!dataUrl) return null;
    if (welcome) welcome.hidden = true;
    const row = document.createElement('div');
    row.className = 'msg msg--assistant';
    const bubble = document.createElement('div');
    bubble.className = 'msg__bubble msg__image-bubble';
    const img = document.createElement('img');
    img.className = 'msg__image';
    img.alt = alt;
    img.src = dataUrl;
    img.loading = 'lazy';
    bubble.appendChild(img);
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    autoScrollChatToLatest();
    return row;
  }


  function extractImageUrls(text) {
    const source = String(text || '');
    const urls = [];
    const pattern = /https?:\/\/[^\s<>"'`]+/gi;
    for (const match of source.matchAll(pattern)) {
      let url = match[0].replace(/[),.;!?]+$/g, '');
      try {
        const parsed = new URL(url);
        const path = parsed.pathname.toLowerCase();
        const isImage = /\.(?:png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(path)
          || /(?:images?\.|img\.|photo\.|cdn\.|unsplash\.com$)/i.test(parsed.hostname)
          || /(?:format|fm)=(?:jpg|jpeg|png|webp|gif|avif)/i.test(parsed.search);
        if (isImage && !urls.includes(url)) urls.push(url);
      } catch {}
    }
    return urls;
  }

  function renderAssistantResponse(targetRow, text) {
    const answer = cleanAssistantText(text);
    const imageUrls = extractImageUrls(answer);
    const bubble = targetRow && targetRow.querySelector('.msg__bubble');
    if (!bubble || !imageUrls.length) {
      if (bubble) bubble.textContent = answer;
      return answer;
    }
    const withoutUrls = answer
      .replace(/https?:\/\/[^\s<>"'`]+/gi, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    bubble.textContent = withoutUrls;
    imageUrls.forEach((url, index) => {
      const img = document.createElement('img');
      img.className = 'msg__image msg__inline-image';
      img.alt = 'تصویر ارسال‌شده توسط شاین';
      img.src = url;
      img.loading = index === 0 ? 'eager' : 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => img.remove());
      bubble.appendChild(img);
    });
    return withoutUrls;
  }

  function cleanAssistantText(text) {
    return String(text || '')
      .replace(/\r/g, '')
      .replace(/^\s{0,3}#{1,6}\s*/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '')
      .replace(/^\s*[•◦▪▫■□]\s+/gm, '')
      .replace(/^\s*\d+[.)]\s+/gm, '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/__(.*?)__/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1')
      .replace(/_([^_\n]+)_/g, '$1')
      .replace(/~~(.*?)~~/g, '$1')
      .replace(/^\s*>\s?/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  function renderMessage(text, role, persist = true) {
    if (welcome) welcome.hidden = true;
    const row = document.createElement('div');
    row.className = 'msg ' + (role === 'user' ? 'msg--user' : 'msg--assistant');
    const bubble = document.createElement('div');
    bubble.className = 'msg__bubble';
    bubble.textContent = text;
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    autoScrollChatToLatest();
    if (persist) {
      history.push({ role, content: text });
      saveHistory();
    }
    return row;
  }

  function restoreHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
      if (Array.isArray(saved)) history = saved.filter(x =>
        x && (x.role === 'user' || x.role === 'assistant') && typeof x.content === 'string'
      ).slice(-100);
    } catch { history = []; }
    if (history.length) {
      if (welcome) welcome.hidden = true;
      history.forEach(item => renderMessage(item.content, item.role, false));
    }
  }

  function hardStopShayn() {
    powerEpoch += 1;
    sending = false;
    if (activeRequestController) { activeRequestController.abort(); activeRequestController = null; }
    // Stopping Shayn must stop active work, but must NOT delete the user's chat history.
    // The conversation is restored when Shayn is opened again.
    saveHistory();
    pendingImage = null;
    if (typeof stopLiveVoice === 'function') stopLiveVoice();
    if (input) { input.value = ''; input.style.height = ''; }
    if (messagesEl) {
      messagesEl.querySelectorAll('.msg').forEach(el => el.remove());
      if (welcome) { welcome.hidden = false; messagesEl.appendChild(welcome); }
    }
    updateSendButton();
    setNote('شاین خاموش است؛ عملیات فعال متوقف شد. گفتگوها حفظ شدند.');
  }

  function updateSendButton() {
    if (!sendBtn) return;
    // Keep the send button visually active at all times. sendMessage() itself
    // safely ignores empty/sending states, so mobile browsers never get a
    // greyed-out control that appears broken.
    sendBtn.disabled = false;
    sendBtn.setAttribute('aria-disabled', String(sending || (!input.value.trim() && !pendingImage)));
    sendBtn.classList.toggle('is-ready', !!input.value.trim() || !!pendingImage);
  }

  async function sendTavilySearch(query) {
    const cleanQuery = String(query || '').trim().slice(0, 400);
    const rawKey = (localStorage.getItem('shayn.api.tavily') || window.SHAYN_TAVILY_API_KEY || '').trim();
    const key = rawKey.replace(/^['"]|['"]$/g, '').trim();

    const buildText = (data) => {
      const answer = String(data?.answer || '').trim();
      const results = Array.isArray(data?.results) ? data.results : [];
      const sources = results.map((item, index) => {
        const title = String(item?.title || 'منبع ' + (index + 1)).trim();
        const url = String(item?.url || '').trim();
        const content = String(item?.content || '').replace(/\\s+/g, ' ').trim().slice(0, 1100);
        return (index + 1) + '. ' + title + (url ? '\\n' + url : '') + (content ? '\\n' + content : '');
      }).join('\\n\\n');
      return { answer, sources, text: [answer, sources].filter(Boolean).join('\\n\\n') };
    };

    // Primary provider: Tavily. If it is unavailable in the browser, use the
    // public Jina Reader as a browser-safe live-web fallback.
    if (key && /^tvly-/i.test(key)) {
      try {
        const response = await fetch('https://api.tavily.com/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
          body: JSON.stringify({
            query: cleanQuery,
            search_depth: 'basic',
            max_results: 7,
            include_answer: true
          }),
          signal: AbortSignal.timeout(20000)
        });
        const data = await response.json().catch(() => ({}));
        if (response.ok) {
          const parsed = buildText(data);
          if (parsed.text) return await synthesizeLiveSearch(cleanQuery, parsed.text);
        }
      } catch (error) {
        console.warn('Tavily search failed; using live-web fallback:', error);
      }
    }

    // No API key is required for this fallback. Jina fetches a live search
    // result page server-side and returns readable text with source URLs.
    try {
      const searchUrl = 'https://www.google.com/search?hl=fa&num=8&q=' + encodeURIComponent(cleanQuery);
      const response = await fetch('https://r.jina.ai/' + searchUrl, {
        method: 'GET',
        headers: { 'Accept': 'text/plain' },
        signal: AbortSignal.timeout(25000)
      });
      const text = await response.text();
      if (response.ok && text.trim()) {
        const compact = text
          .replace(/\\r/g, '')
          .replace(/\\n{3,}/g, '\\n\\n')
          .slice(0, 14000);
        return await synthesizeLiveSearch(cleanQuery, compact);
      }
    } catch (error) {
      console.warn('Jina live-web fallback failed:', error);
    }

    throw new Error('سرویس جستجوی زنده در دسترس نیست؛ اتصال اینترنت شاین را بررسی کن.');
  }

  async function synthesizeLiveSearch(query, context) {
    const openaiKey = getOpenAIKey();
    const groqKey = getApiKey();
    const cleanContext = String(context || '').slice(0, 12000);

    if (openaiKey || groqKey) {
      try {
        const useOpenAI = !!openaiKey;
        const response = await fetch(
          useOpenAI ? 'https://api.openai.com/v1/chat/completions' : 'https://api.groq.com/openai/v1/chat/completions',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer ' + (useOpenAI ? openaiKey : groqKey)
            },
            body: JSON.stringify({
              model: useOpenAI ? 'gpt-4.1-mini' : 'openai/gpt-oss-120b',
              temperature: 0.1,
              messages: [
                {
                  role: 'system',
                  content: 'تو شاین هستی. فقط بر اساس داده زنده‌ای که در پیام کاربر آمده پاسخ بده. به فارسی کوتاه و دقیق پاسخ بده. برای قیمت، نرخ، اخبار و موارد زمان‌حساس فقط از همین داده استفاده کن و هرگز نگو اینترنت نداری وقتی داده جستجو وجود دارد. اگر منبع یا لینک وجود دارد حفظش کن.'
                },
                {
                  role: 'user',
                  content: 'درخواست کاربر:\\n' + query + '\\n\\nداده زنده وب:\\n' + cleanContext
                }
              ],
              max_completion_tokens: 900
            })
          }
        );
        const data = await response.json().catch(() => ({}));
        const finalAnswer = String(data?.choices?.[0]?.message?.content || '').trim();
        if (response.ok && finalAnswer) return finalAnswer;
      } catch (error) {
        console.warn('Live-search synthesis failed:', error);
      }
    }

    // Still useful without an AI key: return the live search text itself.
    return cleanContext || 'نتیجه‌ای از جستجوی اینترنتی پیدا نشد.';
  }

  function isWebSearchRequest(text) {
    const value = String(text || '').trim();
    if (!value) return false;
    return /(?:سرچ|جستجو|جست‌وجو|جست.?وجو کن|در اینترنت|توی اینترنت|روی اینترنت|از اینترنت|اینترنتی|در وب|توی وب|روی وب|وب ?سایت|وب‌سایت|خبر|اخبار|آخرین|جدیدترین|به ?روز|آپدیت|قیمت|نرخ|دلار|یورو|طلا|سکه|بورس|ارز|بیت ?کوین|اتریوم|قیمت ?لحظه.?ای|نرخ ?لحظه.?ای|پیدا کن|بررسی کن|اطلاعات پیدا کن|چه خبر|امروز|الان|search|web search|look up|browse|latest|newest|news|price|rate|find online|search online)/i.test(value);
  }

  async function sendMessage() {
    const text = input.value.trim();
    if ((!text && !pendingImage) || sending || !shaynPoweredOn) return;
    const requestEpoch = powerEpoch;
    const imageToSend = pendingImage;
    const looksLikeAction = (v) => /(?:بخر|بخرش|خرید|خریدش|رزرو|رزروش|ثبت کن|انجام بده|انجامش بده|پیدا کن|مقایسه کن|سفارش بده|در بیار|درآر|درآور|جستجو کن|جست‌وجو کن|قیمت|هتل|hotel|اقامتگاه|book|buy|purchase|order|reserve|checkout|search)/i.test(String(v||''));
    const wantsImage = !!text && /(?:عکس|تصویر|پوستر|لوگو|آواتار|image|picture|photo|poster|logo|avatar).*(?:بساز|بسازش|ایجاد کن|تولید کن|درست کن|بده|بفرست|ارسال کن|generate|create|make|draw|give|send)|(?:بساز|تولید کن|ایجاد کن|درست کن|draw|generate|create|make).*(?:عکس|تصویر|image|picture|photo)/i.test(text) && !imageToSend;
    // Explicit live-internet requests bypass the normal agent route so Shayn performs a real web search first.
    if (text && !imageToSend && isWebSearchRequest(text)) {
      if(welcome) welcome.hidden=true;
      renderMessage(text,'user'); input.value=''; pendingImage=null; input.style.height='';
      sending=true; updateSendButton(); setNote('شاین در حال جستجوی زنده اینترنت است…');
      const pendingSearch=renderMessage('در حال جستجوی زنده اینترنت…','assistant',false);
      pendingSearch.classList.add('is-pending');
      try {
        const answer=await sendTavilySearch(text);
        if(requestEpoch!==powerEpoch||!shaynPoweredOn)return;
        const displayedAnswer=renderAssistantResponse(pendingSearch,answer);
        pendingSearch.classList.remove('is-pending');
        history.push({role:'assistant',content:displayedAnswer}); saveHistory();
        if(liveVoice) speakLiveAnswer(displayedAnswer);
      } catch(error) {
        if(requestEpoch!==powerEpoch||!shaynPoweredOn||error?.name==='AbortError')return;
        pendingSearch.remove();
        const message='خطا در جستجوی زنده اینترنت: '+(error?.message||'خطای نامشخص');
        renderMessage(message,'assistant',false); setNote(message,true);
      } finally {
        sending=false; activeRequestController=null; updateSendButton();
      }
      return;
    }
    // All normal text now goes through the central Shayn Brain. Uploaded-image turns keep the existing vision path.
    if (text && !imageToSend && window.shaynAgentBridgeReady) {
      if(welcome) welcome.hidden=true;
      renderMessage(text,'user'); input.value=''; pendingImage=null; input.style.height='';
      sending=true; updateSendButton(); setNote('شاین در حال فهم درخواست و انتخاب بهترین مسیر است…');
      const pendingAction=renderMessage('در حال بررسی درخواست…','assistant',false); pendingAction.classList.add('is-pending');
      try{
        const bridge=await window.shaynAgentBridgeReady;
        if(requestEpoch!==powerEpoch||!shaynPoweredOn)return;
        const result=await bridge.execute({text,history});
        if(requestEpoch!==powerEpoch||!shaynPoweredOn)return;
        const imageData = result?.imageDataUrl || result?.image_url || result?.imageUrl || result?.dataUrl || result?.response?.imageDataUrl || result?.response?.image_url || result?.response?.imageUrl || result?.response?.dataUrl;
        const rawResponse = (typeof result?.response === 'string') ? result.response : (result?.response?.text || result?.response?.message || '');
        const answer=cleanAssistantText(result?.error || rawResponse || (imageData ? 'تصویر آماده شد.' : 'مأموریت اجرا نشد.'));
        if (imageData) renderAssistantImage(imageData);
        const displayedAnswer=renderAssistantResponse(pendingAction,answer); pendingAction.classList.remove('is-pending');
        history.push({role:'assistant',content:displayedAnswer}); saveHistory(); if(liveVoice)speakLiveAnswer(displayedAnswer);
      }catch(error){
        if(requestEpoch!==powerEpoch||!shaynPoweredOn||error?.name==='AbortError')return;
        pendingAction.remove(); const message='خطا در اجرای مأموریت: '+(error?.message||'خطای نامشخص'); renderMessage(message,'assistant',false); setNote(message,true);
      }finally{sending=false;activeRequestController=null;updateSendButton();}
      return;
    }
    // انتقال تصویر به خود صفحه چت باید مستقل از وجود کلید API انجام شود.
    // بنابراین به محض فشردن ارسال، ابتدا تصویر در چت ثبت می‌شود و بعد مسیر پاسخ هوش مصنوعی ادامه پیدا می‌کند.
    if (imageToSend) {
      if (imageToSend.size > 20 * 1024 * 1024) {
        setNote('حجم تصویر باید کمتر از 20 مگابایت باشد.', true);
        return;
      }
      renderImageMessage(imageToSend, 'user');
      document.getElementById('pendingImagePreview')?.remove();
    }
    if (text) renderMessage(text, 'user');

    const groqApiKey = getApiKey();
    const openaiApiKey = getOpenAIKey();
    const wantsOpenAIText = !!openaiApiKey && !imageToSend;
    const apiKey = openaiApiKey || groqApiKey;
    if (!apiKey) {
      setNote('تصویر به چت منتقل شد؛ برای دریافت پاسخ شاین، کلید معتبر OpenAI یا Groq را وارد کنید.', true);
      pendingImage = null;
      input.value = '';
      updateSendButton();
      return;
    }
    input.value = '';
    pendingImage = null;

    // Build a valid Groq message list. Images are sent as base64 data URLs
    // to the vision-capable Qwen model; text-only chat keeps the normal model.
    // During a video call, each spoken turn also includes the current camera frame,
    // so Shayn can see the user while they are speaking instead of only hearing them.
    const captureVideoConversationFrame = () => {
      if (!videoCall || videoCall.hidden || !videoStream || !localVideo || localVideo.readyState < 2 || !localVideo.videoWidth) return null;
      const track = videoStream.getVideoTracks?.()[0];
      if (!track || track.readyState !== 'live' || !track.enabled) return null;
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 960 / localVideo.videoWidth);
      canvas.width = Math.max(1, Math.round(localVideo.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(localVideo.videoHeight * scale));
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return null;
      ctx.save();
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(localVideo, 0, 0, canvas.width, canvas.height);
      ctx.restore();
      return canvas.toDataURL('image/jpeg', 0.72);
    };
    const visualConversationFrame = liveVoice ? captureVideoConversationFrame() : null;
    let currentUserContent = text.trim();
    if (imageToSend) {
      const dataUrl = await fileToDataUrl(imageToSend);
      currentUserContent = [
        { type: 'text', text: text.trim() || 'این تصویر را بررسی کن و توضیح بده.' },
        { type: 'image_url', image_url: { url: dataUrl } }
      ];
    } else if (visualConversationFrame) {
      currentUserContent = [
        { type: 'text', text: text.trim() || 'به تصویر فعلی دوربین نگاه کن و بر اساس آن پاسخ بده.' },
        { type: 'image_url', image_url: { url: visualConversationFrame } }
      ];
    }

    const apiMessages = [
      { role: 'system', content: 'تو شاین هستی؛ یک دستیار شخصی چندزبانه و «عامل انجام‌دهنده کار» هستی، نه فقط یک چت‌بات. از فارسی، انگلیسی، آلمانی، چینی، ژاپنی، فرانسوی، ترکی و عربی پشتیبانی کن. شخصیت انتخاب‌شده شاین: ' + (selectedAvatar === 'female' ? 'خانم' : 'آقا') + '. زبان رابط انتخاب‌شده: ' + SHAYN_LANGS[shaynLanguage].name + '. پاسخ را به زبان انتخاب‌شده بده مگر اینکه کاربر صریحاً زبان دیگری بخواهد. غلط‌های واضح را از روی زمینه اصلاح کن. مهم: وقتی کاربر یک هدف عملی می‌دهد مثل «پیدا کن»، «مقایسه کن»، «بخر»، «بخرش»، «رزرو کن»، «سفارش بده»، «ثبت کن» یا ادامه‌ای مثل «بخرش»، آن را به‌عنوان مأموریت واقعی در نظر بگیر و از مسیر عامل/ابزار مربوط استفاده کن. اول هدف را به مراحل کوچک تبدیل کن، سپس تا جایی که ابزارهای متصل و مجاز اجازه می‌دهند واقعاً اجرا کن؛ فقط در مرحله‌ای که پرداخت، رمز، ورود، تأیید نهایی یا اقدام غیرقابل‌برگشت لازم است از کاربر اجازه/اطلاعات لازم را بخواه. هرگز صرفاً به‌خاطر اینکه خرید یا تراکنش مستقیم هنوز به ابزار متصل نشده، پاسخ کلی «من نمی‌توانم خرید کنم» نده. اگر ابزار لازم در دسترس نیست، دقیقاً بگو کدام مرحله قابل اجراست و همان مرحله را انجام بده یا لینک/اطلاعات لازم برای ادامه را آماده کن؛ هرگز وانمود نکن که خرید انجام شده است. در فرمان‌های کوتاه مثل «بخرش»، از آخرین مورد/هدف مرتبط در تاریخچه گفتگو منظور را پیدا کن. پاسخ‌ها را کاملاً ساده و خوانا بنویس؛ از Markdown، ستاره، هشتگ، بولت، مربع، شماره‌گذاری، جدول، کدبلاک و نشانه‌های تزئینی استفاده نکن. متن معمولی با پاراگراف‌های کوتاه و بدون علامت‌های اضافی بده.' },
      ...history
        .filter(item => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string' && item.content.trim())
        .map(item => ({ role: item.role, content: item.content.trim() })),
      { role: 'user', content: currentUserContent }
    ];

    input.style.height = '';
    sending = true;
    updateSendButton();
    setNote('شاین در حال پاسخ‌گویی است…');
    const pending = renderMessage('در حال دریافت پاسخ…', 'assistant', false);
    pending.classList.add('is-pending');

    try {
      // OpenAI is the primary model for both normal text and visual turns.
      // Uploaded images and live-video frames are sent as image inputs to OpenAI.
      // If OpenAI fails, the existing Groq path remains the fallback.
      const useOpenAI = !!openaiApiKey;
      const endpoint = useOpenAI
        ? 'https://api.openai.com/v1/chat/completions'
        : 'https://api.groq.com/openai/v1/chat/completions';
      const model = useOpenAI
        ? 'gpt-4.1-mini'
        : ((imageToSend || visualConversationFrame) ? 'qwen/qwen3.8-27b' : 'openai/gpt-oss-120b');

      let response = await fetch(endpoint, {
        method: 'POST',
        signal: (activeRequestController = new AbortController()).signal,
        headers: {
          'Authorization': 'Bearer ' + (useOpenAI ? openaiApiKey : groqApiKey),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          messages: apiMessages,
          temperature: 0.7,
          max_completion_tokens: 1200
        })
      });

      // Keep Groq as a complete fallback for text and vision if OpenAI fails.
      if (!response.ok && useOpenAI && groqApiKey) {
        const failedData = await response.json().catch(() => ({}));
        console.warn('[Shayn] OpenAI request failed; falling back to Groq:', failedData?.error?.message || response.status);
        response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          signal: (activeRequestController = new AbortController()).signal,
          headers: {
            'Authorization': 'Bearer ' + groqApiKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: (imageToSend || visualConversationFrame) ? 'qwen/qwen3.8-27b' : 'openai/gpt-oss-120b',
            messages: apiMessages,
            temperature: 0.7,
            max_completion_tokens: 1200
          })
        });
      }

      if (requestEpoch !== powerEpoch || !shaynPoweredOn) return;
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = data.error?.message || ('HTTP ' + response.status);
        throw new Error(detail);
      }
      const answer = cleanAssistantText(data.choices?.[0]?.message?.content?.trim());      if (!answer) throw new Error('پاسخ معتبری از سرویس دریافت نشد.');
      const displayedAnswer = renderAssistantResponse(pending, answer);
      pending.classList.remove('is-pending');
      history.push({ role: 'assistant', content: displayedAnswer });
      saveHistory();
      if (liveVoice) {
        speakLiveAnswer(answer);
      } else {
      }
    } catch (error) {
      if (requestEpoch !== powerEpoch || !shaynPoweredOn || error.name === 'AbortError') return;
      pending.remove();
      const message = 'خطا در دریافت پاسخ: ' + (error.message || 'خطای نامشخص');
      renderMessage(message, 'assistant', false);
      setNote(message, true);
    } finally {
      sending = false;
      activeRequestController = null;
      updateSendButton();
      
    }
  }

  if (sendBtn && input && messagesEl) {
    sendBtn.addEventListener('pointerdown', event => {
      event.preventDefault();
      sendMessage();
    }, { passive: false });
    input.addEventListener('input', () => {
      // Hide the large welcome panel as soon as the user starts writing the first message.
      if (welcome && input.value.trim()) welcome.hidden = true;
      updateSendButton();
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 140) + 'px';
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
      }
    });
  }

  if (apiKeyInput && !apiKeyInput.dataset.shaynPersistentKeyBound) {
    apiKeyInput.dataset.shaynPersistentKeyBound = '1';
    const restoreGroqKey = () => {
      if (apiKeyInput.value.trim()) return;
      const saved = localStorage.getItem('shayn.api.groq') || localStorage.getItem(API_KEY) || '';
      if (saved) apiKeyInput.value = saved;
    };
    restoreGroqKey();
    apiKeyInput.addEventListener('keydown', (event) => {
      if (!apiKeyInput.value || (event.key !== 'Backspace' && event.key !== 'Delete')) return;
      const start = apiKeyInput.selectionStart || 0;
      const end = apiKeyInput.selectionEnd || 0;
      if ((start === 0 && end === apiKeyInput.value.length) ||
          (event.key === 'Backspace' && start === 0 && end === 0 && apiKeyInput.value.length === 1) ||
          (event.key === 'Delete' && start === apiKeyInput.value.length && end === apiKeyInput.value.length && apiKeyInput.value.length === 1)) {
        apiKeyInput.dataset.shaynExplicitlyCleared = '1';
        localStorage.removeItem(API_KEY);
        localStorage.removeItem('shayn.api.groq');
        window.GROQ_API_KEY = '';
      }
    });
    apiKeyInput.addEventListener('input', () => {
      const value = apiKeyInput.value.trim();
      if (value) {
        apiKeyInput.dataset.shaynExplicitlyCleared = '0';
        localStorage.setItem(API_KEY, value);
        localStorage.setItem('shayn.api.groq', value);
        window.GROQ_API_KEY = value;
      } else if (apiKeyInput.dataset.shaynExplicitlyCleared !== '1') {
        restoreGroqKey();
      }
    });
  }

  const saveKeyBtn = $('saveGroqKey');
  if (saveKeyBtn && apiKeyInput) {
    saveKeyBtn.addEventListener('click', () => {
      const key = apiKeyInput.value.trim();
      if (!key) return setNote('کلید API را وارد کنید.', true);
      if (!key.startsWith('gsk_')) return setNote('فرمت کلید Groq معتبر نیست؛ باید با gsk_ شروع شود.', true);
      localStorage.setItem(API_KEY, key);
      localStorage.setItem('shayn.api.groq', key);
      window.GROQ_API_KEY = key;
      setNote('کلید API با موفقیت ذخیره شد و تا حذف دستی با کیبورد باقی می‌ماند.');
    });
  }


  // Shayn multilingual UI: Persian, English, German, French, Chinese, Arabic, Turkish.
  const SHAYN_LANGS = {
    fa: { dir:'rtl', name:'فارسی', title:'شاین', welcome:'سلام، من شاین هستم', sub:'دستور یا سؤال خودت را بنویس تا شروع کنیم.', placeholder:'پیامت را بنویس…', newChat:'＋ گفتگوی جدید', conversations:'گفتگوها', settings:'⚙️ تنظیمات', logout:'خروج', menu:'منو', tools:'ابزارها', send:'ارسال', language:'زبان', languageHint:'زبان رابط و پاسخ‌های شاین', note:'برای استفاده از چت، کلید API Groq را در تنظیمات وارد کنید.',fontSize:'اندازه متن',fontHint:'اندازه پیام‌ها',darkMode:'حالت تاریک',appearance:'ظاهر برنامه',groqKey:'کلید Groq',groqHint:'فقط روی همین دستگاه ذخیره می‌شود.',serviceKeys:'کلیدهای سرویس',serviceKeysHint:'در صورت نیاز بعداً تکمیل می‌شوند.',clearHistory:'پاک کردن تاریخچه گفتگو' },
    en: { dir:'ltr', name:'English', title:'Shayn', welcome:'Hello, I am Shayn', sub:'Write a command or question to get started.', placeholder:'Write your message…', newChat:'＋ New chat', conversations:'Conversations', settings:'⚙️ Settings', logout:'Log out', menu:'Menu', tools:'Tools', send:'Send', language:'Language', languageHint:'Shayn interface and response language', note:'Enter your Groq API key in Settings to use chat.',fontSize:'Text size',fontHint:'Message size',darkMode:'Dark mode',appearance:'Appearance',groqKey:'Groq key',groqHint:'Stored only on this device.',serviceKeys:'Service keys',serviceKeysHint:'Complete later if needed.',clearHistory:'Clear chat history' },
    de: { dir:'ltr', name:'Deutsch', title:'Shayn', welcome:'Hallo, ich bin Shayn', sub:'Schreibe einen Befehl oder eine Frage, um zu beginnen.', placeholder:'Nachricht schreiben…', newChat:'＋ Neuer Chat', conversations:'Unterhaltungen', settings:'⚙️ Einstellungen', logout:'Abmelden', menu:'Menü', tools:'Werkzeuge', send:'Senden', language:'Sprache', languageHint:'Sprache der Oberfläche und Antworten von Shayn', note:'Gib deinen Groq-API-Schlüssel in den Einstellungen ein.',fontSize:'Textgröße',fontHint:'Nachrichtengröße',darkMode:'Dunkelmodus',appearance:'Darstellung',groqKey:'Groq-Schlüssel',groqHint:'Nur auf diesem Gerät gespeichert.',serviceKeys:'Dienstschlüssel',serviceKeysHint:'Bei Bedarf später ergänzen.',clearHistory:'Chatverlauf löschen' },
    fr: { dir:'ltr', name:'Français', title:'Shayn', welcome:'Bonjour, je suis Shayn', sub:'Écrivez une commande ou une question pour commencer.', placeholder:'Écrivez votre message…', newChat:'＋ Nouvelle conversation', conversations:'Conversations', settings:'⚙️ Paramètres', logout:'Se déconnecter', menu:'Menu', tools:'Outils', send:'Envoyer', language:'Langue', languageHint:'Langue de l’interface et des réponses de Shayn', note:'Ajoutez votre clé API Groq dans les paramètres pour utiliser le chat.',fontSize:'Taille du texte',fontHint:'Taille des messages',darkMode:'Mode sombre',appearance:'Apparence',groqKey:'Clé Groq',groqHint:'Stockée uniquement sur cet appareil.',serviceKeys:'Clés de service',serviceKeysHint:'À compléter plus tard si nécessaire.',clearHistory:'Effacer l’historique' },
    zh: { dir:'ltr', name:'中文', title:'Shayn', welcome:'你好，我是 Shayn', sub:'输入命令或问题即可开始。', placeholder:'输入消息…', newChat:'＋ 新对话', conversations:'对话', settings:'⚙️ 设置', logout:'退出', menu:'菜单', tools:'工具', send:'发送', language:'语言', languageHint:'Shayn 界面和回复语言', note:'请在设置中输入 Groq API 密钥以使用聊天。',fontSize:'文字大小',fontHint:'消息大小',darkMode:'深色模式',appearance:'外观',groqKey:'Groq 密钥',groqHint:'仅存储在此设备上。',serviceKeys:'服务密钥',serviceKeysHint:'需要时再填写。',clearHistory:'清除聊天记录' },
    ar: { dir:'rtl', name:'العربية', title:'شاین', welcome:'مرحبًا، أنا شاین', sub:'اكتب أمرًا أو سؤالًا للبدء.', placeholder:'اكتب رسالتك…', newChat:'＋ محادثة جديدة', conversations:'المحادثات', settings:'⚙️ الإعدادات', logout:'تسجيل الخروج', menu:'القائمة', tools:'الأدوات', send:'إرسال', language:'اللغة', languageHint:'لغة واجهة شاین والردود', note:'أدخل مفتاح Groq API في الإعدادات لاستخدام الدردشة.',fontSize:'حجم النص',fontHint:'حجم الرسائل',darkMode:'الوضع الداكن',appearance:'المظهر',groqKey:'مفتاح Groq',groqHint:'يُخزّن على هذا الجهاز فقط.',serviceKeys:'مفاتيح الخدمات',serviceKeysHint:'يمكن إكمالها لاحقًا عند الحاجة.',clearHistory:'مسح سجل الدردشة' },
    tr: { dir:'ltr', name:'Türkçe', title:'Shayn', welcome:'Merhaba, ben Shayn', sub:'Başlamak için bir komut veya soru yaz.', placeholder:'Mesajını yaz…', newChat:'＋ Yeni sohbet', conversations:'Sohbetler', settings:'⚙️ Ayarlar', logout:'Çıkış yap', menu:'Menü', tools:'Araçlar', send:'Gönder', language:'Dil', languageHint:'Shayn arayüzü ve yanıt dili', note:'Sohbeti kullanmak için Ayarlar bölümüne Groq API anahtarını gir.',fontSize:'Metin boyutu',fontHint:'Mesaj boyutu',darkMode:'Karanlık mod',appearance:'Görünüm',groqKey:'Groq anahtarı',groqHint:'Yalnızca bu cihazda saklanır.',serviceKeys:'Servis anahtarları',serviceKeysHint:'Gerekirse daha sonra tamamlanır.',clearHistory:'Sohbet geçmişini temizle' },
    ru: { dir:'ltr', name:'Русский', title:'Shayn', welcome:'Здравствуйте, я Shayn', sub:'Напишите команду или вопрос, чтобы начать.', placeholder:'Напишите сообщение…', newChat:'＋ Новый чат', conversations:'Диалоги', settings:'⚙️ Настройки', logout:'Выйти', menu:'Меню', tools:'Инструменты', send:'Отправить', language:'Язык', languageHint:'Язык интерфейса и ответов Shayn', note:'Введите ключ API Groq в настройках, чтобы использовать чат.',fontSize:'Размер текста',fontHint:'Размер сообщений',darkMode:'Тёмная тема',appearance:'Внешний вид',groqKey:'Ключ Groq',groqHint:'Хранится только на этом устройстве.',serviceKeys:'Ключи сервисов',serviceKeysHint:'При необходимости заполните позже.',clearHistory:'Очистить историю чата' },
  };
  const SHAYN_UI = {
fa:{settingsTitle:'تنظیمات شاین',dark:'حالت تاریک',appearance:'ظاهر برنامه',assistant:'دستیار شاین',assistantHint:'شخصیت انتخاب‌شده برای چت، صدا و تماس تصویری',female:'شاین خانم',male:'شاین آقا',languageToggle:'تغییر زبان',fontSize:'اندازه متن',fontHint:'اندازه پیام‌ها',fontSm:'کوچک',fontMd:'متوسط',fontLg:'بزرگ',groqKey:'کلید Groq',groqHint:'فقط روی همین دستگاه ذخیره می‌شود.',save:'ذخیره',serviceKeys:'کلیدهای سرویس',serviceHint:'در صورت نیاز بعداً تکمیل می‌شوند.',saveKeys:'ذخیره کلیدها',clearHistory:'پاک کردن تاریخچه گفتگو',videoCall:'تماس ویدیویی',sendImage:'ارسال عکس',sendFile:'ارسال فایل',liveVoice:'گفتگوی زنده صوتی',mission:'وضعیت مأموریت‌ها',missionTitle:'مأموریت‌های شاین',missionEmpty:'هنوز مأموریتی اجرا نشده.',close:'بستن',camera:'دوربین',microphone:'میکروفون',switchCamera:'تغییر دوربین',vision:'چشم شاین: تحلیل تصویر زنده',endVideo:'قطع مکالمه ویدیویی',connecting:'در حال اتصال…',videoReady:'گفتگوی زنده آماده است',designer:'برنامه نویس و طراح: اسماعیل حسین زاده عربلوی یکان',powerOn:'خاموش کردن شاین',powerOff:'روشن کردن شاین',powerOffNote:'شاین خاموش است. برای ادامه، دوباره روشنش کنید.'},
en:{settingsTitle:'Shayn Settings',dark:'Dark mode',appearance:'Appearance',assistant:'Shayn assistant',assistantHint:'Selected personality for chat, voice and video calls',female:'Shayn (female)',male:'Shayn (male)',languageToggle:'Change language',fontSize:'Text size',fontHint:'Message size',fontSm:'Small',fontMd:'Medium',fontLg:'Large',groqKey:'Groq key',groqHint:'Stored only on this device.',save:'Save',serviceKeys:'Service keys',serviceHint:'Complete later if needed.',saveKeys:'Save keys',clearHistory:'Clear chat history',videoCall:'Video call',sendImage:'Send photo',sendFile:'Send file',liveVoice:'Live voice chat',mission:'Mission status',missionTitle:'Shayn missions',missionEmpty:'No mission has been run yet.',close:'Close',camera:'Camera',microphone:'Microphone',switchCamera:'Switch camera',vision:'Shayn eye: analyze live image',endVideo:'End video call',connecting:'Connecting…',videoReady:'Live conversation ready',designer:'Programmer and designer: Esmaeil Hosseinzadeh Arabloy Yekan',powerOn:'Turn Shayn off',powerOff:'Turn Shayn on',powerOffNote:'Shayn is off. Turn it on to continue.'},
de:{settingsTitle:'Shayn-Einstellungen',dark:'Dunkelmodus',appearance:'Darstellung',assistant:'Shayn-Assistent',assistantHint:'Ausgewählte Persönlichkeit für Chat, Sprache und Videoanrufe',female:'Shayn (weiblich)',male:'Shayn (männlich)',languageToggle:'Sprache ändern',fontSize:'Textgröße',fontHint:'Nachrichtengröße',fontSm:'Klein',fontMd:'Mittel',fontLg:'Groß',groqKey:'Groq-Schlüssel',groqHint:'Nur auf diesem Gerät gespeichert.',save:'Speichern',serviceKeys:'Dienstschlüssel',serviceHint:'Bei Bedarf später ergänzen.',saveKeys:'Schlüssel speichern',clearHistory:'Chatverlauf löschen',videoCall:'Videoanruf',sendImage:'Foto senden',sendFile:'Datei senden',liveVoice:'Live-Sprachchat',mission:'Missionsstatus',missionTitle:'Shayn-Missionen',missionEmpty:'Noch keine Mission ausgeführt.',close:'Schließen',camera:'Kamera',microphone:'Mikrofon',switchCamera:'Kamera wechseln',vision:'Shayn-Auge: Livebild analysieren',endVideo:'Videoanruf beenden',connecting:'Verbindung wird hergestellt…',videoReady:'Live-Gespräch bereit',designer:'Programmierer und Designer: Esmaeil Hosseinzadeh Arabloy Yekan',powerOn:'Shayn ausschalten',powerOff:'Shayn einschalten',powerOffNote:'Shayn ist ausgeschaltet. Schalte ihn ein, um fortzufahren.'},
fr:{settingsTitle:'Paramètres de Shayn',dark:'Mode sombre',appearance:'Apparence',assistant:'Assistant Shayn',assistantHint:'Personnalité choisie pour le chat, la voix et les appels vidéo',female:'Shayn (femme)',male:'Shayn (homme)',languageToggle:'Changer de langue',fontSize:'Taille du texte',fontHint:'Taille des messages',fontSm:'Petit',fontMd:'Moyen',fontLg:'Grand',groqKey:'Clé Groq',groqHint:'Stockée uniquement sur cet appareil.',save:'Enregistrer',serviceKeys:'Clés de service',serviceHint:'À compléter plus tard si nécessaire.',saveKeys:'Enregistrer les clés',clearHistory:"Effacer l’historique",videoCall:'Appel vidéo',sendImage:'Envoyer une photo',sendFile:'Envoyer un fichier',liveVoice:'Conversation vocale en direct',mission:'État des missions',missionTitle:'Missions de Shayn',missionEmpty:'Aucune mission exécutée.',close:'Fermer',camera:'Caméra',microphone:'Microphone',switchCamera:'Changer de caméra',vision:'Œil de Shayn : analyser l’image en direct',endVideo:'Terminer l’appel vidéo',connecting:'Connexion…',videoReady:'Conversation en direct prête',designer:'Programmeur et designer : Esmaeil Hosseinzadeh Arabloy Yekan',powerOn:'Éteindre Shayn',powerOff:'Allumer Shayn',powerOffNote:'Shayn est éteint. Allumez-le pour continuer.'},
zh:{settingsTitle:'Shayn 设置',dark:'深色模式',appearance:'外观',assistant:'Shayn 助手',assistantHint:'用于聊天、语音和视频通话的助手形象',female:'Shayn（女性）',male:'Shayn（男性）',languageToggle:'更改语言',fontSize:'文字大小',fontHint:'消息大小',fontSm:'小',fontMd:'中',fontLg:'大',groqKey:'Groq 密钥',groqHint:'仅存储在此设备上。',save:'保存',serviceKeys:'服务密钥',serviceHint:'需要时再填写。',saveKeys:'保存密钥',clearHistory:'清除聊天记录',videoCall:'视频通话',sendImage:'发送照片',sendFile:'发送文件',liveVoice:'实时语音聊天',mission:'任务状态',missionTitle:'Shayn 任务',missionEmpty:'尚未执行任何任务。',close:'关闭',camera:'摄像头',microphone:'麦克风',switchCamera:'切换摄像头',vision:'Shayn 之眼：分析实时画面',endVideo:'结束视频通话',connecting:'正在连接…',videoReady:'实时对话已准备好',designer:'程序员与设计师：Esmaeil Hosseinzadeh Arabloy Yekan',powerOn:'关闭 Shayn',powerOff:'开启 Shayn',powerOffNote:'Shayn 已关闭。请开启后继续。'},
ar:{settingsTitle:'إعدادات شاین',dark:'الوضع الداكن',appearance:'المظهر',assistant:'مساعد شاین',assistantHint:'الشخصية المختارة للدردشة والصوت ومكالمات الفيديو',female:'شاین (أنثى)',male:'شاین (ذكر)',languageToggle:'تغيير اللغة',fontSize:'حجم النص',fontHint:'حجم الرسائل',fontSm:'صغير',fontMd:'متوسط',fontLg:'كبير',groqKey:'مفتاح Groq',groqHint:'يُخزّن على هذا الجهاز فقط.',save:'حفظ',serviceKeys:'مفاتيح الخدمات',serviceHint:'يمكن إكمالها لاحقًا عند الحاجة.',saveKeys:'حفظ المفاتيح',clearHistory:'مسح سجل الدردشة',videoCall:'مكالمة فيديو',sendImage:'إرسال صورة',sendFile:'إرسال ملف',liveVoice:'محادثة صوتية مباشرة',mission:'حالة المهام',missionTitle:'مهام شاین',missionEmpty:'لم تُنفذ أي مهمة بعد.',close:'إغلاق',camera:'الكاميرا',microphone:'الميكروفون',switchCamera:'تبديل الكاميرا',vision:'عين شاین: تحليل الصورة المباشرة',endVideo:'إنهاء مكالمة الفيديو',connecting:'جارٍ الاتصال…',videoReady:'المحادثة المباشرة جاهزة',designer:'المبرمج والمصمم: Esmaeil Hosseinzadeh Arabloy Yekan',powerOn:'إيقاف شاین',powerOff:'تشغيل شاین',powerOffNote:'شاین متوقف. شغّله للمتابعة.'},
tr:{settingsTitle:'Shayn Ayarları',dark:'Karanlık mod',appearance:'Görünüm',assistant:'Shayn asistanı',assistantHint:'Sohbet, ses ve görüntülü aramalar için seçilen kişilik',female:'Shayn (kadın)',male:'Shayn (erkek)',languageToggle:'Dili değiştir',fontSize:'Metin boyutu',fontHint:'Mesaj boyutu',fontSm:'Küçük',fontMd:'Orta',fontLg:'Büyük',groqKey:'Groq anahtarı',groqHint:'Yalnızca bu cihazda saklanır.',save:'Kaydet',serviceKeys:'Servis anahtarları',serviceHint:'Gerekirse daha sonra tamamlanır.',saveKeys:'Anahtarları kaydet',clearHistory:'Sohbet geçmişini temizle',videoCall:'Görüntülü arama',sendImage:'Fotoğraf gönder',sendFile:'Dosya gönder',liveVoice:'Canlı sesli sohbet',mission:'Görev durumu',missionTitle:'Shayn görevleri',missionEmpty:'Henüz görev çalıştırılmadı.',close:'Kapat',camera:'Kamera',microphone:'Mikrofon',switchCamera:'Kamerayı değiştir',vision:'Shayn gözü: canlı görüntüyü analiz et',endVideo:'Görüntülü aramayı bitir',connecting:'Bağlanıyor…',videoReady:'Canlı görüşme hazır',designer:'Programcı ve tasarımcı: Esmaeil Hosseinzadeh Arabloy Yekan',powerOn:'Shayn’i kapat',powerOff:'Shayn’i aç',powerOffNote:'Shayn kapalı. Devam etmek için açın.'},ru:{settingsTitle:'Настройки Shayn',dark:'Тёмная тема',appearance:'Внешний вид',assistant:'Ассистент Shayn',assistantHint:'Выбранная личность для чата, голоса и видеозвонков',female:'Shayn (женский)',male:'Shayn (мужской)',languageToggle:'Изменить язык',fontSize:'Размер текста',fontHint:'Размер сообщений',fontSm:'Маленький',fontMd:'Средний',fontLg:'Большой',groqKey:'Ключ Groq',groqHint:'Хранится только на этом устройстве.',save:'Сохранить',serviceKeys:'Ключи сервисов',serviceHint:'При необходимости заполните позже.',saveKeys:'Сохранить ключи',clearHistory:'Очистить историю чата',videoCall:'Видеозвонок',sendImage:'Отправить фото',sendFile:'Отправить файл',liveVoice:'Живой голосовой чат',mission:'Статус заданий',missionTitle:'Задания Shayn',missionEmpty:'Заданий пока не выполнялось.',close:'Закрыть',camera:'Камера',microphone:'Микрофон',switchCamera:'Сменить камеру',vision:'Глаз Shayn: анализ изображения в реальном времени',endVideo:'Завершить видеозвонок',connecting:'Подключение…',videoReady:'Живой разговор готов',designer:'Программист и дизайнер: Esmaeil Hosseinzadeh Arabloy Yekan',powerOn:'Выключить Shayn',powerOff:'Включить Shayn',powerOffNote:'Shayn выключен. Включите его, чтобы продолжить.'}};  let shaynLanguage = localStorage.getItem('shayn.language') || 'fa';
  const languageSelect = $('languageSelect');
  const languageToggle = $('languageToggle');
  const applyLanguage = (lang, persist = true) => {
    shaynLanguage = SHAYN_LANGS[lang] ? lang : 'fa';
    const t = SHAYN_LANGS[shaynLanguage];
    document.documentElement.lang = shaynLanguage;
    document.documentElement.dir = t.dir;
    document.documentElement.setAttribute('data-shayn-language', shaynLanguage);
    if (languageSelect) languageSelect.value = shaynLanguage;
    if (languageToggle) languageToggle.textContent = t.name;
    const u = SHAYN_UI[shaynLanguage] || SHAYN_UI.fa;
    if (languageToggle) languageToggle.setAttribute('aria-label', u.languageToggle + ': ' + t.name);
    if (persist) localStorage.setItem('shayn.language', shaynLanguage);
    const setText = (id, value) => { const el = $(id); if (el) el.textContent = value; };
    const setAria = (id, value) => { const el = $(id); if (el) el.setAttribute('aria-label', value); };
    const setOpt = (id, value, text) => { const el=$(id); const o=el?.querySelector('option[value="' + value + '"]'); if(o)o.textContent=text; };
    // Translate remaining static UI text and labels across the page.
    const staticText = {
      fa:{'منوی شاین':'منوی شاین','ضربدر':'ضربدر','＋ گفتگوی جدید':'＋ گفتگوی جدید','گفتگوها':'گفتگوها','⚙️ تنظیمات':'⚙️ تنظیمات','⚡ وضعیت مأموریت‌ها':'⚡ وضعیت مأموریت‌ها','🚪 خروج':'🚪 خروج','مأموریت‌های شاین':'مأموریت‌های شاین','بستن':'بستن','هنوز مأموریتی اجرا نشده.':'هنوز مأموریتی اجرا نشده.','سلام، من شاین هستم':'سلام، من شاین هستم','دستور یا سؤال خودت را بنوی تا شروع کنیم.':'دستور یا سؤال خودت را بنوی تا شروع کنیم.','سلام':'سلام','خودت را معرفی کن':'خودت را معرفی کن','چه کارهایی می‌توانی انجام بدهی؟':'چه کارهایی می‌توانی انجام بدهی؟','ارسال':'ارسال','ابزارها':'ابزارها','تماس ویدیویی':'تماس ویدیویی','ارسال عکس':'ارسال عکس','ارسال فایل':'ارسال فایل','گفتگوی زنده صوتی':'گفتگوی زنده صوتی','برنامه نویس و طراح: اسماعیل حسین زاده عربلوی یکان':'برنامه نویس و طراح: اسماعیل حسین زاده عربلوی یکان','گفتگوی زنده آماده است':'گفتگوی زنده آماده است','در حال اتصال…':'در حال اتصال…','قطع مکالمه ویدیویی':'قطع مکالمه ویدیویی','جابجایی تصویرها':'جابجایی تصویرها','تغییر دوربین':'تغییر دوربین','میکروفون':'میکروفون','دوربین':'دوربین','چشم شاین: تحلیل تصویر زنده':'چشم شاین: تحلیل تصویر زنده'},
      en:{'منوی شاین':'Shayn menu','ضربدر':'Close','＋ گفتگوی جدید':'＋ New chat','گفتگوها':'Conversations','⚙️ تنظیمات':'⚙️ Settings','⚡ وضعیت مأموریت‌ها':'⚡ Mission status','🚪 خروج':'Logout','مأموریت‌های شاین':'Shayn missions','بستن':'Close','هنوز مأموریتی اجرا نشده.':'No mission has been run yet.','سلام، من شاین هستم':'Hello, I am Shayn','دستور یا سؤال خودت را بنوی تا شروع کنیم.':'Write a command or question to get started.','سلام':'Hello','خودت را معرفی کن':'Introduce yourself','چه کارهایی می‌توانی انجام بدهی؟':'What can you do?','ارسال':'Send','ابزارها':'Tools','تماس ویدیویی':'Video call','ارسال عکس':'Send photo','ارسال فایل':'Send file','گفتگوی زنده صوتی':'Live voice chat','برنامه نویس و طراح: اسماعیل حسین زاده عربلوی یکان':'Programmer and designer: Esmaeil Hosseinzadeh Arabloy Yekan','گفتگوی زنده آماده است':'Live conversation ready','در حال اتصال…':'Connecting…','قطع مکالمه ویدیویی':'End video call','جابجایی تصویرها':'Swap views','تغییر دوربین':'Switch camera','میکروفون':'Microphone','دوربین':'Camera','چشم شاین: تحلیل تصویر زنده':'Shayn eye: analyze live image'},
      de:{'منوی شاین':'Shayn-Menü','ضربدر':'Schließen','＋ گفتگوی جدید':'＋ Neuer Chat','گفتگوها':'Gespräche','⚙️ تنظیمات':'⚙️ Einstellungen','⚡ وضعیت مأموریت‌ها':'⚡ Missionsstatus','🚪 خروج':'Abmelden','مأموریت‌های شاین':'Shayn-Missionen','بستن':'Schließen','هنوز مأموریتی اجرا نشده.':'Noch keine Mission ausgeführt.','سلام، من شاین هستم':'Hallo, ich bin Shayn','دستور یا سؤال خودت را بنوی تا شروع کنیم.':'Schreibe einen Befehl oder eine Frage, um zu beginnen.','سلام':'Hallo','خودت را معرفی کن':'Stell dich vor','چه کارهایی می‌توانی انجام بدهی؟':'Was kannst du tun?','ارسال':'Senden','ابزارها':'Werkzeuge','تماس ویدیویی':'Videoanruf','ارسال عکس':'Foto senden','ارسال فایل':'Datei senden','گفتگوی زنده صوتی':'Live-Sprachchat','برنامه نویس و طراح: اسماعیل حسین زاده عربلوی یکان':'Programmierer und Designer: Esmaeil Hosseinzadeh Arabloy Yekan','گفتگوی زنده آماده است':'Live-Gespräch bereit','در حال اتصال…':'Verbindung wird hergestellt…','قطع مکالمه ویدیویی':'Videoanruf beenden','جابجایی تصویرها':'Ansichten tauschen','تغییر دوربین':'Kamera wechseln','میکروفون':'Mikrofon','دوربین':'Kamera','چشم شاین: تحلیل تصویر زنده':'Shayn-Auge: Livebild analysieren'},
      fr:{'منوی شاین':'Menu Shayn','ضربدر':'Fermer','＋ گفتگوی جدید':'＋ Nouvelle conversation','گفتگوها':'Conversations','⚙️ تنظیمات':'⚙️ Paramètres','⚡ وضعیت مأموریت‌ها':'⚡ État des missions','🚪 خروج':'Déconnexion','مأموریت‌های شاین':'Missions de Shayn','بستن':'Fermer','هنوز مأموریتی اجرا نشده.':'Aucune mission exécutée.','سلام، من شاین هستم':'Bonjour, je suis Shayn','دستور یا سؤال خودت را بنوی تا شروع کنیم.':'Écrivez une commande ou une question pour commencer.','سلام':'Bonjour','خودت را معرفی کن':'Présente-toi','چه کارهایی می‌توانی انجام بدهی؟':'Que peux-tu faire ?','ارسال':'Envoyer','ابزارها':'Outils','تماس ویدیویی':'Appel vidéo','ارسال عکس':'Envoyer une photo','ارسال فایل':'Envoyer un fichier','گفتگوی زنده صوتی':'Conversation vocale en direct','برنامه نویس و طراح: اسماعیل حسین زاده عربلوی یکان':'Programmeur et designer : Esmaeil Hosseinzadeh Arabloy Yekan','گفتگوی زنده آماده است':'Conversation en direct prête','در حال اتصال…':'Connexion…','قطع مکالمه ویدیویی':'Terminer l’appel vidéo','جابجایی تصویرها':'Permuter les vues','تغییر دوربین':'Changer de caméra','میکروفون':'Microphone','دوربین':'Caméra','چشم شاین: تحلیل تصویر زنده':'Œil de Shayn : analyser l’image en direct'},
      zh:{'منوی شاین':'Shayn 菜单','ضربدر':'关闭','＋ گفتگوی جدید':'＋ 新对话','گفتگوها':'对话','⚙️ تنظیمات':'⚙️ 设置','⚡ وضعیت مأموریت‌ها':'⚡ 任务状态','🚪 خروج':'退出','مأموریت‌های شاین':'Shayn 任务','بستن':'关闭','هنوز مأموریتی اجرا نشده.':'尚未执行任何任务。','سلام، من شاین هستم':'你好，我是 Shayn','دستور یا سؤال خودت را بنوی تا شروع کنیم.':'输入命令或问题即可开始。','سلام':'你好','خودت را معرفی کن':'介绍一下你自己','چه کارهایی می‌توانی انجام بدهی؟':'你能做什么？','ارسال':'发送','ابزارها':'工具','تماس ویدیویی':'视频通话','ارسال عکس':'发送照片','ارسال فایل':'发送文件','گفتگوی زنده صوتی':'实时语音聊天','برنامه نویس و طراح: اسماعیل حسین زاده عربلوی یکان':'程序员与设计师：Esmaeil Hosseinzadeh Arabloy Yekan','گفتگوی زنده آماده است':'实时对话已准备好','در حال اتصال…':'正在连接…','قطع مکالمه ویدیویی':'结束视频通话','جابجایی تصویرها':'切换画面','تغییر دوربین':'切换摄像头','میکروفون':'麦克风','دوربین':'摄像头','چشم شاین: تحلیل تصویر زنده':'Shayn 之眼：分析实时画面'},
      ar:{'منوی شاین':'قائمة شاین','ضربدر':'إغلاق','＋ گفتگوی جدید':'＋ محادثة جديدة','گفتگوها':'المحادثات','⚙️ تنظیمات':'⚙️ الإعدادات','⚡ وضعیت مأموریت‌ها':'⚡ حالة المهام','🚪 خروج':'تسجيل الخروج','مأموریت‌های شاین':'مهام شاین','بستن':'إغلاق','هنوز مأموریتی اجرا نشده.':'لم تُنفذ أي مهمة بعد.','سلام، من شاین هستم':'مرحبًا، أنا شاین','دستور یا سؤال خودت را بنوی تا شروع کنیم.':'اكتب أمرًا أو سؤالًا للبدء.','سلام':'مرحبًا','خودت را معرفی کن':'عرّف بنفسك','چه کارهایی می‌توانی انجام بدهی؟':'ماذا يمكنك أن تفعل؟','ارسال':'إرسال','ابزارها':'الأدوات','تماس ویدیویی':'مكالمة فيديو','ارسال عکس':'إرسال صورة','ارسال فایل':'إرسال ملف','گفتگوی زنده صوتی':'محادثة صوتية مباشرة','برنامه نویس و طراح: اسماعیل حسین زاده عربلوی یکان':'المبرمج والمصمم: Esmaeil Hosseinzadeh Arabloy Yekan','گفتگوی زنده آماده است':'المحادثة المباشرة جاهزة','در حال اتصال…':'جارٍ الاتصال…','قطع مکالمه ویدیویی':'إنهاء مكالمة الفيديو','جابجایی تصویرها':'تبديل العرض','تغییر دوربین':'تبديل الكاميرا','میکروفون':'الميكروفون','دوربین':'الكاميرا','چشم شاین: تحلیل تصویر زنده':'عين شاین: تحليل الصورة المباشرة'},
      tr:{'منوی شاین':'Shayn menüsü','ضربدر':'Kapat','＋ گفتگوی جدید':'＋ Yeni sohbet','گفتگوها':'Sohbetler','⚙️ تنظیمات':'⚙️ Ayarlar','⚡ وضعیت مأموریت‌ها':'⚡ Görev durumu','🚪 خروج':'Çıkış','مأموریت‌های شاین':'Shayn görevleri','بستن':'Kapat','هنوز مأموریتی اجرا نشده.':'Henüz görev çalıştırılmadı.','سلام، من شاین هستم':'Merhaba, ben Shayn','دستور یا سؤال خودت را بنوی تا شروع کنیم.':'Başlamak için bir komut veya soru yaz.','سلام':'Merhaba','خودت را معرفی کن':'Kendini tanıt','چه کارهایی می‌توانی انجام بدهی؟':'Neler yapabilirsin?','ارسال':'Gönder','ابزارها':'Araçlar','تماس ویدیویی':'Görüntülü arama','ارسال عکس':'Fotoğraf gönder','ارسال فایل':'Dosya gönder','گفتگوی زنده صوتی':'Canlı sesli sohbet','برنامه نویس و طراح: اسماعیل حسین زاده عربلوی یکان':'Programcı ve tasarımcı: Esmaeil Hosseinzadeh Arabloy Yekan','گفتگوی زنده آماده است':'Canlı görüşme hazır','در حال اتصال…':'Bağlanıyor…','قطع مکالمه ویدیویی':'Görüntülü aramayı bitir','جابجایی تصویرها':'Görünümleri değiştir','تغییر دوربین':'Kamerayı değiştir','میکروفون':'Mikrofon','دوربین':'Kamera','چشم شاین: تحلیل تصویر زنده':'Shayn gözü: canlı görüntüyü analiz et'}      ,ru:{'منوی شاین':'Меню Shayn','ضربدر':'Закрыть','＋ گفتگوی جدید':'＋ Новый чат','گفتگوها':'Диалоги','⚙️ تنظیمات':'⚙️ Настройки','⚡ وضعیت مأموریت‌ها':'⚡ Статус заданий','🚪 خروج':'Выйти','مأموریت‌های شاین':'Задания Shayn','بستن':'Закрыть','هنوز مأموریتی اجرا نشده.':'Заданий пока не выполнялось.','سلام، من شاین هستم':'Здравствуйте, я Shayn','دستور یا سؤال خودت را بنوی تا شروع کنیم.':'Напишите команду или вопрос, чтобы начать.','سلام':'Здравствуйте','خودت را معرفی کن':'Представься','چه کارهایی می‌توانی انجام بدهی؟':'Что ты умеешь?','ارسال':'Отправить','ابزارها':'Инструменты','تماس ویدیویی':'Видеозвонок','ارسال عکس':'Отправить фото','ارسال فایل':'Отправить файл','گفتگوی زنده صوتی':'Живой голосовой чат','برنامه نویس و طراح: اسماعیل حسین زاده عربلوی یکان':'Программист и дизайнер: Esmaeil Hosseinzadeh Arabloy Yekan','گفتگوی زنده آماده است':'Живой разговор готов','در حال اتصال…':'Подключение…','قطع مکالمه ویدیویی':'Завершить видеозвонок','جابجایی تصویرها':'Переключить вид','تغییر دوربین':'Сменить камеру','میکروفون':'Микрофон','دوربین':'Камера','چشم شاین: تحلیل تصویر زنده':'Глаз Shayn: анализ изображения в реальном времени'}
    };
    const sourceStaticText = staticText[shaynLanguage] || staticText.en;
    const englishStaticText = staticText.en || {};
    const tx = Object.fromEntries(Object.entries(englishStaticText).map(([source, english]) => [english, sourceStaticText[source] || english]));
    // Build a reverse lookup from every supported language to the permanent
    // English source key. This makes the first switch away from Persian work
    // too, instead of requiring English to be selected first.
    const staticSourceByText = {};
    Object.entries(staticText).forEach(([lang, table]) => {
      Object.entries(table || {}).forEach(([source, value]) => {
        if (value) staticSourceByText[value] = source;
      });
    });
    document.body.querySelectorAll('*').forEach(el => {
      if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
      el.childNodes.forEach(node => {
        if (node.nodeType === Node.TEXT_NODE) {
          const raw = node.nodeValue.trim();
          if (!raw) return;
          const sourceKey = node.parentElement?.dataset.shaynStaticKey
            || staticSourceByText[raw]
            || raw;
          if (node.parentElement && !node.parentElement.dataset.shaynStaticKey && staticSourceByText[raw]) {
            node.parentElement.dataset.shaynStaticKey = sourceKey;
          }
          if (sourceKey && tx[sourceKey]) node.nodeValue = node.nodeValue.replace(raw, tx[sourceKey]);
        }
      });
      ['aria-label','title','placeholder'].forEach(attr => {
        const current = el.getAttribute(attr);
        if (!current) return;
        const keyAttr = 'shayn' + attr.charAt(0).toUpperCase() + attr.slice(1) + 'Key';
        const sourceKey = el.dataset[keyAttr] || staticSourceByText[current] || current;
        if (el.dataset[keyAttr] == null && staticSourceByText[current]) el.dataset[keyAttr] = sourceKey;
        if (tx[sourceKey]) el.setAttribute(attr, tx[sourceKey]);
      });
    });
    setText('topbarTitle', t.title);
    setText('languageLabel', t.language);
    setText('newChatBtnTop', t.newChat);
    setText('conversationsTitle', t.conversations);
    setText('fontLabel', t.fontSize || 'اندازه متن');
    setText('fontHint', t.fontHint || 'اندازه پیام‌ها');
    setText('darkLabel', t.darkMode || 'حالت تاریک');
    setText('darkHint', t.appearance || 'ظاهر برنامه');
    setText('groqLabel', t.groqKey || 'کلید Groq');
    setText('groqHint', t.groqHint || 'فقط روی همین دستگاه ذخیره می‌شود.');
    setText('serviceKeysLabel', t.serviceKeys || 'کلیدهای سرویس');
    setText('serviceKeysHint', t.serviceKeysHint || 'در صورت نیاز بعداً تکمیل می‌شوند.');
    setText('clearHistory', u.clearHistory);
    const st=document.querySelector('.settings-drawer__head h2'); if(st)st.textContent=u.settingsTitle;
    const sl=document.querySelectorAll('#settingsDrawer .setting__label');
    if(sl[0]){sl[0].querySelector('span').textContent=u.dark;sl[0].querySelector('small').textContent=u.appearance;}
    if(sl[1]){sl[1].querySelector('span').textContent=u.assistant;sl[1].querySelector('small').textContent=u.assistantHint;}
    if(sl[3]){sl[3].querySelector('span').textContent=u.fontSize;sl[3].querySelector('small').textContent=u.fontHint;}
    if(sl[4]){sl[4].querySelector('span').textContent=u.groqKey;sl[4].querySelector('small').textContent=u.groqHint;}
    if(sl[5]){sl[5].querySelector('span').textContent=u.serviceKeys;sl[5].querySelector('small').textContent=u.serviceHint;}
    setText('assistantFemaleBtn','👩 '+u.female); setText('assistantMaleBtn','👨 '+u.male); setText('languageToggle',u.languageToggle);
    setOpt('fontSelect','sm',u.fontSm); setOpt('fontSelect','md',u.fontMd); setOpt('fontSelect','lg',u.fontLg);
    setText('saveGroqKey',u.save); setText('saveServiceKeys',u.saveKeys);
    setText('composerVideoBtn',u.videoCall); setText('composerImageBtn',u.sendImage); setText('composerFileBtn',u.sendFile); setText('composerVoiceBtn',u.liveVoice);
    setText('missionPanelToggle','⚡ '+u.mission); setText('missionPanelClose','×');
    const mh=document.querySelector('.mission-panel__head strong'); if(mh)mh.textContent=u.missionTitle;
    const me=document.querySelector('.mission-empty'); if(me)me.textContent=u.missionEmpty;
    const dc=document.querySelector('.designer-credit__text'); if(dc)dc.textContent=u.designer;
    const vc=document.getElementById('videoCall'); if(vc)vc.setAttribute('aria-label',u.videoCall);
    setText('videoCallStatus',u.connecting); setText('avatarName',u.female); setText('avatarStatus',u.videoReady);
    const af=document.querySelector('#avatarFemaleBtn span'); if(af)af.textContent=u.female;
    const am=document.querySelector('#avatarMaleBtn span'); if(am)am.textContent=u.male;
    setAria('videoMicBtn',u.microphone);setAria('videoCameraBtn',u.camera);setAria('visionAnalyzeBtn',u.vision);setAria('switchCameraBtn',u.switchCamera);setAria('endVideoBtn',u.endVideo);setAria('closeVideoBtn',u.close);setAria('swapVideoBtn',u.switchCamera);
    const missionToggle=$('missionPanelToggle'); if(missionToggle)missionToggle.setAttribute('aria-label',u.mission);
    const langNames={fa:'فارسی',en:'English',de:'Deutsch',fr:'Français',zh:'中文',ar:'العربية',tr:'Türkçe',ru:'Русский'}; Object.keys(langNames).forEach(k=>setOpt('languageSelect',k,langNames[k]));
    setText('languageHint', t.languageHint);
    setText('newChatBtn', t.newChat);
    setText('settingsBtn', t.settings);
    setText('logoutBtn', t.logout);
    const welcomeTitle = document.querySelector('.welcome__title'); if (welcomeTitle) welcomeTitle.textContent = t.welcome;
    const welcomeSub = document.querySelector('.welcome__sub'); if (welcomeSub) welcomeSub.textContent = t.sub;
    if (input) input.placeholder = t.placeholder;
    if (composerNote && !sending) composerNote.textContent = t.note || DEFAULT_NOTE;
    $('menuBtn')?.setAttribute('aria-label', t.menu);
    $('sendBtn')?.setAttribute('aria-label', t.send);
    document.querySelectorAll('[data-prompt]').forEach((button, i) => {
      const prompts = {
        fa:['سلام','خودت را معرفی کن','چه کارهایی می‌توانی انجام بدهی؟'],
        en:['Hello','Introduce yourself','What can you do?'],
        de:['Hallo','Stell dich vor','Was kannst du tun?'],
        fr:['Bonjour','Présente-toi','Que peux-tu faire ?'],
        zh:['你好','介绍一下你自己','你能做什么？'],
        ar:['مرحبًا','عرّف بنفسك','ماذا يمكنك أن تفعل؟'],
        tr:['Merhaba','Kendini tanıt','Neler yapabilirsin?'],
        ru:['Здравствуйте','Представься','Что ты умеешь?']
      };
      button.textContent = prompts[shaynLanguage][i];
      button.dataset.prompt = prompts[shaynLanguage][i];
    });
  };
  window.__shaynApplyLanguage = applyLanguage;
  languageSelect?.addEventListener('change', e => {
    applyLanguage(e.target.value);
    // Apply the new language immediately to live voice input/output.
    if (liveVoice) {
      try { liveRecognition?.stop(); } catch {}
      liveRecognition = null;
      if (!liveSpeaking) {
        clearTimeout(liveRestartTimer);
        liveRestartTimer = setTimeout(startLiveListening, 150);
      }
    }
  });
  languageToggle?.addEventListener('click', () => {
    const order = ['fa','en','de','fr','zh','ar','tr','ru'];
    const next = order[(order.indexOf(shaynLanguage) + 1) % order.length];
    applyLanguage(next);
  });

  // Main power toggle: pauses Shayn operations without changing stored settings.
  const powerToggle = $('powerToggle');
  let shaynPoweredOn = localStorage.getItem('shayn.power') !== '0';
  let designerCreditTimer = 0;
  const designerCredit = $('designerCredit');
  const showDesignerCredit = () => {
    if (!designerCredit) return;
    clearTimeout(designerCreditTimer);
    designerCredit.hidden = false;
    designerCreditTimer = window.setTimeout(() => {
      designerCredit.hidden = true;
    }, 5000);
  };
  const applyPowerState = () => {
    if (!powerToggle) return;
    powerToggle.classList.toggle('is-on', shaynPoweredOn);
    powerToggle.setAttribute('aria-pressed', String(shaynPoweredOn));
    const pu=SHAYN_UI[shaynLanguage]||SHAYN_UI.fa;
    powerToggle.title = shaynPoweredOn ? pu.powerOn : pu.powerOff;
    document.documentElement.classList.toggle('shayn-off', !shaynPoweredOn);
    if (!shaynPoweredOn) setNote('شاین خاموش است. برای ادامه، دوباره روشنش کنید.');
    else setNote(getApiKey() ? DEFAULT_NOTE : 'برای استفاده از چت، کلید API Groq را در تنظیمات وارد کنید.');
    updateSendButton();
  };
  // Power control uses a direct global handler from the button itself.
  // This avoids any event delegation/overlay issue on mobile browsers.
  window.__shaynTogglePower = function () {
    shaynPoweredOn = !shaynPoweredOn;
    localStorage.setItem('shayn.power', shaynPoweredOn ? '1' : '0');

    if (!shaynPoweredOn) {
      hardStopShayn();

      // Power OFF stops execution only. Never delete saved conversations.
      // Chat history stays in localStorage and is restored when Shayn is turned on again.
      saveHistory();

      if (messagesEl) {
        messagesEl.innerHTML = '';
        if (welcome) {
          welcome.hidden = false;
          messagesEl.appendChild(welcome);
        }
      }
      if (input) {
        input.value = '';
        input.disabled = true;
      }
      if (sendBtn) { sendBtn.disabled = false; sendBtn.setAttribute('aria-disabled', 'true'); }
    } else {
      if (input) input.disabled = false;
      if (messagesEl) {
        messagesEl.querySelectorAll('.msg').forEach(el => el.remove());
        if (welcome) welcome.hidden = false;
      }
      // Restore the previous conversation instead of starting from an empty chat.
      restoreHistory();
      updateSendButton();
    }

    applyPowerState();
  };

  window.addEventListener('shayn:emergency-stop', hardStopShayn);
  window.addEventListener('storage', (event) => {
    if (event.key === 'shayn.power' && event.newValue === '0') {
      shaynPoweredOn = false;
      hardStopShayn();
      applyPowerState();
    }
  });

  let shaynBrandTapCount = 0;
  window.__shaynDesignerBrandTap = () => {
    shaynBrandTapCount += 1;
    if (shaynBrandTapCount >= 10) {
      shaynBrandTapCount = 0;
      showDesignerCredit();
    }
  };

  const sidebar = $('sidebar');
  const scrim = $('scrim');
  const openSidebar = () => {
    if (!sidebar) return;
    sidebar.classList.add('open');
    sidebar.style.pointerEvents = 'auto';
    if (scrim) { scrim.hidden = false; scrim.classList.add('visible'); scrim.style.pointerEvents = 'auto'; }
  };
  const closeSidebar = () => {
    if (sidebar) { sidebar.classList.remove('open'); sidebar.style.pointerEvents = 'none'; }
    if (scrim) { scrim.classList.remove('visible'); scrim.hidden = true; scrim.style.pointerEvents = 'none'; }
  };
  window.shaynOpenSidebar = openSidebar;
  window.shaynCloseSidebar = closeSidebar;
  $('menuBtn')?.addEventListener('click', openSidebar);
  // Capture the menu tap before any overlay/document handler can swallow it.
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('#menuBtn');
    if (!trigger) return;
    event.preventDefault();
    event.stopPropagation();
    openSidebar();
  }, true);
  $('sidebarClose')?.addEventListener('click', closeSidebar);
  document.addEventListener('click', (event) => {
    if (!event.target.closest('#sidebarClose')) return;
    event.preventDefault();
    event.stopPropagation();
    closeSidebar();
  }, true);
  scrim?.addEventListener('click', closeSidebar);

  const settingsDrawer = $('settingsDrawer');
  const closeSettings = () => {
    if (!settingsDrawer) return;
    settingsDrawer.classList.remove('open');
    settingsDrawer.style.display = 'none';
    settingsDrawer.hidden = true;
  };
  const openSettings = () => {
    if (!settingsDrawer) return;
    closeSidebar();
    if (settingsDrawer.parentElement !== document.body) document.body.appendChild(settingsDrawer);
    settingsDrawer.hidden = false;
    settingsDrawer.style.display = 'flex';
    settingsDrawer.style.visibility = 'visible';
    settingsDrawer.style.transform = 'translateX(0)';
    settingsDrawer.style.position = 'fixed';
    settingsDrawer.style.inset = '0 0 0 auto';
    settingsDrawer.style.zIndex = '99999';
    settingsDrawer.style.pointerEvents = 'auto';
    settingsDrawer.classList.add('open');
    // Restore the saved Tavily key from all persistent storage layers.
    try { restoreTavilyKey(); } catch {}
  };
  window.shaynOpenSettings = openSettings;
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('#settingsBtn');
    if (!trigger) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    openSettings();
  }, true);
  settingsDrawer?.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closeSettings));

  $('darkToggle')?.addEventListener('change', event => {
    document.documentElement.classList.toggle('dark', event.target.checked);
    localStorage.setItem('shayn.dark_mode', event.target.checked ? '1' : '0');
  });
  const darkToggle = $('darkToggle');
  if (darkToggle) {
    const dark = localStorage.getItem('shayn.dark_mode');
    darkToggle.checked = dark === null ? true : dark === '1';
    document.documentElement.classList.toggle('dark', darkToggle.checked);
  }

  const fontSelect = $('fontSelect');
  if (fontSelect) {
    fontSelect.value = localStorage.getItem('shayn.font_size') || 'md';
    const applyFont = () => {
      document.documentElement.dataset.fontSize = fontSelect.value;
      document.querySelectorAll('.msg__bubble').forEach(el => {
        el.style.fontSize = fontSelect.value === 'lg' ? '18px' : fontSelect.value === 'sm' ? '13px' : '';
      });
      localStorage.setItem('shayn.font_size', fontSelect.value);
    };
    fontSelect.addEventListener('change', applyFont);
    applyFont();
  }

  // Chat media inputs and local camera preview.

  const imageInput = $('imageInput');
  const fileInput = $('fileInput');
  const videoCall = $('videoCall');
  const localVideo = $('localVideo');
  const localVideoCanvas = $('localVideoCanvas');
  let localVideoAnimation = 0;
  const selfVideoBox = $('selfVideoBox');
  const swapVideoBtn = $('swapVideoBtn');
  const videoCallNote = $('videoCallNote');
  const videoCallStatus = $('videoCallStatus');
  const remoteVideo = $('remoteVideo');
  const remotePlaceholder = $('remotePlaceholder');
  const videoMicBtn = $('videoMicBtn');
  const videoCameraBtn = $('videoCameraBtn');
  const visionAnalyzeBtn = $('visionAnalyzeBtn');
  let visionRequestController = null;
  const switchCameraBtn = $('switchCameraBtn');
  const closeVideoBtn = $('closeVideoBtn');
  const endVideoBtn = $('endVideoBtn');
  let videoStream = null;
  let localIsLarge = false;

  function applyVideoLayout() {
    if (!selfVideoBox) return;
    if (localIsLarge) {
      selfVideoBox.classList.add('is-large');
      selfVideoBox.classList.remove('is-small');
      selfVideoBox.style.transform = '';
      if (localVideo) localVideo.classList.remove('is-small');
      if (remoteVideo) {
        remoteVideo.classList.add('is-small');
        remoteVideo.classList.remove('is-large');
      }
    } else {
      selfVideoBox.classList.remove('is-large');
      selfVideoBox.classList.add('is-small');
      if (remoteVideo) {
        remoteVideo.classList.remove('is-small');
        remoteVideo.classList.add('is-large');
      }
      if (typeof centerSelfVideo === 'function') {
        requestAnimationFrame(() => {
          if (!centerSelfVideo()) requestAnimationFrame(() => centerSelfVideo());
        });
      }
    }
  }

  // Live voice conversation: OpenAI Realtime API over WebRTC.
  // The browser uses the OpenAI key already stored for Shayn to establish
  // a low-latency speech-to-speech session with server-side VAD.
  let liveVoice = false;
  let liveRecognition = null;
  let liveSpeaking = false;
  let liveSessionId = 0;
  let livePeer = null;
  let liveMicStream = null;
  let liveDataChannel = null;
  let liveGreetingPending = false;
  let liveMicSignal = null;
  let liveMicSignalTimer = null;
  // Video calls use a dedicated audio-only stream for Realtime so stopping
  // the voice session never stops the camera track owned by the video call.
  let liveAudioOnlyStream = null;
  let liveRemoteAudio = null;
  let liveAssistantTranscript = '';
  let liveRecorder = null;
  let liveRecorderChunks = [];
  let liveAudioContext = null;
  let liveAnalyser = null;
  let liveVadData = null;
  let liveVadTimer = null;
  let liveSpeechActive = false;
  let liveLastSpeechAt = 0;
  let liveTtsAudio = null;

  const liveVoiceLang = () => ({fa:'fa',en:'en',de:'de',fr:'fr',zh:'zh',ar:'ar',tr:'tr',ru:'ru'})[shaynLanguage] || 'fa';
  const avatarFemaleBtn = $('avatarFemaleBtn');
  const avatarMaleBtn = $('avatarMaleBtn');
  const avatarFemale = $('avatarFemale');
  const avatarMale = $('avatarMale');
  const avatarName = $('avatarName');
  const avatarStatus = $('avatarStatus');
  const shaynVideoAvatar = $('shaynVideoAvatar');
  const avatarVoiceBtn = $('avatarVoiceBtn');
  const assistantFemaleBtn = $('assistantFemaleBtn');
  const assistantMaleBtn = $('assistantMaleBtn');
  let selectedAvatar = localStorage.getItem('shayn.avatar') || 'female';
  let avatarMode = false;

  const applyAvatar = (avatar, persist = true) => {
    selectedAvatar = avatar === 'male' ? 'male' : 'female';
    if (persist) localStorage.setItem('shayn.avatar', selectedAvatar);
    avatarFemaleBtn?.classList.toggle('is-selected', selectedAvatar === 'female');
    avatarMaleBtn?.classList.toggle('is-selected', selectedAvatar === 'male');
    assistantFemaleBtn?.classList.toggle('is-selected', selectedAvatar === 'female');
    assistantMaleBtn?.classList.toggle('is-selected', selectedAvatar === 'male');
    avatarFemaleBtn?.classList.toggle('is-hidden-avatar-option', selectedAvatar !== 'female');
    avatarMaleBtn?.classList.toggle('is-hidden-avatar-option', selectedAvatar !== 'male');
    if (avatarName) avatarName.textContent = selectedAvatar === 'female' ? 'شاین خانم' : 'شاین آقا';
    if (shaynVideoAvatar) {
      shaynVideoAvatar.src = selectedAvatar === 'female'
        ? 'https://headshotcam.com/images/styles/foundations-clean-modern.jpg'
        : 'https://starryai.com/cdn-cgi/image/format%3Dauto%2Cquality%3D90/https%3A/cdn.prod.website-files.com/61554cf1696635e97e823d26/699c085981bd53f14fa719bd_6c9c48b7-ab5a-43f0-a4ba-2a53b68817e4_2091608.png';
    }
  };
  applyAvatar(selectedAvatar, false);

  const setLiveSpeaking = (speaking) => {
    liveSpeaking = !!speaking;
    avatarFemale?.classList.toggle('is-speaking', liveSpeaking && selectedAvatar === 'female');
    avatarMale?.classList.toggle('is-speaking', liveSpeaking && selectedAvatar === 'male');
    const videoCharacter = document.querySelector('.shayn-test-character');
    videoCharacter?.classList.toggle('is-speaking', liveSpeaking);
    if (avatarStatus && avatarMode) avatarStatus.textContent = liveSpeaking ? 'شاین در حال صحبت است…' : 'گوش می‌دهم…';
    if (videoCall && !videoCall.hidden && videoCallStatus && liveVoice) {
      videoCallStatus.textContent = liveSpeaking ? 'شاین در حال صحبت است…' : 'گفتگوی تصویری فعال — گوش می‌دهم…';
    }
  };

  // Realtime already returns speech audio. Do not start a second TTS stream.
  const speakLiveAnswer = () => {};

  const appendLiveTranscript = (text, role) => {
    const value = String(text || '').trim();
    if (!value) return;
    renderMessage(value, role);
    history.push({ role: role === 'user' ? 'user' : 'assistant', content: value });
    saveHistory();
  };

  const sendRealtimeEvent = (event) => {
    if (liveDataChannel?.readyState === 'open') liveDataChannel.send(JSON.stringify(event));
  };

  let videoFrameTimer = null;

  const stopVideoFrameSharing = () => {
    if (videoFrameTimer) {
      clearInterval(videoFrameTimer);
      videoFrameTimer = null;
    }
  };

  const sendCurrentVideoFrameToRealtime = () => {
    if (!liveVoice || videoCall?.hidden || !videoCall || !localVideo || localVideo.readyState < 2 || !localVideo.videoWidth) return false;
    if (!liveDataChannel || liveDataChannel.readyState !== 'open') return false;
    const track = videoStream?.getVideoTracks?.()[0];
    if (!track || track.readyState !== 'live' || !track.enabled) return false;
    const w = localVideo.videoWidth;
    const h = localVideo.videoHeight;
    const scale = Math.min(1, 960 / w);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return false;
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(localVideo, 0, 0, canvas.width, canvas.height);
    ctx.restore();
    const frame = canvas.toDataURL('image/jpeg', 0.72);
    if (!frame) return false;
    sendRealtimeEvent({
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'user',
        content: [
          { type: 'input_image', image_url: frame, detail: 'low' }
        ]
      }
    });
    return true;
  };

  const startVideoFrameSharing = () => {
    stopVideoFrameSharing();
    // Realtime supports image input, so the video call now continuously refreshes
    // Shayn's visual context instead of sending only one frame after speech stops.
    sendCurrentVideoFrameToRealtime();
    videoFrameTimer = setInterval(sendCurrentVideoFrameToRealtime, 2500);
  };

  const stopLiveVoice = () => {
    stopVideoFrameSharing();
    liveVoice = false;
    liveGreetingPending = false;
    liveSessionId += 1;
    if (liveVadTimer) cancelAnimationFrame(liveVadTimer);
    liveVadTimer = null;
    liveSpeechActive = false;
    liveLastSpeechAt = 0;
    try { if (liveRecorder && liveRecorder.state !== 'inactive') liveRecorder.stop(); } catch {}
    liveRecorder = null;
    liveRecorderChunks = [];
    if (liveAudioContext) { try { liveAudioContext.close(); } catch {} }
    liveAudioContext = null;
    liveAnalyser = null;
    liveVadData = null;
    if (liveTtsAudio) { try { liveTtsAudio.pause(); } catch {} liveTtsAudio = null; }
    try { window.speechSynthesis?.cancel(); } catch {}
    if (liveMicSignalTimer) clearTimeout(liveMicSignalTimer);
    liveMicSignalTimer = null;
    if (liveMicSignal) { liveMicSignal.textContent = '🎙️ صدای شما: خاموش'; liveMicSignal.classList.remove('is-heard','is-speaking'); }
    liveMicSignal = null;
    try { liveDataChannel?.close(); } catch {}
    liveDataChannel = null;
    try { livePeer?.close(); } catch {}
    livePeer = null;
    liveMicStream?.getTracks().forEach(track => { try { track.stop(); } catch {} });
    liveMicStream = null;
    if (liveAudioOnlyStream && liveAudioOnlyStream !== videoStream) {
      liveAudioOnlyStream.getTracks().forEach(track => { try { track.stop(); } catch {} });
    }
    liveAudioOnlyStream = null;
    if (liveRemoteAudio) {
      try { liveRemoteAudio.pause(); } catch {}
      liveRemoteAudio.srcObject = null;
    }
    liveRemoteAudio = null;
    liveRecognition = null;
    setLiveSpeaking(false);
    liveAssistantTranscript = '';
    if (avatarStatus && avatarMode) avatarStatus.textContent = 'گفتگوی زنده متوقف شد';
    if (avatarVoiceBtn) { avatarVoiceBtn.classList.remove('is-active'); avatarVoiceBtn.textContent = '🎙️ شروع گفتگوی زنده'; }
    if (shaynPoweredOn) setNote(DEFAULT_NOTE);
  };

  const startLiveVoiceSession = async (existingStream = null) => {
    if (!shaynPoweredOn || liveVoice) return;
    const apiKey = getApiKey();
    setNote('LIVE-DIAG 1/8: اجرای گفتگوی زنده Groq و بررسی کلید.');
    if (!apiKey) {
      return setNote('برای گفتگوی زنده، کلید Groq را در تنظیمات وارد و ذخیره کن.', true);
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      return setNote('مرورگر این دستگاه از ضبط صدای زنده پشتیبانی نمی‌کند.', true);
    }

    liveSessionId += 1;
    const sessionId = liveSessionId;
    liveVoice = true;
    liveAssistantTranscript = '';
    if (avatarVoiceBtn) { avatarVoiceBtn.classList.add('is-active'); avatarVoiceBtn.textContent = '⏹️ قطع گفتگوی زنده'; }
    if (avatarStatus && avatarMode) avatarStatus.textContent = 'در حال اتصال به Groq…';
    setNote('در حال اتصال گفتگوی زنده به Groq…');

    try {
      if (existingStream?.getAudioTracks?.().length) {
        liveAudioOnlyStream = new MediaStream(existingStream.getAudioTracks());
      } else {
        liveAudioOnlyStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
      }
      liveMicStream = liveAudioOnlyStream;
      liveMicSignal = document.getElementById('videoMicSignal');
      if (liveMicSignal) { liveMicSignal.textContent = '🎙️ صدای شما: فعال'; liveMicSignal.classList.remove('is-heard','is-speaking'); }

      liveAudioContext = new (window.AudioContext || window.webkitAudioContext)();
      liveAnalyser = liveAudioContext.createAnalyser();
      liveAnalyser.fftSize = 1024;
      liveAnalyser.smoothingTimeConstant = 0.72;
      const source = liveAudioContext.createMediaStreamSource(liveAudioOnlyStream);
      source.connect(liveAnalyser);
      liveVadData = new Uint8Array(liveAnalyser.fftSize);

      setNote('LIVE-DIAG 3/8: میکروفون Groq آماده شد.');
      if (avatarStatus && avatarMode) avatarStatus.textContent = 'گوش می‌دهم…';
      if (videoCall && !videoCall.hidden && videoCallStatus) videoCallStatus.textContent = 'تماس تصویری فعال — گوش می‌دهم…';

      const preferredMime = ['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(type => MediaRecorder.isTypeSupported?.(type)) || '';
      liveRecorder = preferredMime
        ? new MediaRecorder(liveAudioOnlyStream, { mimeType: preferredMime })
        : new MediaRecorder(liveAudioOnlyStream);

      liveRecorder.ondataavailable = event => {
        if (event.data?.size) liveRecorderChunks.push(event.data);
      };

      liveRecorder.onstop = async () => {
        if (sessionId !== liveSessionId || !liveVoice) return;
        const blob = new Blob(liveRecorderChunks, { type: liveRecorder.mimeType || 'audio/webm' });
        liveRecorderChunks = [];
        liveSpeechActive = false;
        if (blob.size < 1200) {
          startLiveRecorderLoop(sessionId);
          return;
        }
        try {
          setLiveSpeaking(false);
          if (liveMicSignal) { liveMicSignal.textContent = '🎙️ در حال پردازش صدای شما…'; liveMicSignal.classList.add('is-heard'); }
          const transcript = await transcribeGroqAudio(blob, apiKey);
          if (sessionId !== liveSessionId || !liveVoice) return;
          if (!transcript) {
            startLiveRecorderLoop(sessionId);
            return;
          }
          appendLiveTranscript(transcript, 'user');
          const answer = await getGroqLiveAnswer(transcript, apiKey);
          if (sessionId !== liveSessionId || !liveVoice) return;
          if (!answer) {
            startLiveRecorderLoop(sessionId);
            return;
          }
          liveAssistantTranscript = answer;
          appendLiveTranscript(answer, 'assistant');
          await speakGroqLiveAnswer(answer, apiKey);
        } catch (error) {
          if (sessionId === liveSessionId && liveVoice) setNote('خطای گفتگوی زنده Groq: ' + (error?.message || 'خطای نامشخص'), true);
        } finally {
          if (sessionId === liveSessionId && liveVoice) startLiveRecorderLoop(sessionId);
        }
      };

      setNote('LIVE-DIAG 4/8: گفتگوی زنده Groq فعال شد؛ صحبت کن…');
      if (avatarStatus && avatarMode) avatarStatus.textContent = 'گوش می‌دهم…';
      startLiveRecorderLoop(sessionId);
    } catch (error) {
      if (sessionId === liveSessionId) {
        stopLiveVoice();
        setNote('اتصال گفتگوی زنده Groq ناموفق بود: ' + (error?.message || 'خطای نامشخص'), true);
      }
    }
  };

  const startLiveRecorderLoop = (sessionId) => {
    if (sessionId !== liveSessionId || !liveVoice || !liveRecorder) return;
    try {
      liveRecorderChunks = [];
      liveSpeechActive = false;
      liveLastSpeechAt = 0;
      if (liveRecorder.state === 'inactive') liveRecorder.start();
      monitorLiveVoiceLevel(sessionId);
    } catch (error) {
      setNote('ضبط صدای زنده Groq شروع نشد: ' + (error?.message || 'خطای نامشخص'), true);
    }
  };

  const monitorLiveVoiceLevel = (sessionId) => {
    if (sessionId !== liveSessionId || !liveVoice || !liveRecorder || !liveAnalyser) return;
    const now = performance.now();
    liveAnalyser.getByteTimeDomainData(liveVadData);
    let sum = 0;
    for (let i = 0; i < liveVadData.length; i++) {
      const centered = (liveVadData[i] - 128) / 128;
      sum += centered * centered;
    }
    const rms = Math.sqrt(sum / liveVadData.length);
    const threshold = 0.025;

    if (rms > threshold) {
      if (!liveSpeechActive) {
        liveSpeechActive = true;
        setLiveSpeaking(false);
        if (liveMicSignal) { liveMicSignal.textContent = '🎙️ صدای شما: شنیده شد'; liveMicSignal.classList.add('is-heard','is-speaking'); }
        if (avatarStatus && avatarMode) avatarStatus.textContent = 'گوش می‌دهم…';
      }
      liveLastSpeechAt = now;
    } else if (liveSpeechActive && liveLastSpeechAt && now - liveLastSpeechAt > 850) {
      if (liveRecorder.state === 'recording') liveRecorder.stop();
      if (liveMicSignal) liveMicSignal.textContent = '🎙️ در حال پردازش…';
      return;
    }

    liveVadTimer = requestAnimationFrame(() => monitorLiveVoiceLevel(sessionId));
  };

  const transcribeGroqAudio = async (blob, apiKey) => {
    const form = new FormData();
    const extension = blob.type.includes('mp4') ? 'm4a' : 'webm';
    form.append('file', blob, 'shayn-live.' + extension);
    form.append('model', 'whisper-large-v3-turbo');
    form.append('language', liveVoiceLang());
    form.append('response_format', 'json');
    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey },
      body: form
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error?.message || ('HTTP ' + response.status));
    return String(data?.text || '').trim();
  };

  const getGroqLiveAnswer = async (transcript, apiKey) => {
    const recent = history.slice(-12).map(item => ({ role: item.role, content: String(item.content || '').slice(0, 1200) }));
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        temperature: 0.35,
        max_completion_tokens: 500,
        messages: [
          { role: 'system', content: 'تو شاین هستی؛ یک دستیار فارسی‌زبان صمیمی، کوتاه و دقیق. پاسخ گفتگوی زنده را کوتاه و طبیعی بده تا سریع با صدا پخش شود. از Markdown و فهرست و نشانه‌های تزئینی استفاده نکن.' },
          ...recent,
          { role: 'user', content: transcript }
        ]
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error?.message || ('HTTP ' + response.status));
    return cleanAssistantText(data?.choices?.[0]?.message?.content || '');
  };

  const speakGroqLiveAnswer = async (text, apiKey) => {
    const value = String(text || '').trim();
    if (!value) return;
    const lang = liveVoiceLang();
    if (!['en','ar'].includes(lang)) {
      if (!window.speechSynthesis) return;
      await new Promise(resolve => {
        const utterance = new SpeechSynthesisUtterance(value);
        utterance.lang = lang === 'fa' ? 'fa-IR' : (lang === 'tr' ? 'tr-TR' : lang);
        utterance.rate = 1.02;
        utterance.onend = resolve;
        utterance.onerror = resolve;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
      });
      return;
    }
    const response = await fetch('https://api.groq.com/openai/v1/audio/speech', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: lang === 'ar' ? 'canopylabs/orpheus-arabic-saudi' : 'canopylabs/orpheus-v1-english',
        voice: lang === 'ar' ? 'noura' : 'hannah',
        input: value.slice(0, 200),
        response_format: 'wav'
      })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(detail || ('HTTP ' + response.status));
    }
    const audioBlob = await response.blob();
    if (!audioBlob.size) throw new Error('Groq TTS صدای خالی برگرداند');
    const arrayBuffer = await audioBlob.arrayBuffer();
    if (liveAudioContext && liveAudioContext.state === 'suspended') {
      await liveAudioContext.resume().catch(() => {});
    }
    if (liveAudioContext) {
      const audioBuffer = await liveAudioContext.decodeAudioData(arrayBuffer.slice(0));
      await new Promise(resolve => {
        const source = liveAudioContext.createBufferSource();
        const gain = liveAudioContext.createGain();
        gain.gain.value = 1;
        source.buffer = audioBuffer;
        source.connect(gain);
        gain.connect(liveAudioContext.destination);
        source.onended = resolve;
        source.start(0);
      });
    } else {
      const url = URL.createObjectURL(audioBlob);
      try {
        await new Promise(resolve => {
          liveTtsAudio = new Audio(url);
          liveTtsAudio.volume = 1;
          liveTtsAudio.onended = resolve;
          liveTtsAudio.onerror = resolve;
          liveTtsAudio.play().catch(resolve);
        });
      } finally {
        if (liveTtsAudio) { liveTtsAudio.pause(); liveTtsAudio = null; }
        URL.revokeObjectURL(url);
      }
    }
  };

  let shaynLiveKitVoiceStream = null;
  const shaynAudioAnimator = document.getElementById('shaynCenterTestCircle');
  let shaynLiveKitMicContext = null;
  let shaynLiveKitMicAnalyser = null;
  let shaynLiveKitMicData = null;
  let shaynLiveKitMicSource = null;
  let shaynLiveKitRemoteContext = null;
  let shaynLiveKitRemoteAnalyser = null;
  let shaynLiveKitRemoteData = null;
  let shaynLiveKitRemoteSource = null;
  let shaynLiveKitMicFrame = 0;

  const setShaynAudioAnimator = (active) => {
    shaynAudioAnimator?.classList.toggle('is-audio-active', !!active);
  };

  const setShaynAudioLevel = (level) => {
    if (!shaynAudioAnimator) return;
    const value = Math.max(0, Math.min(1, Number(level) || 0));
    shaynAudioAnimator.style.setProperty('--voice-level', value.toFixed(3));
    shaynAudioAnimator.style.setProperty('--voice-scale', (0.92 + value * 0.28).toFixed(3));
    shaynAudioAnimator.style.setProperty('--voice-glow', (10 + value * 34).toFixed(1) + 'px');
    shaynAudioAnimator.style.setProperty('--voice-ring-scale', (0.95 + value * 0.42).toFixed(3));
    shaynAudioAnimator.style.setProperty('--voice-ring-opacity', (0.22 + value * 0.68).toFixed(3));
  };

  const readShaynAnalyserLevel = (analyser, data) => {
    if (!analyser || !data) return 0;
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / data.length) * 4.2);
  };

  const stopShaynLiveKitMicAnimator = () => {
    if (shaynLiveKitMicFrame) cancelAnimationFrame(shaynLiveKitMicFrame);
    shaynLiveKitMicFrame = 0;
    try { shaynLiveKitMicContext?.close?.(); } catch {}
    try { shaynLiveKitRemoteContext?.close?.(); } catch {}
    shaynLiveKitMicContext = null;
    shaynLiveKitMicAnalyser = null;
    shaynLiveKitMicData = null;
    shaynLiveKitMicSource = null;
    shaynLiveKitRemoteContext = null;
    shaynLiveKitRemoteAnalyser = null;
    shaynLiveKitRemoteData = null;
    shaynLiveKitRemoteSource = null;
    setShaynAudioLevel(0);
    setShaynAudioAnimator(false);
  };

  const startShaynLiveKitMicAnimator = (stream) => {
    stopShaynLiveKitMicAnimator();
    if (!stream?.getAudioTracks?.().length || !shaynAudioAnimator) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      shaynLiveKitMicContext = new AudioCtx();
      shaynLiveKitMicAnalyser = shaynLiveKitMicContext.createAnalyser();
      shaynLiveKitMicAnalyser.fftSize = 512;
      shaynLiveKitMicAnalyser.smoothingTimeConstant = 0.78;
      shaynLiveKitMicData = new Uint8Array(shaynLiveKitMicAnalyser.fftSize);
      shaynLiveKitMicSource = shaynLiveKitMicContext.createMediaStreamSource(stream);
      shaynLiveKitMicSource.connect(shaynLiveKitMicAnalyser);
      const tick = () => {
        if (!shaynLiveKitMicAnalyser || !shaynLiveKitMicData) return;
        const micLevel = readShaynAnalyserLevel(shaynLiveKitMicAnalyser, shaynLiveKitMicData);
        const remoteLevel = readShaynAnalyserLevel(shaynLiveKitRemoteAnalyser, shaynLiveKitRemoteData);
        setShaynAudioLevel(Math.max(micLevel, remoteLevel));
        setShaynAudioAnimator(true);
        shaynLiveKitMicFrame = requestAnimationFrame(tick);
      };
      tick();
    } catch { setShaynAudioAnimator(true); }
  };

  const startShaynLiveKitRemoteAnimator = (track) => {
    if (!track?.mediaStreamTrack || !shaynAudioAnimator) return;
    try {
      try { shaynLiveKitRemoteContext?.close?.(); } catch {}
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      shaynLiveKitRemoteContext = new AudioCtx();
      shaynLiveKitRemoteAnalyser = shaynLiveKitRemoteContext.createAnalyser();
      shaynLiveKitRemoteAnalyser.fftSize = 512;
      shaynLiveKitRemoteData = new Uint8Array(shaynLiveKitRemoteAnalyser.fftSize);
      const remoteStream = new MediaStream([track.mediaStreamTrack]);
      shaynLiveKitRemoteSource = shaynLiveKitRemoteContext.createMediaStreamSource(remoteStream);
      shaynLiveKitRemoteSource.connect(shaynLiveKitRemoteAnalyser);
      try { shaynLiveKitRemoteContext.resume?.(); } catch {}
    } catch {}
  };

  window.shaynDirectVoice = () => {
    if (videoCall) videoCall.hidden = true;
    setShaynAudioAnimator(true);
    if (videoCallStatus) videoCallStatus.textContent = 'در حال شروع تماس صوتی…';
    return window.__shaynLiveVoiceToggle?.();
  };

  window.__shaynLiveVoiceToggle = async () => {
    if (!shaynPoweredOn) return;
    // A video call already publishes the microphone through LiveKit.
    if (shaynLiveKitRoom && videoStream) {
      if (videoCallStatus) videoCallStatus.textContent = 'تماس صوتی و تصویری LiveKit فعال است';
      return;
    }
    if (shaynLiveKitRoom) {
      await disconnectShaynLiveKit();
      shaynLiveKitVoiceStream?.getTracks?.().forEach(track => { try { track.stop(); } catch {} });
      shaynLiveKitVoiceStream = null;
      stopShaynLiveKitMicAnimator();
      if (videoCallStatus) videoCallStatus.textContent = 'تماس صوتی LiveKit متوقف شد';
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('مرورگر از میکروفون زنده پشتیبانی نمی‌کند.');
      shaynLiveKitVoiceStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      if (videoCall) videoCall.hidden = true;
      startShaynLiveKitMicAnimator(shaynLiveKitVoiceStream);
      if (videoCallStatus) videoCallStatus.textContent = 'میکروفون فعال؛ در حال اتصال به شاین…';
      await connectShaynLiveKit(shaynLiveKitVoiceStream);
      if (videoCallStatus) videoCallStatus.textContent = 'تماس صوتی LiveKit وصل شد؛ منتظر شاین…';
      setNote('تماس صوتی LiveKit وصل شد؛ منتظر شاین…');
    } catch (error) {
      shaynLiveKitVoiceStream?.getTracks?.().forEach(track => { try { track.stop(); } catch {} });
      shaynLiveKitVoiceStream = null;
      stopShaynLiveKitMicAnimator();
      await disconnectShaynLiveKit();
      if (videoCall) videoCall.hidden = true;
      setShaynAudioAnimator(false);
      if (videoCallStatus) videoCallStatus.textContent = 'اتصال تماس صوتی LiveKit ناموفق بود';
      setNote('اتصال تماس صوتی LiveKit ناموفق بود: ' + (error?.message || 'خطای نامشخص'), true);
    }
  };
  avatarFemaleBtn?.addEventListener('click', () => applyAvatar('female'));
  avatarMaleBtn?.addEventListener('click', () => applyAvatar('male'));
  assistantFemaleBtn?.addEventListener('click', () => applyAvatar('female'));
  assistantMaleBtn?.addEventListener('click', () => applyAvatar('male'));
  avatarVoiceBtn?.addEventListener('click', () => { if (liveVoice) stopLiveVoice(); else startLiveVoiceSession(); });

  function showPendingImagePreview(file) {
    let preview = document.getElementById('pendingImagePreview');
    if (!preview) {
      preview = document.createElement('div');
      preview.id = 'pendingImagePreview';
      preview.className = 'pending-image-preview';
      const img = document.createElement('img');
      img.id = 'pendingImagePreviewImg';
      img.alt = 'پیش‌نمایش عکس';
      preview.appendChild(img);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.id = 'removePendingImage';
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'حذف عکس');
      preview.appendChild(remove);
      const composer = document.getElementById('composer');
      composer?.querySelector('.composer__inner')?.insertBefore(preview, composer.querySelector('.composer__inner')?.firstChild || null);
      remove.addEventListener('click', () => {
        pendingImage = null;
        preview.remove();
        updateSendButton();
      });
    }
    const img = document.getElementById('pendingImagePreviewImg');
    if (img) {
      if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
      const url = URL.createObjectURL(file);
      img.src = url;
      img.dataset.url = url;
    }
  }

  const composerImageLabel = $('composerImageBtn');
  // #composerImageBtn is a native <label> for the hidden #imageInput.
  // Do not intercept its click: preventDefault() here blocks Android's
  // native gallery/file-picker activation.
  imageInput?.addEventListener('change', event => {
    const file = event.target.files?.[0];
    if (!file) return;
    pendingImage = file;
    // Show the selected image in the chat immediately. The actual send/analysis
    // remains tied to the Send button, but the user can now see the image in chat
    // even before API processing.
    input.value = '';
    showPendingImagePreview(file);
    updateSendButton();
    input.focus();
    setNote('عکس آماده ارسال است؛ دکمه ارسال را بزنید.');
    event.target.value = '';
  });

  const composerFilePickerBtn = $('composerFileBtn');
  composerFilePickerBtn?.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    if (!shaynPoweredOn) {
      setNote('ابتدا شاین را روشن کن.', true);
      return;
    }
    if (fileInput) {
      fileInput.value = '';
      fileInput.click();
    }
  });

  fileInput?.addEventListener('change', event => {
    const file = event.target.files?.[0];
    if (!file) return;

    // فایل تصویری باید مثل ChatGPT به‌صورت خودِ تصویر داخل پیام دیده شود،
    // نه اینکه فقط نام فایل داخل کادر متن قرار بگیرد.
    if (file.type && file.type.startsWith('image/')) {
      pendingImage = file;
      input.value = '';
      showPendingImagePreview(file);
      updateSendButton();
      input.focus();
      setNote('عکس آماده ارسال است؛ دکمه ارسال را بزنید.');
    } else {
      input.value = '📎 ' + file.name;
      updateSendButton();
      input.focus();
      setNote('فایل انتخاب شد؛ برای ارسال، دکمه ارسال را بزنید.');
    }

    event.target.value = '';
  });

  async function analyzeCurrentCameraFrame() {
    // Read/upload a frame only after an explicit tap during an active video call.
    if (!videoCall || videoCall.hidden || !videoStream || !shaynPoweredOn) return;
    const track = videoStream.getVideoTracks?.()[0];
    if (!track || track.readyState !== 'live' || !track.enabled) {
      setNote('برای دیدن تصویر، دوربین را در تماس ویدیویی روشن کن.', true);
      return;
    }
    if (!localVideo || localVideo.readyState < 2 || !localVideo.videoWidth) {
      setNote('تصویر دوربین هنوز آماده نیست؛ یک لحظه صبر کن و دوباره بزن.', true);
      return;
    }
    const apiKey = getApiKey();
    if (!apiKey) {
      setNote('برای تحلیل تصویر، کلید Groq را در تنظیمات وارد کن.', true);
      return;
    }
    const requestEpoch = powerEpoch;
    visionAnalyzeBtn.disabled = true;
    visionAnalyzeBtn.classList.add('is-analyzing');
    const pending = renderMessage('شاین در حال بررسی تصویری است که همین حالا از دوربین گرفته شد…', 'assistant', false);
    pending.classList.add('is-pending');
    try {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 960 / localVideo.videoWidth);
      canvas.width = Math.max(1, Math.round(localVideo.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(localVideo.videoHeight * scale));
      canvas.getContext('2d', { alpha: false }).drawImage(localVideo, 0, 0, canvas.width, canvas.height);
      const frameDataUrl = canvas.toDataURL('image/jpeg', 0.78);
      const controller = new AbortController();
      visionRequestController = controller;
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'qwen/qwen3.8-27b',
          messages: [
            { role: 'system', content: 'تو چشم بینایی شاین هستی. فقط بر اساس همین یک فریم تصویر پاسخ بده؛ چیزهایی را که واضح نیستند حدس نزن. اشیا، متن‌های خوانا، صحنه و جزئیات قابل مشاهده را توصیف کن. اگر کاربر نظر خواست، نظر متعادل و محترمانه بده. درباره هویت افراد، ویژگی‌های حساس، تشخیص پزشکی یا چیزهای نامطمئن ادعای قطعی نکن. پاسخ را به زبان رابط انتخاب‌شده بده: ' + SHAYN_LANGS[shaynLanguage].name + '. تصویر فقط برای همین درخواست تحلیل شده و نباید ادعا کنی که دوربین را دائماً می‌بینی.' },
            { role: 'user', content: [
              { type: 'text', text: 'این فریم فعلی دوربین را ببین و بگو چه چیزی قابل مشاهده است. اگر سؤال یا درخواست مشخصی دارم، بر همان اساس نظر بده.' },
              { type: 'image_url', image_url: { url: frameDataUrl } }
            ]}
          ],
          temperature: 0.3,
          max_completion_tokens: 700
        })
      });
      if (requestEpoch !== powerEpoch || !shaynPoweredOn || videoCall.hidden) return;
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error?.message || ('HTTP ' + response.status));
      const answer = cleanAssistantText(data.choices?.[0]?.message?.content || '');
      if (!answer) throw new Error('پاسخ بینایی دریافت نشد.');
      pending.querySelector('.msg__bubble').textContent = answer;
      pending.classList.remove('is-pending');
      history.push({ role: 'assistant', content: answer });
      saveHistory();
      if (liveVoice) speakLiveAnswer(answer);
    } catch (error) {
      if (error?.name === 'AbortError') { pending.remove(); return; }
      pending.querySelector('.msg__bubble').textContent = 'تحلیل تصویر انجام نشد: ' + (error?.message || 'خطای نامشخص');
      pending.classList.remove('is-pending');
    } finally {
      visionRequestController = null;
      visionAnalyzeBtn.disabled = false;
      visionAnalyzeBtn.classList.remove('is-analyzing');
    }
  }

  // LiveKit development-token media bridge. The token server ID is safe to embed for development only.
  const SHAYN_LIVEKIT_TOKEN_SERVER_ID = 'shayn-1bvhs3';
  const SHAYN_LIVEKIT_ROOM_PREFIX = 'shayn-live-call';
  const SHAYN_LIVEKIT_AGENT_NAME = 'shayn';
  let shaynLiveKitRoomName = '';
  let shaynLiveKitRoom = null;
  let shaynLiveKitTracks = [];
  let shaynLiveKitRemoteElements = [];

  const getLiveKitClient = () => window.LivekitClient || window.LiveKitClient || window.livekitClient || null;

  const connectShaynLiveKit = async (stream) => {
    const LK = getLiveKitClient();
    if (!LK?.Room || !LK?.TokenSource) throw new Error('LiveKit client library is not available.');
    if (shaynLiveKitRoom) return shaynLiveKitRoom;

    const tokenSource = LK.TokenSource.developmentTokenServer(SHAYN_LIVEKIT_TOKEN_SERVER_ID);
    shaynLiveKitRoomName = SHAYN_LIVEKIT_ROOM_PREFIX + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const credentials = await tokenSource.fetch({ roomName: shaynLiveKitRoomName, agentName: SHAYN_LIVEKIT_AGENT_NAME });
    if (!credentials?.serverUrl || !credentials?.participantToken) throw new Error('LiveKit credentials were not returned.');

    const room = new LK.Room();
    shaynLiveKitRoom = room;
    room.on(LK.RoomEvent?.ParticipantConnected || 'participantConnected', () => {
      if (videoCallStatus && !videoCall?.hidden) videoCallStatus.textContent = 'شاین به تماس LiveKit پیوست؛ منتظر صدا…';
    });
    room.on(LK.RoomEvent?.TrackPublished || 'trackPublished', (publication) => {
      if (videoCallStatus && !videoCall?.hidden && publication?.kind === 'audio') {
        videoCallStatus.textContent = 'ترک صوتی شاین پیدا شد؛ در حال پخش صدا…';
      }
    });
    room.on(LK.RoomEvent?.TrackSubscribed || 'trackSubscribed', async (track) => {
      if (!track?.attach) return;
      // Keep exactly one remote Shayn audio player during video calls.
      if (track.kind === 'audio') {
        const alreadyAttached = shaynLiveKitRemoteElements.some(el =>
          el?.dataset?.shaynLiveKitTrackSid === String(track.sid || '') && el.isConnected
        );
        if (alreadyAttached) return;
        shaynLiveKitRemoteElements
          .filter(el => el?.tagName === 'AUDIO')
          .forEach(el => {
            try { el.pause(); el.srcObject = null; el.remove(); } catch {}
          });
        shaynLiveKitRemoteElements = shaynLiveKitRemoteElements.filter(el => el?.tagName !== 'AUDIO');
      }
      const element = track.attach();
      element.dataset.shaynLiveKitRemote = 'true';
      element.dataset.shaynLiveKitTrackSid = String(track.sid || '');
      if (element.tagName === 'VIDEO') {
        element.autoplay = true;
        element.playsInline = true;
        element.muted = false;
        element.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1;border-radius:inherit;';
        videoCall?.querySelector('.video-call__stage')?.appendChild(element);
      } else {
        element.autoplay = true;
        element.playsInline = true;
        element.muted = false;
        element.setAttribute('aria-hidden', 'true');
        element.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;';
        (videoCall || document.body)?.appendChild(element);
      }
      shaynLiveKitRemoteElements.push(element);
      if (track.kind === 'audio') startShaynLiveKitRemoteAnimator(track);
      try { await room.startAudio?.(); } catch {}
      try { await element.play?.(); } catch {}
      try { shaynLiveKitRemoteContext?.resume?.(); } catch {}
      if (videoCallStatus && !videoCall?.hidden) videoCallStatus.textContent = track.kind === 'audio' ? 'صدای شاین وصل شد' : 'تصویر شاین وصل شد';
    });
    room.on(LK.RoomEvent?.TrackUnsubscribed || 'trackUnsubscribed', (track) => {
      try { track?.detach?.().forEach?.(el => el.remove()); } catch {}
      if (track?.kind === 'audio') {
        try { shaynLiveKitRemoteContext?.close?.(); } catch {}
        shaynLiveKitRemoteContext = null;
        shaynLiveKitRemoteAnalyser = null;
        shaynLiveKitRemoteData = null;
        shaynLiveKitRemoteSource = null;
      }
      shaynLiveKitRemoteElements = shaynLiveKitRemoteElements.filter(el => el?.isConnected);
    });
    room.on(LK.RoomEvent?.AudioPlaybackStatusChanged || 'audioPlaybackChanged', () => {
      if (!room.canPlaybackAudio && videoCallStatus && !videoCall?.hidden) videoCallStatus.textContent = 'صدای شاین آماده است؛ برای فعال‌کردن صدا یک بار روی صفحه ضربه بزن';
    });
    room.on(LK.RoomEvent?.Disconnected || 'disconnected', () => {
      if (shaynLiveKitRoom === room) shaynLiveKitRoom = null;
      if (videoCallStatus && !videoCall?.hidden) videoCallStatus.textContent = 'اتصال LiveKit قطع شد';
    });

    await room.connect(credentials.serverUrl, credentials.participantToken);
    // Browser autoplay policies can block a remote agent voice track. Because
    // this connection is initiated from the user's tap and the microphone was
    // already opened, explicitly unlock LiveKit audio when possible.
    try { await room.startAudio(); } catch {}


    const mediaTracks = [];
    const videoTrack = stream?.getVideoTracks?.()[0];
    const audioTrack = stream?.getAudioTracks?.()[0];
    if (videoTrack) mediaTracks.push({ track: videoTrack, source: LK.Track?.Source?.Camera, name: 'shayn-camera' });
    if (audioTrack) mediaTracks.push({ track: audioTrack, source: LK.Track?.Source?.Microphone, name: 'shayn-microphone' });
    for (const item of mediaTracks) {
      await room.localParticipant.publishTrack(item.track, { source: item.source, name: item.name });
      shaynLiveKitTracks.push(item.track);
    }
    return room;
  };

  const disconnectShaynLiveKit = async () => {
    try {
      shaynLiveKitRemoteElements.forEach(el => { try { el.remove(); } catch {} });
      shaynLiveKitRemoteElements = [];
      if (shaynLiveKitRoom) {
        for (const track of shaynLiveKitTracks) {
          try { await shaynLiveKitRoom.localParticipant.unpublishTrack(track, false); } catch {}
        }
        shaynLiveKitRoom.disconnect();
      }
    } catch {}
    shaynLiveKitTracks = [];
    shaynLiveKitRoom = null;
    shaynLiveKitRoomName = '';
  };

  window.__shaynLiveKitRoom = () => shaynLiveKitRoom;

  // Video-call controls: one clean implementation, all existing buttons preserved.
  let useFrontCamera = true;
  let shaynEyesOn = true;

  const stopVideoCall = () => {
    disconnectShaynLiveKit();
    if (visionRequestController) {
      visionRequestController.abort();
      visionRequestController = null;
    }
    if (videoStream) {
      videoStream.getTracks().forEach(track => track.stop());
      videoStream = null;
    }
    window.__shaynVideoStream = null;
    if (localVideo) localVideo.srcObject = null;
    if (localVideoAnimation) {
      cancelAnimationFrame(localVideoAnimation);
      localVideoAnimation = 0;
    }
    if (liveVoice) stopLiveVoice();
    else stopVideoFrameSharing();
    localIsLarge = false;
    if (videoCall) videoCall.hidden = true;
    resetSelfVideoTransform();
  };

  const switchVideoCamera = async (btn) => {
    if (!videoStream || !navigator.mediaDevices?.getUserMedia) return;
    const previousFacing = useFrontCamera;
    const nextFacing = !useFrontCamera;
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing ? 'user' : 'environment' },
        audio: false
      });
      const newTrack = newStream.getVideoTracks()[0];
      if (!newTrack) throw new Error('camera track unavailable');
      const oldVideoTrack = videoStream.getVideoTracks()[0];
      const audioTracks = videoStream.getAudioTracks();
      oldVideoTrack?.stop();
      videoStream = new MediaStream([newTrack, ...audioTracks]);
      if (localVideo) {
        localVideo.srcObject = videoStream;
        await localVideo.play?.();
      }
      useFrontCamera = nextFacing;
      btn?.classList.remove('is-off');
    } catch {
      useFrontCamera = previousFacing;
      btn?.classList.add('is-off');
      setNote('تعویض دوربین انجام نشد.', true);
    }
  };

  const toggleShaynEyes = async (btn) => {
    const nextState = !shaynEyesOn;
    shaynEyesOn = nextState;
    btn.classList.toggle('is-off', !shaynEyesOn);

    if (!shaynEyesOn) {
      if (visionRequestController) {
        visionRequestController.abort();
        visionRequestController = null;
      }

      // خاموش کردن چشم شاین باید تمام منابع رسانه‌ای این تماس را آزاد کند.
      // هم دوربین و هم میکروفون باید واقعاً stop شوند تا نشانگر ضبط ویدیو/صدا
      // در نوار وضعیت گوشی خاموش شود.
      videoStream?.getTracks?.().forEach(track => {
        try { track.stop(); } catch {}
      });
      videoStream = null;
      if (localVideo) {
        localVideo.pause?.();
        localVideo.srcObject = null;
        localVideo.dataset.shaynFacing = useFrontCamera ? 'user' : 'environment';
      }
      if (videoCallStatus) videoCallStatus.textContent = 'چشم شاین خاموش است؛ دوربین و میکروفون قطع شدند';
      return;
    }

    // با روشن‌کردن چشم، دوربین و میکروفون دوباره از همان جهت قبلی فعال می‌شوند.
    if (!navigator.mediaDevices?.getUserMedia) {
      shaynEyesOn = false;
      btn.classList.add('is-off');
      if (videoCallStatus) videoCallStatus.textContent = 'روشن کردن دوربین و میکروفون انجام نشد';
      return;
    }

    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: useFrontCamera ? 'user' : 'environment' },
        audio: true
      });
      const newVideoTrack = newStream.getVideoTracks?.()[0];
      const newAudioTracks = newStream.getAudioTracks?.() || [];
      if (!newVideoTrack) throw new Error('camera track unavailable');

      videoStream?.getTracks?.().forEach(track => {
        try { track.stop(); } catch {}
      });
      videoStream = new MediaStream([newVideoTrack, ...newAudioTracks]);
      window.__shaynVideoStream = videoStream;

      if (localVideo) {
        localVideo.srcObject = videoStream;
        localVideo.dataset.shaynFacing = useFrontCamera ? 'user' : 'environment';
        await localVideo.play?.();
      }

      btn.classList.remove('is-off');
      if (videoCallStatus) videoCallStatus.textContent = 'چشم شاین روشن است؛ دوربین و میکروفون فعال شدند';
    } catch (error) {
      shaynEyesOn = false;
      btn.classList.add('is-off');
      if (videoCallStatus) videoCallStatus.textContent = 'روشن کردن دوربین و میکروفون انجام نشد';
      setNote('روشن کردن دوربین و میکروفون انجام نشد.', true);
    }
  };



  const toggleCallSound = (btn) => {
    const isOff = !btn.classList.contains('is-off');
    btn.classList.toggle('is-off', isOff);
    const track = videoStream?.getAudioTracks?.()[0];
    if (track) track.enabled = !isOff;
  };

  const toggleOwnCamera = (btn) => {
    const isOff = !btn.classList.contains('is-off');
    btn.classList.toggle('is-off', isOff);
    const track = videoStream?.getVideoTracks?.()[0];
    if (track) track.enabled = !isOff;
    if (videoCallStatus) {
      videoCallStatus.textContent = isOff ? 'دوربین خاموش است' : 'دوربین و میکروفون فعال';
    }
  };

  // Expose the eye toggle to the runtime hard-binding so there is one source of truth.
  window.__shaynToggleEyes = toggleShaynEyes;

  const bindVideoControl = (id, action) => {
    const btn = $(id);
    if (!btn) return;
    btn.disabled = false;
    btn.onclick = (event) => {
      event.preventDefault();
      event.stopPropagation();
      action(btn);
    };
  };

  bindVideoControl('endVideoBtn', () => stopVideoCall());
  bindVideoControl('switchCameraBtn', (btn) => switchVideoCamera(btn));
  bindVideoControl('visionAnalyzeBtn', (btn) => {
    if (shaynEyesOn) analyzeCurrentCameraFrame();
    else toggleShaynEyes(btn);
  });
  bindVideoControl('videoMicBtn', (btn) => toggleCallSound(btn));
  bindVideoControl('videoCameraBtn', (btn) => toggleOwnCamera(btn));
  bindVideoControl('swapVideoBtn', (btn) => {
    localIsLarge = !localIsLarge;
    applyVideoLayout();
    btn.classList.toggle('is-off', !localIsLarge);
  });

  const startVideoCall = async (event) => {
    event?.preventDefault();
    event?.stopPropagation();
    if (!shaynPoweredOn) return;

    stopVideoCall();
    localIsLarge = false;
    useFrontCamera = true;
    shaynEyesOn = true;
    if (videoCall) videoCall.hidden = false;
    resetSelfVideoTransform();

    const resetButtonStates = () => {
      ['switchCameraBtn','visionAnalyzeBtn','videoMicBtn','videoCameraBtn','swapVideoBtn'].forEach(id => $(id)?.classList.remove('is-off'));
    };
    resetButtonStates();

    if (videoCallStatus) videoCallStatus.textContent = 'در حال درخواست دسترسی دوربین و میکروفون…';
    if (!navigator.mediaDevices?.getUserMedia) {
      if (videoCall) videoCall.hidden = true;
      if (videoCallStatus) videoCallStatus.textContent = 'تماس ویدیویی در این مرورگر در دسترس نیست.';
      setNote('تماس ویدیویی در این مرورگر در دسترس نیست.', true);
      return;
    }

    try {
      // Android browsers can reject a combined camera+microphone request even when
      // the two individual permission requests are allowed. Try the combined path first,
      // then fall back to requesting each device separately.
      try {
        videoStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: true
        });
      } catch (combinedError) {
        const parts = [];
        try {
          const cameraStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user' }
          });
          parts.push(...cameraStream.getVideoTracks());
        } catch (cameraError) {
          throw cameraError;
        }
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          parts.push(...micStream.getAudioTracks());
        } catch (micError) {
          parts.forEach(track => { try { track.stop(); } catch {} });
          throw micError;
        }
        videoStream = new MediaStream(parts);
      }

      if (localVideo) {
        localVideo.srcObject = videoStream;
        await localVideo.play?.();
      }

      const drawLocalCamera = () => {
        if (!localVideoCanvas || !localVideo || !videoStream || videoCall?.hidden) return;
        if (localVideo.readyState < 2 || !localVideo.videoWidth || !localVideo.videoHeight) {
          localVideoAnimation = requestAnimationFrame(drawLocalCamera);
          return;
        }
        const w = localVideo.videoWidth;
        const h = localVideo.videoHeight;
        if (localVideoCanvas.width !== w || localVideoCanvas.height !== h) {
          localVideoCanvas.width = w;
          localVideoCanvas.height = h;
        }
        const ctx = localVideoCanvas.getContext('2d', { alpha: false });
        if (!ctx) return;
        ctx.save();
        ctx.clearRect(0, 0, w, h);
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(localVideo, 0, 0, w, h);
        ctx.restore();
        localVideoAnimation = requestAnimationFrame(drawLocalCamera);
      };

      drawLocalCamera();
      applyVideoLayout();
      if (videoCallStatus) videoCallStatus.textContent = 'دوربین و میکروفون فعال؛ در حال اتصال به LiveKit…';
      avatarMode = true;
      try {
        await connectShaynLiveKit(videoStream);
        if (videoCallStatus) videoCallStatus.textContent = 'تماس صوتی و تصویری LiveKit وصل شد';
      } catch (error) {
        disconnectShaynLiveKit();
        if (videoCallStatus) videoCallStatus.textContent = 'اتصال LiveKit انجام نشد';
        setNote('اتصال LiveKit انجام نشد: ' + (error?.message || 'خطای نامشخص'), true);
      }
    } catch (error) {
      videoStream?.getTracks().forEach(track => track.stop());
      videoStream = null;
      window.__shaynVideoStream = null;
      if (videoCall) videoCall.hidden = true;
      if (videoCallStatus) videoCallStatus.textContent = 'دسترسی دوربین/میکروفون داده نشد';
      setNote('دسترسی دوربین/میکروفون داده نشد.', true);
    }
  };

  window.__shaynOpenImagePicker = () => { const el = $('imageInput'); if (el) { el.value = ''; el.click(); } };
  window.__shaynOpenFilePicker = () => { const el = $('fileInput'); if (el) { el.value = ''; el.click(); } };
  const composerVideoBtn = $('composerVideoBtn');
  const composerImageBtn = $('composerImageBtn');
  const composerFileBtn = $('composerFileBtn');
  const composerVoiceBtn = $('composerVoiceBtn');
  composerVideoBtn?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); startVideoCall(e); });
  // The image action is a native label bound to #imageInput. Do not call .click() here again: on some Android browsers that can open the picker twice or block it.
  composerImageBtn?.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); composerImageBtn.click(); } });
  // Voice composer button uses its single explicit HTML action to avoid double-toggle.
  composerFileBtn?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fileInput?.click(); });
  // Live voice button is handled by its explicit HTML action to keep Android tap handling reliable.

  window.__shaynStartVideoCall = startVideoCall;
  window.shaynDirectVideo = startVideoCall;
  window.__shaynStopVideoCall = stopVideoCall;
  // Self-camera interaction: direct drag + pinch path owned by the camera box itself.
  // The self camera captures its own pointer so the stage/controls cannot steal the gesture.
  let selfVideoScale = 1;
  let selfVideoX = 18;
  let selfVideoY = 18;
  const selfPointers = new Map();
  let selfGestureMode = null;
  let selfDragStart = null;
  let selfPinchStart = null;

  const getSelfVideoStage = () => selfVideoBox?.closest('.video-call__stage') || videoCall;
  const getSelfPointerPoints = () => Array.from(selfPointers.values());

  const renderSelfVideoTransform = () => {
    if (!selfVideoBox) return;
    selfVideoBox.style.left = selfVideoX + 'px';
    selfVideoBox.style.top = selfVideoY + 'px';
    selfVideoBox.style.right = 'auto';
    selfVideoBox.style.bottom = 'auto';
    selfVideoBox.style.transformOrigin = 'top left';
    selfVideoBox.style.transform = 'translate3d(0,0,0) scale(' + selfVideoScale + ')';
  };

  const clampSelfVideo = () => {
    const stage = getSelfVideoStage();
    if (!stage || !selfVideoBox) return;
    const maxX = Math.max(0, stage.clientWidth - selfVideoBox.offsetWidth * selfVideoScale);
    const maxY = Math.max(0, stage.clientHeight - selfVideoBox.offsetHeight * selfVideoScale);
    selfVideoX = Math.max(0, Math.min(selfVideoX, maxX));
    selfVideoY = Math.max(0, Math.min(selfVideoY, maxY));
  };

  // There is one source of truth for the self-camera position.
  // Never calculate a position while the call stage is hidden/zero-sized.
  const centerSelfVideo = () => {
    const stage = getSelfVideoStage();
    if (!stage || !selfVideoBox) return false;

    const stageRect = stage.getBoundingClientRect();
    const boxRect = selfVideoBox.getBoundingClientRect();
    const stageWidth = Math.max(0, stage.clientWidth || Math.round(stageRect.width));
    const stageHeight = Math.max(0, stage.clientHeight || Math.round(stageRect.height));
    const boxWidth = selfVideoBox.offsetWidth || Math.round(boxRect.width / Math.max(selfVideoScale, 0.01));
    const boxHeight = selfVideoBox.offsetHeight || Math.round(boxRect.height / Math.max(selfVideoScale, 0.01));

    if (stageWidth <= 0 || stageHeight <= 0 || boxWidth <= 0 || boxHeight <= 0) return false;

    // Always place the floating self-camera at the exact visual center of the
    // video/chat stage. Use the real rendered dimensions so CSS media rules,
    // borders and mobile viewport changes cannot leave it stuck in a corner.
    selfVideoX = Math.max(0, (stageWidth - boxWidth * selfVideoScale) / 2);
    selfVideoY = Math.max(0, (stageHeight - boxHeight * selfVideoScale) / 2);

    const maxX = Math.max(0, stageWidth - boxWidth * selfVideoScale);
    const maxY = Math.max(0, stageHeight - boxHeight * selfVideoScale);
    selfVideoX = Math.min(selfVideoX, maxX);
    selfVideoY = Math.min(selfVideoY, maxY);
    if (selfVideoBox.classList.contains('is-centered')) {
      selfVideoBox.style.left = '50%';
      selfVideoBox.style.top = '50%';
      selfVideoBox.style.right = 'auto';
      selfVideoBox.style.bottom = 'auto';
      selfVideoBox.style.transformOrigin = 'center center';
      selfVideoBox.style.transform = 'translate(-50%, -50%) scale(' + selfVideoScale + ')';
    } else {
      renderSelfVideoTransform();
    }
    return true;
  };

  const resetSelfVideoTransform = () => {
    selfVideoBox?.classList.add('is-centered');
    selfVideoScale = 1;
    selfPointers.clear();
    selfGestureMode = null;
    selfDragStart = null;
    selfPinchStart = null;
    // The call may still be hidden here. Center only after the stage has a real size.
    requestAnimationFrame(() => {
      if (!centerSelfVideo()) {
        requestAnimationFrame(() => centerSelfVideo());
      }
    });
  };

  const beginSelfDrag = (point) => {
    selfVideoBox?.classList.remove('is-centered');
    selfGestureMode = 'drag';
    selfDragStart = { pointerX: point.x, pointerY: point.y, baseX: selfVideoX, baseY: selfVideoY };
    selfPinchStart = null;
    selfVideoBox?.classList.add('is-dragging');
  };

  const beginSelfPinch = () => {
    selfVideoBox?.classList.remove('is-centered');
    const points = getSelfPointerPoints();
    if (points.length < 2) return;
    const a = points[0], b = points[1];
    selfGestureMode = 'pinch';
    selfPinchStart = {
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      centerX: (a.x + b.x) / 2,
      centerY: (a.y + b.y) / 2,
      scale: selfVideoScale,
      x: selfVideoX,
      y: selfVideoY
    };
    selfDragStart = null;
    selfVideoBox?.classList.add('is-dragging');
  };

  const finishSelfGesture = () => {
    selfPointers.clear();
    selfGestureMode = null;
    selfDragStart = null;
    selfPinchStart = null;
    selfVideoBox?.classList.remove('is-dragging');
    clampSelfVideo();
    renderSelfVideoTransform();
  };

  const updateSelfGesture = () => {
    const points = getSelfPointerPoints();
    if (!points.length) return;
    if (points.length >= 2) {
      if (selfGestureMode !== 'pinch') beginSelfPinch();
      const a = points[0], b = points[1], g = selfPinchStart;
      if (!g) return;
      const distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const centerX = (a.x + b.x) / 2;
      const centerY = (a.y + b.y) / 2;
      selfVideoScale = Math.max(0.45, Math.min(3, g.scale * distance / g.distance));
      selfVideoX = g.x + centerX - g.centerX;
      selfVideoY = g.y + centerY - g.centerY;
    } else if (selfGestureMode === 'drag' && selfDragStart) {
      const p = points[0];
      selfVideoX = selfDragStart.baseX + p.x - selfDragStart.pointerX;
      selfVideoY = selfDragStart.baseY + p.y - selfDragStart.pointerY;
    }
    clampSelfVideo();
    renderSelfVideoTransform();
  };

  if (selfVideoBox) {
    const stage = getSelfVideoStage();
    selfVideoBox.style.setProperty('pointer-events', 'auto', 'important');
    selfVideoBox.style.setProperty('touch-action', 'none', 'important');
    selfVideoBox.style.setProperty('user-select', 'none', 'important');
    selfVideoBox.style.setProperty('-webkit-user-select', 'none', 'important');
    selfVideoBox.style.setProperty('-webkit-touch-callout', 'none', 'important');
    selfVideoBox.style.setProperty('-webkit-tap-highlight-color', 'transparent', 'important');
    localVideoCanvas?.style.setProperty('pointer-events', 'none', 'important');
    localVideo?.style.setProperty('pointer-events', 'none', 'important');
    stage?.style.setProperty('touch-action', 'none', 'important');

    const pointFromEvent = (event) => ({ x: event.clientX, y: event.clientY });
    const getTouchPoint = (touch) => ({ x: touch.clientX, y: touch.clientY });

    // Mouse/trackpad uses Pointer Events. Android touch uses a dedicated
    // native touch path with document-level move/end capture so the gesture
    // cannot stop when the floating camera itself moves under the finger.
    selfVideoBox.addEventListener('pointerdown', (event) => {
      if (!videoCall || videoCall.hidden || selfVideoBox.classList.contains('is-large')) return;
      if (event.pointerType === 'touch' || event.button !== 0) return;
      selfPointers.set(event.pointerId, pointFromEvent(event));
      try { selfVideoBox.setPointerCapture(event.pointerId); } catch {}
      event.preventDefault();
      event.stopPropagation();
      beginSelfDrag(getSelfPointerPoints()[0]);
    }, { passive: false });

    selfVideoBox.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch' || !selfPointers.has(event.pointerId)) return;
      selfPointers.set(event.pointerId, pointFromEvent(event));
      event.preventDefault();
      event.stopPropagation();
      updateSelfGesture();
    }, { passive: false });

    const finishSelfPointer = (event) => {
      if (event.pointerType === 'touch' || !selfPointers.has(event.pointerId)) return;
      selfPointers.delete(event.pointerId);
      try { selfVideoBox.releasePointerCapture(event.pointerId); } catch {}
      event.preventDefault();
      event.stopPropagation();
      finishSelfGesture();
    };

    selfVideoBox.addEventListener('pointerup', finishSelfPointer, { passive: false });
    selfVideoBox.addEventListener('pointercancel', finishSelfPointer, { passive: false });

    // Android/mobile direct touch path: the camera box owns drag and pinch.
    const handleDirectTouchStart = (event) => {
      if (!videoCall || videoCall.hidden || selfVideoBox.classList.contains('is-large')) return;
      if (!event.touches.length) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.touches.length >= 2) {
        selfPointers.clear();
        selfPointers.set(event.touches[0].identifier, getTouchPoint(event.touches[0]));
        selfPointers.set(event.touches[1].identifier, getTouchPoint(event.touches[1]));
        beginSelfPinch();
      } else {
        selfPointers.clear();
        selfPointers.set(event.touches[0].identifier, getTouchPoint(event.touches[0]));
        beginSelfDrag(getSelfPointerPoints()[0]);
      }
    };

    const handleDirectTouchMove = (event) => {
      if (!selfPointers.size) return;
      event.preventDefault();
      event.stopPropagation();
      selfPointers.clear();
      for (const touch of event.touches) {
        if (selfPointers.size < 2) selfPointers.set(touch.identifier, getTouchPoint(touch));
      }
      if (selfPointers.size >= 2 && selfGestureMode !== 'pinch') beginSelfPinch();
      updateSelfGesture();
    };

    const handleDirectTouchEnd = (event) => {
      if (!selfPointers.size) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.touches.length === 0) {
        finishSelfGesture();
        return;
      }
      selfPointers.clear();
      selfPointers.set(event.touches[0].identifier, getTouchPoint(event.touches[0]));
      selfGestureMode = 'drag';
      selfPinchStart = null;
      const p = getSelfPointerPoints()[0];
      selfDragStart = { pointerX: p.x, pointerY: p.y, baseX: selfVideoX, baseY: selfVideoY };
    };

    // Capture the whole gesture at document level so the box keeps moving even after it moves under the finger.
    selfVideoBox.addEventListener('touchstart', handleDirectTouchStart, { passive: false, capture: true });
    document.addEventListener('touchmove', handleDirectTouchMove, { passive: false, capture: true });
    document.addEventListener('touchend', handleDirectTouchEnd, { passive: false, capture: true });
    document.addEventListener('touchcancel', handleDirectTouchEnd, { passive: false, capture: true });

    selfVideoBox.addEventListener('wheel', (event) => {
      if (!videoCall || videoCall.hidden) return;
      event.preventDefault();
      event.stopPropagation();
      selfVideoScale = Math.max(0.45, Math.min(3, selfVideoScale * (event.deltaY < 0 ? 1.08 : 0.92)));
      clampSelfVideo();
      renderSelfVideoTransform();
    }, { passive: false });

    selfVideoBox.addEventListener('dragstart', (event) => event.preventDefault());
    window.addEventListener('resize', () => {
      if (!videoCall || videoCall.hidden) return;
      centerSelfVideo();
    }, { passive: true });

    const selfVideoStage = getSelfVideoStage();
    if (selfVideoStage && typeof ResizeObserver === 'function') {
      const selfVideoStageObserver = new ResizeObserver(() => {
        if (!videoCall || videoCall.hidden || selfVideoBox.classList.contains('is-dragging')) return;
        centerSelfVideo();
      });
      selfVideoStageObserver.observe(selfVideoStage);
    }

    requestAnimationFrame(() => {
      if (!centerSelfVideo()) requestAnimationFrame(() => centerSelfVideo());
    });
  }
  // Main Shayn API-key fields. Keys are persistent until the user explicitly
  // clears a field with the keyboard. Closing/reloading/visibility changes can
  // never erase a saved key.
  const mainServiceKeyMap = {
    openai: $('openaiApiKey'),
    realtime: $('realtimeApiKey'),
    github: $('githubApiKey'),
    telegram: $('telegramApiKey'),
    replicate: $('replicateApiKey'),
    livekitApiKey: $('livekitApiKey'),
    livekitApiSecret: $('livekitApiSecret')
  };

  const keyWasExplicitlyCleared = new WeakMap();

  function bindPersistentKeyField(name, el) {
    if (!el || el.dataset.shaynPersistentKeyBound) return;
    el.dataset.shaynPersistentKeyBound = '1';
    const storageKey = 'shayn.api.' + name;

    const restore = () => {
      try {
        const saved = localStorage.getItem(storageKey) || '';
        if (saved && !keyWasExplicitlyCleared.get(el) && !el.value.trim()) {
          el.value = saved;
        }
      } catch {}
    };

    restore();

    el.addEventListener('keydown', (event) => {
      if (event.key !== 'Backspace' && event.key !== 'Delete') return;
      const value = el.value || '';
      const start = typeof el.selectionStart === 'number' ? el.selectionStart : 0;
      const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : 0;
      if (value && ((start === 0 && end === value.length) ||
          (event.key === 'Backspace' && start === 0 && end === 0 && value.length === 1) ||
          (event.key === 'Delete' && start === value.length && end === value.length && value.length === 1))) {
        keyWasExplicitlyCleared.set(el, true);
        try { localStorage.removeItem(storageKey); } catch {}
      }
    });

    el.addEventListener('input', () => {
      try {
        const value = (el.value || '').trim();
        if (value) {
          keyWasExplicitlyCleared.set(el, false);
          localStorage.setItem(storageKey, value);
        } else if (keyWasExplicitlyCleared.get(el)) {
          localStorage.removeItem(storageKey);
        } else {
          restore();
        }
      } catch {}
    });

    el.addEventListener('paste', () => {
      setTimeout(() => {
        keyWasExplicitlyCleared.set(el, false);
        const value = (el.value || '').trim();
        if (value) {
          try { localStorage.setItem(storageKey, value); } catch {}
        }
      }, 0);
    });

    el.addEventListener('blur', restore);
    el.addEventListener('change', restore);
  }

  Object.entries(mainServiceKeyMap).forEach(([name, el]) => bindPersistentKeyField(name, el));

  // LiveKit credentials get an additional IndexedDB backup so they survive
  // normal app exits/reloads even if localStorage is temporarily unavailable.
  const LIVEKIT_KEY_DB = 'shayn-livekit-credentials';
  const LIVEKIT_KEY_STORE = 'keys';
  const livekitInputs = {
    apiKey: $('livekitApiKey'),
    apiSecret: $('livekitApiSecret')
  };
  const openLiveKitKeyDb = (mode = 'readonly') => new Promise((resolve, reject) => {
    try {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const request = indexedDB.open(LIVEKIT_KEY_DB, 1);
      request.onupgradeneeded = () => {
        try {
          if (!request.result.objectStoreNames.contains(LIVEKIT_KEY_STORE)) {
            request.result.createObjectStore(LIVEKIT_KEY_STORE);
          }
        } catch {}
      };
      request.onsuccess = () => {
        try {
          const db = request.result;
          const tx = db.transaction(LIVEKIT_KEY_STORE, mode);
          resolve({ db, store: tx.objectStore(LIVEKIT_KEY_STORE) });
        } catch (error) { reject(error); }
      };
      request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
    } catch (error) { reject(error); }
  });

  const backupLiveKitKeys = () => {
    Object.entries(livekitInputs).forEach(([name, el]) => {
      if (!el) return;
      const value = (el.value || '').trim();
      if (!value) return;
      try { localStorage.setItem('shayn.api.livekit' + (name === 'apiKey' ? 'ApiKey' : 'ApiSecret'), value); } catch {}
      try {
        openLiveKitKeyDb('readwrite').then(({store}) => store.put(value, name)).catch(() => {});
      } catch {}
    });
  };

  const restoreLiveKitKeys = () => {
    Object.entries(livekitInputs).forEach(([name, el]) => {
      if (!el || el.value.trim()) return;
      let saved = '';
      try {
        saved = localStorage.getItem('shayn.api.livekit' + (name === 'apiKey' ? 'ApiKey' : 'ApiSecret')) || '';
      } catch {}
      if (saved) {
        el.value = saved;
        return;
      }
      try {
        openLiveKitKeyDb('readonly').then(({store}) => new Promise((resolve, reject) => {
          const request = store.get(name);
          request.onsuccess = () => resolve(request.result || '');
          request.onerror = () => reject(request.error);
        })).then(value => {
          if (value && !el.value.trim()) {
            el.value = String(value);
            try { localStorage.setItem('shayn.api.livekit' + (name === 'apiKey' ? 'ApiKey' : 'ApiSecret'), String(value)); } catch {}
          }
        }).catch(() => {});
      } catch {}
    });
  };

  Object.values(livekitInputs).forEach(el => {
    el?.addEventListener('input', backupLiveKitKeys);
    el?.addEventListener('paste', () => setTimeout(backupLiveKitKeys, 0));
    el?.addEventListener('change', backupLiveKitKeys);
    el?.addEventListener('blur', backupLiveKitKeys);
  });
  window.addEventListener('pagehide', backupLiveKitKeys);
  window.addEventListener('beforeunload', backupLiveKitKeys);
  window.addEventListener('pageshow', restoreLiveKitKeys);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') backupLiveKitKeys();
  });
  restoreLiveKitKeys();

  // Restore every saved credential whenever Settings is reopened or logout completes.
  // Stored credentials are never cleared by logout; only explicit keyboard deletion can remove them.
  const restoreAllPersistentKeys = () => {
    try {
      Object.entries(mainServiceKeyMap).forEach(([name, el]) => {
        if (!el || keyWasExplicitlyCleared.get(el)) return;
        const saved = localStorage.getItem('shayn.api.' + name) || '';
        if (saved) el.value = saved;
      });
      if (apiKeyInput && apiKeyInput.dataset.shaynExplicitlyCleared !== '1') {
        const savedGroq = localStorage.getItem('shayn.api.groq') || localStorage.getItem(API_KEY) || '';
        if (savedGroq) {
          apiKeyInput.value = savedGroq;
          window.GROQ_API_KEY = savedGroq;
        }
      }
      restoreTavilyKey?.();
    } catch {}
  };

  const persistMainServiceKeys = () => {
    Object.entries(mainServiceKeyMap).forEach(([name, el]) => {
      if (!el) return;
      try {
        const value = (el.value || '').trim();
        if (value) localStorage.setItem('shayn.api.' + name, value);
        else if (!keyWasExplicitlyCleared.get(el)) {
          const saved = localStorage.getItem('shayn.api.' + name) || '';
          if (saved) el.value = saved;
        }
      } catch {}
    });
    backupLiveKitKeys();
  };
  window.addEventListener('pagehide', persistMainServiceKeys);
  window.addEventListener('beforeunload', persistMainServiceKeys);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persistMainServiceKeys();
  });

  // Centralized Luna/Shayn service-key storage. Keys are local to this device.
  const serviceKeyMap = {
    search: $('searchApiKey'),
    tavily: $('tavilyApiKey'),
    image: $('imageApiKey'),
    realtime: $('realtimeApiKey'),
    communication: $('communicationApiKey'),
    shopping: $('shoppingApiKey'),
    travel: $('travelApiKey'),
    finance: $('financeApiKey'),
    iot: $('iotApiKey')
  };
  Object.entries(serviceKeyMap).forEach(([name, el]) => {
    // Tavily has its own dedicated persistence path below; do not let the
    // generic service-key loader overwrite it during app startup.
    if (el && name !== 'tavily') el.value = localStorage.getItem('shayn.api.' + name) || '';
  });
  // Save the main service keys from Settings.
  const saveMainServiceKeys = () => {
    persistMainServiceKeys();
    setNote('کلیدهای اصلی شاین ذخیره شدند.');
  };
  $('saveMainServiceKeys')?.addEventListener('click', saveMainServiceKeys);

  // Tavily key: save immediately on every edit/paste/blur and restore on page return.
  const tavilyKeyInput = $('tavilyApiKey');
  const TAVILY_DB = 'shayn-settings-db';
  const TAVILY_STORE = 'keys';

  const tavilyIndexedDb = (mode = 'readonly') => new Promise((resolve, reject) => {
    try {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const request = indexedDB.open(TAVILY_DB, 1);
      request.onupgradeneeded = () => {
        try {
          if (!request.result.objectStoreNames.contains(TAVILY_STORE)) request.result.createObjectStore(TAVILY_STORE);
        } catch {}
      };
      request.onsuccess = () => {
        try {
          const db = request.result;
          const tx = db.transaction(TAVILY_STORE, mode);
          resolve({ db, store: tx.objectStore(TAVILY_STORE), tx });
        } catch (error) { reject(error); }
      };
      request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
    } catch (error) { reject(error); }
  });

  const saveTavilyKey = () => {
    if (!tavilyKeyInput) return;
    const value = (tavilyKeyInput.value || '').trim();
    if (!value) {
      try {
        const saved = localStorage.getItem('shayn.api.tavily') || '';
        if (saved && !tavilyKeyInput.dataset.shaynExplicitlyCleared) tavilyKeyInput.value = saved;
      } catch {}
      return;
    }
    try { localStorage.setItem('shayn.api.tavily', value); } catch {}
    try { document.cookie = 'shayn_api_tavily=' + encodeURIComponent(value) + '; Max-Age=31536000; Path=/; SameSite=Lax'; } catch {}
    try {
      tavilyIndexedDb('readwrite').then(({store}) => {
        store.put(value, 'tavily');
      }).catch(() => {});
    } catch {}
  };

  const restoreTavilyKey = () => {
    if (!tavilyKeyInput || tavilyKeyInput.dataset.shaynExplicitlyCleared === '1') return;
    let value = '';
    try { value = localStorage.getItem('shayn.api.tavily') || ''; } catch {}
    if (!value) {
      try {
        const match = document.cookie.match(/(?:^|; )shayn_api_tavily=([^;]*)/);
        if (match) value = decodeURIComponent(match[1]);
      } catch {}
    }
    if (value) tavilyKeyInput.value = value;
    // IndexedDB is the final persistent fallback if browser storage is restricted.
    if (!value) {
      try {
        tavilyIndexedDb('readonly').then(({store}) => new Promise((resolve, reject) => {
          const request = store.get('tavily');
          request.onsuccess = () => resolve(request.result || '');
          request.onerror = () => reject(request.error);
        })).then(saved => {
          if (saved && !tavilyKeyInput.value.trim()) {
            tavilyKeyInput.value = String(saved);
            try { localStorage.setItem('shayn.api.tavily', String(saved)); } catch {}
          }
        }).catch(() => {});
      } catch {}
    }
  };
  tavilyKeyInput?.addEventListener('keydown', (event) => {
    if (!tavilyKeyInput.value || (event.key !== 'Backspace' && event.key !== 'Delete')) return;
    const start = typeof tavilyKeyInput.selectionStart === 'number' ? tavilyKeyInput.selectionStart : 0;
    const end = typeof tavilyKeyInput.selectionEnd === 'number' ? tavilyKeyInput.selectionEnd : 0;
    if ((start === 0 && end === tavilyKeyInput.value.length) ||
        (event.key === 'Backspace' && start === 0 && end === 0 && tavilyKeyInput.value.length === 1) ||
        (event.key === 'Delete' && start === tavilyKeyInput.value.length && end === tavilyKeyInput.value.length && tavilyKeyInput.value.length === 1)) {
      tavilyKeyInput.dataset.shaynExplicitlyCleared = '1';
      try { localStorage.removeItem('shayn.api.tavily'); } catch {}
    }
  });
  tavilyKeyInput?.addEventListener('input', saveTavilyKey);
  tavilyKeyInput?.addEventListener('paste', () => {
    tavilyKeyInput.dataset.shaynExplicitlyCleared = '0';
    setTimeout(saveTavilyKey, 0);
  });
  tavilyKeyInput?.addEventListener('change', saveTavilyKey);
  tavilyKeyInput?.addEventListener('blur', saveTavilyKey);
  window.addEventListener('pagehide', saveTavilyKey);
  window.addEventListener('beforeunload', saveTavilyKey);
  window.addEventListener('pageshow', restoreTavilyKey);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveTavilyKey();
  });
  restoreTavilyKey();

  $('saveServiceKeys')?.addEventListener('click', () => {
    Object.entries(serviceKeyMap).forEach(([name, el]) => {
      if (el) localStorage.setItem('shayn.api.' + name, (el.value || '').trim());
    });
    saveTavilyKey();
    setNote('کلیدهای سرویس‌های شاین ذخیره شدند.');
  });

  // Persist settings drafts so closing/reloading the app never loses unsaved changes.
  const persistSettingsDrafts = () => {
    try {
      if (apiKeyInput) {
        const groqDraft = (apiKeyInput.value || '').trim();
        if (groqDraft && groqDraft.startsWith('gsk_')) {
          localStorage.setItem(API_KEY, groqDraft);
          localStorage.setItem('shayn.api.groq', groqDraft);
          window.GROQ_API_KEY = groqDraft;
        }
      }
      Object.entries(serviceKeyMap).forEach(([name, el]) => {
        // Never erase a saved key just because a field is temporarily empty.
        // Explicit keyboard deletion is handled by the field's own keydown path.
        if (!el || name === 'tavily') return;
        const value = (el.value || '').trim();
        if (value) localStorage.setItem('shayn.api.' + name, value);
        else {
          const saved = localStorage.getItem('shayn.api.' + name) || '';
          if (saved && el.dataset.shaynExplicitlyCleared !== '1') el.value = saved;
        }
      });
    } catch (error) {
      console.warn('Could not persist Shayn settings drafts:', error);
    }
  };

  Object.entries(serviceKeyMap).forEach(([name, el]) => {
    if (name === 'tavily' || !el) return;
    el.addEventListener('keydown', (event) => {
      if (!el.value || (event.key !== 'Backspace' && event.key !== 'Delete')) return;
      const start = typeof el.selectionStart === 'number' ? el.selectionStart : 0;
      const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : 0;
      if ((start === 0 && end === el.value.length) ||
          (event.key === 'Backspace' && start === 0 && end === 0 && el.value.length === 1) ||
          (event.key === 'Delete' && start === el.value.length && end === el.value.length && el.value.length === 1)) {
        el.dataset.shaynExplicitlyCleared = '1';
        try { localStorage.removeItem('shayn.api.' + name); } catch {}
      }
    });
    el.addEventListener('input', () => {
      try {
        const value = (el.value || '').trim();
        if (value) {
          el.dataset.shaynExplicitlyCleared = '0';
          localStorage.setItem('shayn.api.' + name, value);
        } else if (el.dataset.shaynExplicitlyCleared !== '1') {
          const saved = localStorage.getItem('shayn.api.' + name) || '';
          if (saved) el.value = saved;
        }
      } catch {}
    });
  });
  apiKeyInput?.addEventListener('input', () => {
    const value = (apiKeyInput.value || '').trim();
    if (value.startsWith('gsk_')) {
      try {
        localStorage.setItem(API_KEY, value);
        localStorage.setItem('shayn.api.groq', value);
        window.GROQ_API_KEY = value;
      } catch {}
    } else if (!value) {
      try {
        const saved = localStorage.getItem('shayn.api.groq') || localStorage.getItem(API_KEY) || '';
        if (saved) apiKeyInput.value = saved;
      } catch {}
    }
  });
  window.addEventListener('pagehide', persistSettingsDrafts);
  window.addEventListener('beforeunload', persistSettingsDrafts);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persistSettingsDrafts();
  });

  // Local-app logout: clear the local session/chat state without touching the GitHub project.
  const logoutShayn = () => {
    // Logout must never discard any API credential. Persist every key first,
    // including values currently being edited, before changing session state.
    try { persistMainServiceKeys(); } catch {}
    try { saveTavilyKey(); } catch {}
    try { restoreAllPersistentKeys(); } catch {}
    try {
      if (apiKeyInput) {
        const groqValue = (apiKeyInput.value || '').trim();
        if (groqValue) {
          localStorage.setItem(API_KEY, groqValue);
          localStorage.setItem('shayn.api.groq', groqValue);
          window.GROQ_API_KEY = groqValue;
        }
      }
    } catch {}
    try {
      const currentTavily = (tavilyKeyInput?.value || '').trim();
      if (currentTavily) localStorage.setItem('shayn.api.tavily', currentTavily);
    } catch {}
    // Logging out must not erase conversations. Keep the history so the same
    // device can show the chats again after Shayn is opened/logged in.
    try {
      localStorage.removeItem('shayn.power');
      localStorage.removeItem('shayn.active_session');
      saveHistory();
    } catch {}
    history = [];
    pendingImage = null;
    if (activeRequestController) {
      try { activeRequestController.abort(); } catch {}
      activeRequestController = null;
    }
    sending = false;
    shaynPoweredOn = false;
    if (input) { input.value = ''; input.disabled = true; }
    if (messagesEl) {
      messagesEl.querySelectorAll('.msg').forEach(el => el.remove());
      if (welcome) {
        welcome.hidden = false;
        messagesEl.appendChild(welcome);
      }
    }
    restoreAllPersistentKeys();
    closeSidebar();
    updateSendButton();
    applyPowerState();
    setNote('از شاین خارج شدی. برای شروع دوباره، شاین را روشن کن.');
  };
  window.shaynLogout = logoutShayn;
  $('logoutBtn')?.addEventListener('click', logoutShayn);
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('#logoutBtn');
    if (!trigger) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    logoutShayn();
  }, true);

  $('clearHistory')?.addEventListener('click', () => {
    history = [];
    saveHistory();
    messagesEl.querySelectorAll('.msg').forEach(el => el.remove());
    if (welcome) welcome.hidden = false;
    closeSettings();
  });

  const startNewChat = () => {
    history = [];
    saveHistory();
    messagesEl.querySelectorAll('.msg').forEach(el => el.remove());
    if (welcome) welcome.hidden = false;
    $('topbarTitle') && ($('topbarTitle').textContent = 'گفتگوی جدید');
  };
  $('newChatBtn')?.addEventListener('click', () => { startNewChat(); closeSidebar(); });
  $('newChatBtnTop')?.addEventListener('click', startNewChat);
  document.querySelectorAll('[data-prompt]').forEach(button => {
    button.addEventListener('click', () => {
      input.value = button.dataset.prompt || '';
      updateSendButton();
      input.focus();
    });
  });

  // Close any open window when the user taps an empty area outside that window.
  // Only the empty/background area closes it; controls and window content stay untouched.
  document.addEventListener('pointerdown', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const mission = $('missionPanel');
    if (mission && !mission.hidden && target === mission) {
      window.shaynCloseMissionPanel?.();
      if (!window.shaynCloseMissionPanel) mission.hidden = true;
      return;
    }

    const video = $('videoCall');
    if (video && !video.hidden && target === video) {
      stopVideoCall?.();
      window.shaynDirectCloseVideo?.();
      return;
    }

    const settings = $('settingsDrawer');
    if (settings && !settings.hidden && target === settings) {
      closeSettings?.();
      return;
    }

    const sidebar = $('sidebar');
    if (sidebar?.classList.contains('open') && !sidebar.contains(target)) {
      closeSidebar?.();
      return;
    }

    const popup = $('composerPopup');
    if (popup && !popup.hidden && !popup.contains(target)) {
      popup.hidden = true;
      popup.setAttribute('aria-hidden', 'true');
      $('composerPlus')?.setAttribute('aria-expanded', 'false');
      if ($('composerPlus')) $('composerPlus').textContent = '+';
      return;
    }

    const tools = $('composerTools');
    if (tools && !tools.hidden && getComputedStyle(tools).display !== 'none' && !tools.contains(target)) {
      tools.hidden = true;
      tools.setAttribute('aria-hidden', 'true');
      return;
    }
  }, true);

  // Android hardware back: keep the current Shayn page alive and close exactly one open layer.
  (() => {
    let handlingBack = false;
    const BASE_ENTRIES = 30;

    const getOpenLayers = () => {
      const layers = [];
      const mission = $('missionPanel');
      if (mission && !mission.hidden && (mission.classList.contains('is-open') || getComputedStyle(mission).display !== 'none')) layers.push('mission');
      if (videoCall && !videoCall.hidden && (videoCall.classList.contains('open') || getComputedStyle(videoCall).display !== 'none')) layers.push('video');
      if (settingsDrawer && !settingsDrawer.hidden && (settingsDrawer.classList.contains('open') || getComputedStyle(settingsDrawer).display !== 'none')) layers.push('settings');
      if (sidebar?.classList.contains('open')) layers.push('sidebar');
      const popup = $('composerPopup');
      if (popup && !popup.hidden) layers.push('composerPopup');
      const tools = $('composerTools');
      if (tools && !tools.hidden && getComputedStyle(tools).display !== 'none') layers.push('composerTools');
      return layers;
    };

    const closeLayer = (layer) => {
      if (layer === 'mission') { window.shaynCloseMissionPanel?.(); return true; }
      if (layer === 'video') { stopVideoCall?.(); window.shaynDirectCloseVideo?.(); return true; }
      if (layer === 'settings') { closeSettings?.(); return true; }
      if (layer === 'sidebar') { closeSidebar?.(); return true; }
      if (layer === 'composerPopup') {
        const popup = $('composerPopup');
        popup.hidden = true;
        popup.setAttribute('aria-hidden', 'true');
        $('composerPlus')?.setAttribute('aria-expanded', 'false');
        if ($('composerPlus')) $('composerPlus').textContent = '+';
        popup.style.setProperty('pointer-events', 'none', 'important');
        return true;
      }
      if (layer === 'composerTools') {
        const tools = $('composerTools');
        tools.hidden = true;
        tools.style.display = 'none';
        $('composerPlus')?.setAttribute('aria-expanded', 'false');
        return true;
      }
      return false;
    };

    const keepAlive = () => {
      try { history.pushState({ shaynBack: true }, ''); } catch {}
    };

    try {
      history.replaceState({ shaynBack: true, shaynBase: true }, '');
      for (let i = 0; i < BASE_ENTRIES; i++) keepAlive();
    } catch {}

    const handleBack = () => {
      if (handlingBack) return;
      handlingBack = true;
      const open = getOpenLayers();
      if (open.length) closeLayer(open[open.length - 1]);
      // Always restore a history entry so the next Android Back press stays in Shayn.
      keepAlive();
      handlingBack = false;
    };

    window.addEventListener('popstate', handleBack, true);

    if (window.navigation?.addEventListener) {
      window.navigation.addEventListener('navigate', (event) => {
        if (handlingBack || event.navigationType !== 'traverse') return;
        const open = getOpenLayers();
        try {
          event.intercept({
            handler: async () => {
              handlingBack = true;
              if (open.length) closeLayer(open[open.length - 1]);
              keepAlive();
              handlingBack = false;
            }
          });
        } catch {}
      });
    }

    window.addEventListener('beforeunload', () => {});
  })();

  // Startup interaction watchdog: clear stale overlay states and verify core controls exist.
  (() => {
    const coreIds = ['menuBtn','newChatBtn','newChatBtnTop','settingsBtn','logoutBtn','powerToggle','sendBtn'];
    const missing = coreIds.filter(id => !$(id));
    if (missing.length) console.warn('[Shayn] Missing controls:', missing);
    // Closed overlays must not intercept taps; open controls explicitly restore pointer events.
    document.querySelectorAll('.sidebar:not(.open)').forEach(el => { el.style.pointerEvents = 'none'; });
    if (sidebar?.classList.contains('open')) sidebar.style.pointerEvents = 'auto';
    document.querySelectorAll('.settings-drawer[hidden], .video-call[hidden], .scrim[hidden]').forEach(el => {
      el.style.pointerEvents = 'none';
    });
    if (shaynPoweredOn && input) input.disabled = false;
  })();

  if (shaynPoweredOn) restoreHistory();
  applyLanguage(shaynLanguage, false);
  applyPowerState();
  updateSendButton();
  // Mark the main runtime as ready before emergencyBoot's fallback timer can run.
  // This prevents a second send handler from being attached to the same button.
  window.__shaynAppReady = true;
  setNote(getApiKey() ? DEFAULT_NOTE : 'برای استفاده از چت، کلید API Groq را در تنظیمات وارد کنید.');
})();
