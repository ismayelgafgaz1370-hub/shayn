// Shayn chat runtime — lightweight, dependency-free browser module.
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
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

  // Use the browser's visual viewport as the source of truth on mobile.
  // Keep the app fitted to it at all times; keyboard detection only adjusts spacing.
  (() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let raf = 0;
    const syncViewport = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const height = Math.max(1, Math.round(viewport.height));
        const top = Math.max(0, Math.round(viewport.offsetTop || 0));
        const layoutHeight = Math.max(
          document.documentElement.clientHeight || 0,
          window.innerHeight || 0
        );
        const keyboardOpen = layoutHeight - (height + top) > 90;
        const root = document.documentElement;
        root.style.setProperty('--shayn-viewport-height', height + 'px');
        root.style.setProperty('--shayn-viewport-top', top + 'px');
        root.classList.add('visual-viewport-ready');
        root.classList.toggle('keyboard-open', keyboardOpen);
      });
    };
    viewport.addEventListener('resize', syncViewport, { passive: true });
    viewport.addEventListener('scroll', syncViewport, { passive: true });
    window.addEventListener('resize', syncViewport, { passive: true });
    window.addEventListener('orientationchange', syncViewport, { passive: true });
    syncViewport();
  })();


  function setNote(message, isError = false) {
    if (!composerNote) return;
    composerNote.textContent = message;
    composerNote.style.color = isError ? '#ef4444' : '';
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
    messagesEl.scrollTop = messagesEl.scrollHeight;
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
    messagesEl.scrollTop = messagesEl.scrollHeight;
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
    messagesEl.scrollTop = messagesEl.scrollHeight;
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
    history = [];
    try { localStorage.removeItem(HISTORY_KEY); } catch {}
    pendingImage = null;
    if (typeof stopLiveVoice === 'function') stopLiveVoice();
    if (input) { input.value = ''; input.style.height = ''; }
    if (messagesEl) {
      messagesEl.querySelectorAll('.msg').forEach(el => el.remove());
      if (welcome) { welcome.hidden = false; messagesEl.appendChild(welcome); }
    }
    updateSendButton();
    setNote('شاین خاموش است؛ تمام اجرا و گفت‌وگوی فعال متوقف و پاک شد.');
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

  async function sendMessage() {
    const text = input.value.trim();
    if ((!text && !pendingImage) || sending || !shaynPoweredOn) return;
    const requestEpoch = powerEpoch;
    const imageToSend = pendingImage;
    const looksLikeAction = (v) => /(?:بخر|بخرش|خرید|خریدش|رزرو|رزروش|ثبت کن|انجام بده|انجامش بده|پیدا کن|مقایسه کن|سفارش بده|در بیار|درآر|درآور|جستجو کن|جست‌وجو کن|قیمت|هتل|hotel|اقامتگاه|book|buy|purchase|order|reserve|checkout|search)/i.test(String(v||''));
    const wantsImage = !!text && /(?:عکس|تصویر|پوستر|لوگو|آواتار|image|picture|photo|poster|logo|avatar).*(?:بساز|بسازش|ایجاد کن|تولید کن|درست کن|بده|بفرست|ارسال کن|generate|create|make|draw|give|send)|(?:بساز|تولید کن|ایجاد کن|درست کن|draw|generate|create|make).*(?:عکس|تصویر|image|picture|photo)/i.test(text) && !imageToSend;
    const isActionMission = !!text && looksLikeAction(text) && !imageToSend;
    if ((isActionMission || wantsImage) && window.shaynAgentBridgeReady) {
      if(welcome) welcome.hidden=true;
      renderMessage(text,'user'); input.value=''; pendingImage=null; input.style.height='';
      sending=true; updateSendButton(); setNote('شاین مأموریت را تشخیص داد و در حال اجرای مسیر عامل است…');
      const pendingAction=renderMessage('در حال اجرای مأموریت…','assistant',false); pendingAction.classList.add('is-pending');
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
      }finally{sending=false;activeRequestController=null;updateSendButton();input.focus();}
      return;
    }
    const apiKey = getApiKey();
    if (!apiKey) {
      setNote('ابتدا کلید معتبر Groq را از بخش تنظیمات وارد و ذخیره کنید.', true);
      return;
    }
    if (imageToSend) {
      if (imageToSend.size > 20 * 1024 * 1024) {
        setNote('حجم تصویر باید کمتر از 20 مگابایت باشد.', true);
        return;
      }
      renderImageMessage(imageToSend, 'user');
      document.getElementById('pendingImagePreview')?.remove();
    }
    if (text) renderMessage(text, 'user');
    input.value = '';
    pendingImage = null;
    input.focus();

    // Build a valid Groq message list. Images are sent as base64 data URLs
    // to the vision-capable Qwen model; text-only chat keeps the normal model.
    let currentUserContent = text.trim();
    if (imageToSend) {
      const dataUrl = await fileToDataUrl(imageToSend);
      currentUserContent = [
        { type: 'text', text: text.trim() || 'این تصویر را بررسی کن و توضیح بده.' },
        { type: 'image_url', image_url: { url: dataUrl } }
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
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal: (activeRequestController = new AbortController()).signal,
        headers: {
          'Authorization': 'Bearer ' + apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: imageToSend ? 'qwen/qwen3.8-27b' : 'openai/gpt-oss-120b',
          messages: apiMessages,
          temperature: imageToSend ? 0.7 : 0.7,
          max_completion_tokens: 1200
        })
      });
      if (requestEpoch !== powerEpoch || !shaynPoweredOn) return;
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = data.error?.message || ('HTTP ' + response.status);
        throw new Error(detail);
      }
      const answer = cleanAssistantText(data.choices?.[0]?.message?.content?.trim());
      if (!answer) throw new Error('پاسخ معتبری از سرویس دریافت نشد.');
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
      input.focus();
    }
  }

  if (sendBtn && input && messagesEl) {
    sendBtn.addEventListener('pointerdown', event => {
      event.preventDefault();
      input.focus();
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

  const saveKeyBtn = $('saveGroqKey');
  if (saveKeyBtn && apiKeyInput) {
    saveKeyBtn.addEventListener('click', () => {
      const key = apiKeyInput.value.trim();
      if (!key) return setNote('کلید API را وارد کنید.', true);
      if (!key.startsWith('gsk_')) return setNote('فرمت کلید Groq معتبر نیست؛ باید با gsk_ شروع شود.', true);
      localStorage.setItem(API_KEY, key);
      localStorage.setItem('shayn.api.groq', key);
      window.GROQ_API_KEY = key;
      apiKeyInput.value = '';
      setNote('کلید API با موفقیت ذخیره شد.');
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
    tr: { dir:'ltr', name:'Türkçe', title:'Shayn', welcome:'Merhaba, ben Shayn', sub:'Başlamak için bir komut veya soru yaz.', placeholder:'Mesajını yaz…', newChat:'＋ Yeni sohbet', conversations:'Sohbetler', settings:'⚙️ Ayarlar', logout:'Çıkış yap', menu:'Menü', tools:'Araçlar', send:'Gönder', language:'Dil', languageHint:'Shayn arayüzü ve yanıt dili', note:'Sohbeti kullanmak için Ayarlar bölümüne Groq API anahtarını gir.',fontSize:'Metin boyutu',fontHint:'Mesaj boyutu',darkMode:'Karanlık mod',appearance:'Görünüm',groqKey:'Groq anahtarı',groqHint:'Yalnızca bu cihazda saklanır.',serviceKeys:'Servis anahtarları',serviceKeysHint:'Gerekirse daha sonra tamamlanır.',clearHistory:'Sohbet geçmişini temizle' }
  };
  let shaynLanguage = localStorage.getItem('shayn.language') || 'fa';
  const languageSelect = $('languageSelect');
  const languageToggle = $('languageToggle');
  const applyLanguage = (lang, persist = true) => {
    shaynLanguage = SHAYN_LANGS[lang] ? lang : 'fa';
    const t = SHAYN_LANGS[shaynLanguage];
    document.documentElement.lang = shaynLanguage;
    document.documentElement.dir = t.dir;
    if (languageSelect) languageSelect.value = shaynLanguage;
    if (languageToggle) languageToggle.textContent = t.name;
    if (languageToggle) languageToggle.setAttribute('aria-label', 'تغییر زبان: ' + t.name);
    if (persist) localStorage.setItem('shayn.language', shaynLanguage);
    const setText = (id, value) => { const el = $(id); if (el) el.textContent = value; };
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
    setText('clearHistory', t.clearHistory || 'پاک کردن تاریخچه گفتگو');
    setText('languageHint', t.languageHint);
    setText('newChatBtn', t.newChat);
    setText('settingsBtn', t.settings);
    setText('logoutBtn', t.logout);
    const welcomeTitle = document.querySelector('.welcome__title'); if (welcomeTitle) welcomeTitle.textContent = t.welcome;
    const welcomeSub = document.querySelector('.welcome__sub'); if (welcomeSub) welcomeSub.textContent = t.sub;
    if (input) input.placeholder = t.placeholder;
    if (composerNote && !sending) composerNote.textContent = getApiKey() ? DEFAULT_NOTE : t.note;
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
        tr:['Merhaba','Kendini tanıt','Neler yapabilirsin?']
      };
      button.textContent = prompts[shaynLanguage][i];
      button.dataset.prompt = prompts[shaynLanguage][i];
    });
  };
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
    const order = ['fa','en','de','fr','zh','ar','tr'];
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
    powerToggle.title = shaynPoweredOn ? 'خاموش کردن شاین' : 'روشن کردن شاین';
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

      // Power OFF means a complete chat reset: remove every saved chat/history key.
      try {
        Object.keys(localStorage).forEach((key) => {
          if (
            key === HISTORY_KEY ||
            key === 'shayn.chat_history' ||
            key.startsWith('shayn.chat_') ||
            key.startsWith('shayn.history_')
          ) localStorage.removeItem(key);
        });
      } catch {}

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
        if (welcome) {
          welcome.hidden = false;
          messagesEl.appendChild(welcome);
        }
      }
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
  // Handle settings from the document capture phase so sidebar/scrim handlers cannot swallow the tap.
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('#settingsBtn');
    if (!trigger || !settingsDrawer) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    closeSidebar();
    if (settingsDrawer.parentElement !== document.body) {
      document.body.appendChild(settingsDrawer);
    }
    settingsDrawer.hidden = false;
    settingsDrawer.style.display = 'flex';
    settingsDrawer.style.visibility = 'visible';
    settingsDrawer.style.transform = 'translateX(0)';
    settingsDrawer.style.position = 'fixed';
    settingsDrawer.style.inset = '0 0 0 auto';
    settingsDrawer.style.zIndex = '99999';
    settingsDrawer.classList.add('open');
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
  let localScale = 1;

  function applyVideoLayout() {
    if (!localVideo || !remoteVideo || !selfVideoBox) return;
    if (localIsLarge) {
      selfVideoBox.classList.add('is-large');
      selfVideoBox.classList.remove('is-small');
      selfVideoBox.style.transform = '';
      localVideo.classList.remove('is-small');
      remoteVideo.classList.add('is-small');
      remoteVideo.classList.remove('is-large');
    } else {
      selfVideoBox.classList.remove('is-large');
      selfVideoBox.classList.add('is-small');
      selfVideoBox.style.transform = 'scale(' + localScale + ')';
      remoteVideo.classList.remove('is-small');
      remoteVideo.classList.add('is-large');
    }
  }

  // Live voice conversation: use browser speech recognition when available,
  // with a MediaRecorder + Groq Whisper fallback for mobile browsers that do
  // not expose SpeechRecognition.
  let liveVoice = false;
  let liveRecognition = null;
  let liveRestartTimer = 0;
  let liveSpeaking = false;
  let liveRecorder = null;
  let liveRecorderTimer = 0;
  let liveRecorderBusy = false;
  let liveSessionId = 0;

  const liveVoiceLang = () => ({fa:'fa-IR',en:'en-US',de:'de-DE',fr:'fr-FR',zh:'zh-CN',ar:'ar-SA',tr:'tr-TR'})[shaynLanguage] || 'fa-IR';
  const liveWhisperLang = () => ({fa:'fa',en:'en',de:'de',fr:'fr',zh:'zh',ar:'ar',tr:'tr'})[shaynLanguage] || 'fa';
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

  let liveAudio = null;
  let liveAudioUrls = [];

  const speakLiveAnswer = (text) => {
    if (!liveVoice || !text) return;
    if (liveAudio) {
      try { liveAudio.pause(); } catch {}
      liveAudio = null;
    }
    liveAudioUrls.forEach(url => URL.revokeObjectURL(url));
    liveAudioUrls = [];

    // Use Google TTS for the selected Shayn language instead of Android's
    // default speech voice, which can incorrectly speak Persian as English.
    const ttsLang = ({fa:'fa',en:'en',de:'de',fr:'fr',zh:'zh-CN',ar:'ar',tr:'tr'})[shaynLanguage] || 'fa';
    const parts = String(text).match(/.{1,180}(?:\s|$)/g) || [String(text)];
    let index = 0;

    const playNext = () => {
      if (!liveVoice || index >= parts.length) {
        liveSpeaking = false;
        avatarFemale?.classList.remove('is-speaking');
        avatarMale?.classList.remove('is-speaking');
        if (avatarStatus && avatarMode) avatarStatus.textContent = 'گوش می‌دهم…';
        if (liveVoice && !liveRecorder) startLiveListening();
        return;
      }

      const q = encodeURIComponent(parts[index++].trim());
      const url = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + encodeURIComponent(ttsLang) + '&q=' + q;
      liveAudioUrls.push(url);
      const audio = new Audio(url);
      liveAudio = audio;
      liveSpeaking = true;
      avatarFemale?.classList.toggle('is-speaking', selectedAvatar === 'female');
      avatarMale?.classList.toggle('is-speaking', selectedAvatar === 'male');
      if (avatarStatus && avatarMode) avatarStatus.textContent = 'شاین در حال صحبت است…';

      audio.onended = playNext;
      audio.onerror = () => {
        liveSpeaking = false;
        avatarFemale?.classList.remove('is-speaking');
        avatarMale?.classList.remove('is-speaking');
        if (avatarStatus && avatarMode) avatarStatus.textContent = 'گوش می‌دهم…';
        setNote('پخش صدای زبان انتخاب‌شده ناموفق بود. اتصال اینترنت را بررسی کنید.', true);
        if (liveVoice && !liveRecorder) startLiveListening();
      };
      audio.play().catch(() => {
        audio.onerror?.();
      });
    };

    playNext();
  };

  const stopLiveRecorder = () => {
    clearTimeout(liveRecorderTimer);
    liveRecorderTimer = 0;
    const recorder = liveRecorder;
    liveRecorder = null;
    if (recorder && recorder.state !== 'inactive') {
      try { recorder.stop(); } catch {}
    }
  };

  const stopLiveVoice = () => {
    liveVoice = false;
    liveSessionId += 1;
    clearTimeout(liveRestartTimer);
    liveRestartTimer = 0;
    stopLiveRecorder();
    try { liveRecognition?.stop(); } catch {}
    liveRecognition = null;
    liveSpeaking = false;
    avatarFemale?.classList.remove('is-speaking');
    avatarMale?.classList.remove('is-speaking');
    if (avatarStatus && avatarMode) avatarStatus.textContent = 'گفتگوی زنده متوقف شد';
    if (avatarVoiceBtn) { avatarVoiceBtn.classList.remove('is-active'); avatarVoiceBtn.textContent = '🎙️ شروع گفتگوی زنده'; }
    window.speechSynthesis?.cancel();
    if (shaynPoweredOn) setNote(DEFAULT_NOTE);
  };

  const transcribeLiveBlob = async (blob) => {
    if (!liveVoice || !blob || blob.size < 1000 || liveRecorderBusy) return;
    const apiKey = getApiKey();
    if (!apiKey) {
      stopLiveVoice();
      return setNote('ابتدا کلید معتبر Groq را در تنظیمات وارد کنید.', true);
    }
    liveRecorderBusy = true;
    try {
      const form = new FormData();
      form.append('file', blob, 'shayn-live.webm');
      form.append('model', 'whisper-large-v3-turbo');
      form.append('language', liveWhisperLang());
      form.append('response_format', 'json');
      const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + apiKey },
        body: form
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error?.message || ('HTTP ' + response.status));
      const spoken = String(data.text || '').trim();
      if (spoken && liveVoice && shaynPoweredOn && !sending) {
        input.value = spoken;
        updateSendButton();
        await sendMessage();
      }
    } catch (error) {
      if (liveVoice) setNote('خطای مکالمه صوتی: ' + (error.message || 'خطای نامشخص'), true);
    } finally {
      liveRecorderBusy = false;
      if (liveVoice && shaynPoweredOn && !liveRecognition && !liveRecorder) startLiveRecorder();
    }
  };

  const startLiveRecorder = async () => {
    if (!liveVoice || !shaynPoweredOn || liveSpeaking || liveRecorder) return;
    const sessionId = liveSessionId;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      return setNote('ضبط صدای زنده در این مرورگر پشتیبانی نمی‌شود.', true);
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // The user may have tapped the mic button to stop while permission was opening.
      // Never restart a voice session that has already been cancelled.
      if (!liveVoice || !shaynPoweredOn || sessionId !== liveSessionId) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      const mimeCandidates = ['audio/webm;codecs=opus','audio/webm','audio/mp4'];
      const mimeType = mimeCandidates.find(type => MediaRecorder.isTypeSupported?.(type)) || '';
      const chunks = [];
      const recorder = new MediaRecorder(stream, mimeType ? {mimeType} : undefined);
      liveRecorder = recorder;
      setNote('مکالمه صوتی زنده فعال است؛ صحبت کنید…');
      recorder.ondataavailable = event => {
        if (event.data?.size) chunks.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        if (liveRecorder === recorder) liveRecorder = null;
        const blob = new Blob(chunks, {type: recorder.mimeType || 'audio/webm'});
        await transcribeLiveBlob(blob);
      };
      recorder.onerror = () => {
        stream.getTracks().forEach(track => track.stop());
        if (liveRecorder === recorder) liveRecorder = null;
        if (liveVoice) {
          clearTimeout(liveRestartTimer);
          liveRestartTimer = setTimeout(startLiveRecorder, 500);
        }
      };
      recorder.start();
      liveRecorderTimer = window.setTimeout(() => {
        if (liveVoice && liveRecorder === recorder && recorder.state !== 'inactive') {
          try { recorder.stop(); } catch {}
        }
      }, 4000);
    } catch {
      liveRecorder = null;
      setNote('دسترسی به میکروفون داده نشد. اجازه Microphone را فعال کن.', true);
    }
  };

  const startLiveListening = () => {
    if (!liveVoice || !shaynPoweredOn || liveSpeaking || liveRecorder) return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return startLiveRecorder();
    try { liveRecognition?.stop(); } catch {}
    const recognition = new SpeechRecognition();
    liveRecognition = recognition;
    recognition.lang = liveVoiceLang();
    recognition.interimResults = false;
    // Keep one recognition session open while the user is silent. Repeated
    // stop/start cycles on Android cause the audible click/beep.
    recognition.continuous = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      if (liveVoice) {
        setNote('مکالمه صوتی زنده فعال است؛ صحبت کنید…');
      }
    };
    recognition.onresult = event => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() || '';
      if (!spoken || !liveVoice) return;
      input.value = spoken;
      updateSendButton();
      sendMessage();
    };
    recognition.onerror = () => {
      if (!liveVoice) return;
      try { recognition.stop(); } catch {}
      liveRecognition = null;
      clearTimeout(liveRestartTimer);
      // Avoid repeatedly opening/closing the microphone, which causes clicks.
      setNote('میکروفون مکالمه زنده متوقف شد؛ دوباره روی ویس بزنید.', true);
    };
    recognition.onend = () => {
      liveRecognition = null;
      if (!liveVoice || liveSpeaking) return;
      // Do not immediately restart recognition: that loop is what produces
      // repeated click/beep sounds during silence.
    };
    try { recognition.start(); } catch {
      liveRecognition = null;
      clearTimeout(liveRestartTimer);
      liveRestartTimer = setTimeout(startLiveRecorder, 250);
    }
  };

  const startLiveVoiceSession = () => {
    if (!shaynPoweredOn || liveVoice) return;
    if (!getApiKey()) return setNote('ابتدا کلید معتبر Groq را در تنظیمات وارد و ذخیره کنید.', true);
    liveSessionId += 1;
    liveVoice = true;
    if (avatarVoiceBtn) { avatarVoiceBtn.classList.add('is-active'); avatarVoiceBtn.textContent = '⏹️ قطع گفتگوی زنده'; }
    if (avatarStatus && avatarMode) avatarStatus.textContent = 'گوش می‌دهم…';
    startLiveListening();
  };
    if (!shaynPoweredOn) return;
    if (liveVoice) { stopLiveVoice(); return; }
    startLiveVoiceSession();
  });
  window.__shaynLiveVoiceToggle = () => {
    if (!shaynPoweredOn) return;
    if (liveVoice) stopLiveVoice();
    else startLiveVoiceSession();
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

  imageInput?.addEventListener('change', event => {
    const file = event.target.files?.[0];
    if (!file) return;
    pendingImage = file;
    input.value = '';
    showPendingImagePreview(file);
    updateSendButton();
    input.focus();
    setNote('عکس آماده ارسال است؛ دکمه ارسال را بزنید.');
    event.target.value = '';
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

  const stopVideoCall = () => {
    if (visionRequestController) { visionRequestController.abort(); visionRequestController = null; }
    if (avatarMode && liveVoice) stopLiveVoice();
    avatarMode = false;
    localScale = 1;
    if (selfVideoBox) selfVideoBox.style.transform = '';
    videoStream?.getTracks().forEach(track => track.stop());
    videoStream = null;
    if (localVideo) localVideo.srcObject = null;
    if (localVideoAnimation) { cancelAnimationFrame(localVideoAnimation); localVideoAnimation = 0; }
    if (localVideoCanvas) { const ctx = localVideoCanvas.getContext('2d'); ctx?.clearRect(0,0,localVideoCanvas.width,localVideoCanvas.height); }
    if (remoteVideo) remoteVideo.srcObject = null;
    if (remotePlaceholder) remotePlaceholder.style.display = '';
    if (videoCall) videoCall.hidden = true;
  };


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
  visionAnalyzeBtn?.addEventListener('click', analyzeCurrentCameraFrame);

  const startVideoCall = async () => {
    localScale = 1;
    if (selfVideoBox) selfVideoBox.style.transform = '';
    if (!shaynPoweredOn) return;
    if (!navigator.mediaDevices?.getUserMedia) return setNote('تماس ویدیویی در این مرورگر در دسترس نیست.', true);
    try {
      videoStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (localVideo) { localVideo.srcObject = videoStream; }
      if (localVideoCanvas && localVideo) {
        const drawLocalCamera = () => {
          if (!localVideoCanvas || !localVideo || !videoStream) return;
          if (localVideo.readyState < 2 || !localVideo.videoWidth || !localVideo.videoHeight) {
            localVideoAnimation = requestAnimationFrame(drawLocalCamera);
            return;
          }
          const w = localVideo.videoWidth, h = localVideo.videoHeight;
          if (localVideoCanvas.width !== w || localVideoCanvas.height !== h) {
            localVideoCanvas.width = w;
            localVideoCanvas.height = h;
          }
          const ctx = localVideoCanvas.getContext('2d');
          ctx.save();
          ctx.clearRect(0,0,w,h);
          // Front/selfie camera preview: explicitly remove the mirror effect.
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(localVideo, 0, 0, w, h);
          ctx.restore();
          localVideoAnimation = requestAnimationFrame(drawLocalCamera);
        };
        localVideo.addEventListener('loadeddata', drawLocalCamera, { once:true });
        localVideo.play?.().catch(() => {});
        drawLocalCamera();
      }
      if (videoCallStatus) videoCallStatus.textContent = 'دوربین و میکروفون فعال';
      if (remotePlaceholder) remotePlaceholder.style.display = 'flex';
      applyVideoLayout();
      if (videoCall) videoCall.hidden = false;
      avatarMode = true;
      if (getApiKey()) startLiveVoiceSession();
    } catch (error) {
      setNote('دسترسی دوربین/میکروفون داده نشد.', true);
    }
  };
  window.__shaynOpenImagePicker = () => { const el = $('imageInput'); if (el) { el.value = ''; el.click(); } };
  window.__shaynOpenFilePicker = () => { const el = $('fileInput'); if (el) { el.value = ''; el.click(); } };
  const composerVideoBtn = $('composerVideoBtn');
  const composerImageBtn = $('composerImageBtn');
  const composerFileBtn = $('composerFileBtn');
  const composerVoiceBtn = $('composerVoiceBtn');
  composerVideoBtn?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); startVideoCall(); });
  composerImageBtn?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); imageInput?.click(); });
  composerFileBtn?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fileInput?.click(); });
  composerVoiceBtn?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (liveVoice) stopLiveVoice(); else startLiveVoiceSession(); });

  window.__shaynStartVideoCall = startVideoCall;
  window.__shaynStopVideoCall = stopVideoCall;
  swapVideoBtn?.addEventListener('click', () => {
    localIsLarge = !localIsLarge;
    applyVideoLayout();
  });
  closeVideoBtn?.addEventListener('click', stopVideoCall);
  endVideoBtn?.addEventListener('click', stopVideoCall);

  const setVideoControlOff = (el, off) => {
    if (!el) return;
    el.classList.toggle('is-off', !!off);
    el.setAttribute('aria-pressed', off ? 'true' : 'false');
  };

  videoMicBtn?.addEventListener('click', () => {
    const track = videoStream?.getAudioTracks?.()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setVideoControlOff(videoMicBtn, !track.enabled);
  });

  videoCameraBtn?.addEventListener('click', () => {
    const track = videoStream?.getVideoTracks?.()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setVideoControlOff(videoCameraBtn, !track.enabled);
  });

  switchCameraBtn?.addEventListener('click', async () => {
    if (!videoStream) return;
    const track = videoStream.getVideoTracks?.()[0];
    if (!track) return;
    const current = track.getSettings?.().facingMode || 'user';
    const next = current === 'environment' ? 'user' : 'environment';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{exact:next}}, audio:false});
      const nextTrack = stream.getVideoTracks()[0];
      const oldTrack = videoStream.getVideoTracks?.()[0];
      if (oldTrack) videoStream.removeTrack(oldTrack);
      videoStream.addTrack(nextTrack);
      if (oldTrack) oldTrack.stop();
      if (localVideo) localVideo.srcObject = videoStream;
      setVideoControlOff(switchCameraBtn, false);
    } catch {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:next}, audio:false});
        const nextTrack = stream.getVideoTracks()[0];
        const oldTrack = videoStream.getVideoTracks?.()[0];
        if (oldTrack) videoStream.removeTrack(oldTrack);
        videoStream.addTrack(nextTrack);
        if (oldTrack) oldTrack.stop();
        if (localVideo) localVideo.srcObject = videoStream;
        setVideoControlOff(switchCameraBtn, false);
      } catch {
        setNote('تغییر دوربین انجام نشد.', true);
      }
    }
  });

  // Native mobile drag + pinch for the small self video.
  (() => {
    if (!selfVideoBox || !videoCall) return;
    let active = new Map();
    let dragStart = null;
    let pinchStartDistance = 0;
    let pinchStartScale = 1;
    let scale = 1;
    let tx = 0, ty = 0;
    let frame = 0;

    const draw = () => {
      frame = 0;
      if (localIsLarge) return;
      selfVideoBox.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0) scale(' + scale + ')';
    };
    const requestDraw = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const distance = () => {
      const p = [...active.values()];
      return p.length === 2 ? Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y) : 0;
    };

    const down = (e) => {
      if (localIsLarge) return;
      active.set(e.pointerId,{x:e.clientX,y:e.clientY});
      selfVideoBox.setPointerCapture?.(e.pointerId);

      if (active.size === 2) {
        dragStart = null;
        pinchStartDistance = distance();
        pinchStartScale = scale;
        e.preventDefault();
        return;
      }

      dragStart = {x:e.clientX,y:e.clientY,tx,ty};
      selfVideoBox.classList.add('is-dragging');
      e.preventDefault();
    };

    const move = (e) => {
      if (!active.has(e.pointerId)) return;
      active.set(e.pointerId,{x:e.clientX,y:e.clientY});

      if (active.size === 2) {
        const d = distance();
        if (pinchStartDistance && d) {
          scale = Math.max(.45,Math.min(2.8,pinchStartScale * d / pinchStartDistance));
          requestDraw();
        }
        e.preventDefault();
        return;
      }

      if (!dragStart) return;
      tx = dragStart.tx + e.clientX - dragStart.x;
      ty = dragStart.ty + e.clientY - dragStart.y;
      requestDraw();
      e.preventDefault();
    };

    const up = (e) => {
      active.delete(e.pointerId);
      try { selfVideoBox.releasePointerCapture?.(e.pointerId); } catch {}
      if (active.size < 2) pinchStartDistance = 0;
      if (!active.size) {
        dragStart = null;
        selfVideoBox.classList.remove('is-dragging');
      } else if (active.size === 1) {
        const p = [...active.values()][0];
        dragStart = {x:p.x,y:p.y,tx,ty};
      }
    };

    selfVideoBox.style.willChange = 'transform';
    selfVideoBox.style.touchAction = 'none';
    selfVideoBox.addEventListener('pointerdown',down,{passive:false});
    selfVideoBox.addEventListener('pointermove',move,{passive:false});
    selfVideoBox.addEventListener('pointerup',up,{passive:false});
    selfVideoBox.addEventListener('pointercancel',up,{passive:false});
  })();

  // Centralized Luna/Shayn service-key storage. Keys are local to this device.
  const serviceKeyMap = {
    search: $('searchApiKey'),
    image: $('imageApiKey'),
    realtime: $('realtimeApiKey'),
    communication: $('communicationApiKey'),
    shopping: $('shoppingApiKey'),
    travel: $('travelApiKey'),
    finance: $('financeApiKey'),
    iot: $('iotApiKey')
  };
  Object.entries(serviceKeyMap).forEach(([name, el]) => {
    if (el) el.value = localStorage.getItem('shayn.api.' + name) || '';
  });
  $('saveServiceKeys')?.addEventListener('click', () => {
    Object.entries(serviceKeyMap).forEach(([name, el]) => {
      if (el) localStorage.setItem('shayn.api.' + name, (el.value || '').trim());
    });
    setNote('کلیدهای سرویس‌های شاین ذخیره شدند.');
  });

  // Local-app logout: clear the local session/chat state without touching the GitHub project.
  $('logoutBtn')?.addEventListener('click', () => {
    try {
      localStorage.removeItem(HISTORY_KEY);
      localStorage.removeItem('shayn.power');
      localStorage.removeItem('shayn.active_session');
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
    updateSendButton();
    applyPowerState();
    setNote('از شاین خارج شدی. برای شروع دوباره، شاین را روشن کن.');
  });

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

  // Android hardware back: keep a real one-entry-per-open-layer history stack.
  (() => {
    let handlingBack = false;
    let lastSignature = '';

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

    const signature = (layers) => layers.join('|');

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

    const pushBackEntry = (layers) => {
      try {
        history.pushState({ shaynBack: true, shaynLayers: layers.slice() }, '');
        lastSignature = signature(layers);
      } catch {}
    };

    const syncHistory = () => {
      if (handlingBack) return;
      const layers = getOpenLayers();
      const sig = signature(layers);
      if (sig === lastSignature) return;
      if (layers.length) pushBackEntry(layers);
      else lastSignature = '';
    };

    try {
      history.replaceState({ shaynBack: true, shaynBase: true }, '');
      lastSignature = '';
    } catch {}

    const observer = new MutationObserver(syncHistory);
    observer.observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'hidden', 'style', 'aria-expanded']
    });

    window.addEventListener('popstate', () => {
      const open = getOpenLayers();
      if (!open.length) return;
      handlingBack = true;
      closeLayer(open[open.length - 1]);
      const remaining = getOpenLayers();
      lastSignature = signature(remaining);
      handlingBack = false;
      try {
        history.pushState({ shaynBack: true, shaynLayers: remaining.slice() }, '');
      } catch {}
    }, true);

    window.addEventListener('hashchange', () => {
      const open = getOpenLayers();
      if (!open.length) return;
      handlingBack = true;
      closeLayer(open[open.length - 1]);
      const remaining = getOpenLayers();
      lastSignature = signature(remaining);
      handlingBack = false;
      try {
        history.pushState({ shaynBack: true, shaynLayers: remaining.slice() }, '');
      } catch {}
    }, true);

    // Android Chrome/standalone back: use the Navigation API when available,
    // because some Android shells do not deliver a normal popstate for Back.
    if (window.navigation?.addEventListener) {
      window.navigation.addEventListener('navigate', (event) => {
        if (handlingBack || event.navigationType !== 'traverse') return;
        const open = getOpenLayers();
        if (!open.length) return;
        try {
          event.intercept({
            handler: async () => {
              handlingBack = true;
              closeLayer(open[open.length - 1]);
              const remaining = getOpenLayers();
              lastSignature = signature(remaining);
              handlingBack = false;
              try {
                history.pushState({ shaynBack: true, shaynLayers: remaining.slice() }, '');
              } catch {}
            }
          });
        } catch {}
      });
    }

    window.addEventListener('beforeunload', () => observer.disconnect());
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
  setNote(getApiKey() ? DEFAULT_NOTE : 'برای استفاده از چت، کلید API Groq را در تنظیمات وارد کنید.');
