let shaynServices = null;
let liveKitReady = import('./liveKitVoiceAgent.js')
  .catch((error) => { console.warn('LiveKit module unavailable:', error); return null; });
let shaynCoreReady = import('./shaynCoreServices.js')
  .then((module) => {
    shaynServices = module;
    return module.shaynCore || null;
  })
  .catch((error) => {
    console.error('Shayn Core failed to load; keeping interface controls active:', error);
    return null;
  });

const $ = (selector) => document.querySelector(selector);
const inputEl = $('#input');
const sendBtn = $('#sendBtn');
const messagesEl = $('#messages');
const composerNote = $('.composer__note');
const welcomeMarkup = $('#welcome')?.outerHTML || '';
let sending = false;
let voiceRecognition = null;
let voiceActive = false;
let voiceSpeaking = false;
let liveKitSession = null;
let liveKitAudioElements = [];
let visionStream = null;
let visionActive = false;
let visionBusy = false;
let visionTimer = null;

function getSpeechRecognition() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return null;
  if (voiceRecognition) return voiceRecognition;
  voiceRecognition = new Recognition();
  voiceRecognition.lang = 'fa-IR';
  voiceRecognition.continuous = true;
  voiceRecognition.interimResults = true;
  voiceRecognition.maxAlternatives = 1;

  voiceRecognition.onstart = () => {
    voiceActive = true;
    voiceBtnState(true);
    notify('مکالمه صوتی فعال شد؛ صحبت کن.');
  };
  voiceRecognition.onresult = (event) => {
    let finalText = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (event.results[i].isFinal) finalText += event.results[i][0].transcript;
    }
    if (finalText.trim() && !sending) sendMessage(finalText.trim(), { speakReply: true });
  };
  voiceRecognition.onerror = (event) => {
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      voiceActive = false;
      voiceBtnState(false);
      notify('دسترسی میکروفون داده نشد.', true);
      return;
    }
    if (event.error !== 'aborted') console.warn('Shayn voice recognition:', event.error);
  };
  voiceRecognition.onend = () => {
    if (voiceActive && !voiceSpeaking) {
      try { voiceRecognition.start(); } catch (_) {}
    } else {
      voiceBtnState(false);
    }
  };
  return voiceRecognition;
}

function voiceBtnState(active) {
  const button = $('#voiceBtn');
  if (!button) return;
  button.dataset.active = active ? '1' : '0';
  button.setAttribute('aria-label', active ? 'توقف مکالمه صوتی' : 'شروع مکالمه صوتی');
  button.title = active ? 'توقف مکالمه صوتی' : 'مکالمه صوتی';
}

function speakShayn(text) {
  if (!('speechSynthesis' in window) || !text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(String(text));
  utterance.lang = 'fa-IR';
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.onstart = () => { voiceSpeaking = true; };
  utterance.onend = () => {
    voiceSpeaking = false;
    if (voiceActive) {
      try { getSpeechRecognition()?.start(); } catch (_) {}
    }
  };
  window.speechSynthesis.speak(utterance);
}

function stopVoiceConversation() {
  if (liveKitSession) { stopLiveKitVoiceConversation(); }
  voiceActive = false;
  voiceSpeaking = false;
  try { voiceRecognition?.stop(); } catch (_) {}
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  voiceBtnState(false);
  notify('مکالمه صوتی متوقف شد.');
}

async function startLiveKitVoiceConversation() {
  const liveKit = await liveKitReady;
  if (!liveKit?.isConfigured?.()) return false;
  try {
    liveKitSession = await liveKit.connectLiveKit({
      roomName: 'shayn-personal',
      participantName: 'shayn-user',
      agentName: localStorage.getItem('shayn.livekit_agent_name') || 'ShaynVoiceAgent'
    });
    const { room, livekit } = liveKitSession;
    room.on(livekit.RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === livekit.Track.Kind.Audio) {
        const element = track.attach();
        element.autoplay = true;
        element.setAttribute('playsinline', '');
        document.body.appendChild(element);
        liveKitAudioElements.push(element);
      }
    });
    voiceActive = true;
    voiceBtnState(true);
    notify('مکالمه زنده LiveKit فعال شد؛ شاین آماده شنیدن است.');
    return true;
  } catch (error) {
    await stopLiveKitVoiceConversation();
    notify('اتصال مکالمه زنده LiveKit ناموفق بود: ' + (error?.message || error), true);
    return false;
  }
}

async function stopLiveKitVoiceConversation() {
  if (liveKitSession) {
    try {
      const liveKit = await liveKitReady;
      await liveKit?.disconnectLiveKit?.(liveKitSession);
    } catch (_) {}
  }
  liveKitSession = null;
  liveKitAudioElements.forEach((element) => {
    try { element.remove(); } catch (_) {}
  });
  liveKitAudioElements = [];
}

function toggleVoiceConversation() {
  if (liveKitSession) {
    stopVoiceConversation();
    return;
  }
  const liveKit = liveKitReady;
  liveKit.then(async (module) => {
    if (module?.isConfigured?.()) {
      await startLiveKitVoiceConversation();
      return;
    }
    const recognition = getSpeechRecognition();
    if (!recognition) {
      notify('LiveKit هنوز تنظیم نشده و مرورگر هم از تشخیص گفتار پشتیبانی نمی‌کند.', true);
      return;
    }
    if (voiceActive) {
      stopVoiceConversation();
      return;
    }
    voiceActive = true;
    try {
      recognition.start();
    } catch (error) {
      voiceActive = false;
      voiceBtnState(false);
      notify('شروع میکروفون ناموفق بود: ' + (error?.message || error), true);
    }
  });
}

async function startVisionConversation() {
  if (!navigator.mediaDevices?.getUserMedia) {
    notify('مرورگر این دستگاه از دوربین پشتیبانی نمی‌کند.', true);
    return;
  }
  if (visionActive) return;
  try {
    visionStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    const video = $('#visionVideo');
    if (!video) throw new Error('نمایشگر دوربین پیدا نشد.');
    video.srcObject = visionStream;
    visionActive = true;
    $('#visionDrawer')?.classList.add('open');
    $('#visionDrawer')?.removeAttribute('hidden');
    $('#visionAskBtn')?.removeAttribute('disabled');
    $('#visionStatus').textContent = 'دوربین روشن است؛ شاین آماده دیدن شماست.';
    notify('مکالمه تصویری فعال شد؛ اجازه دوربین را بده و روبه‌روی دوربین صحبت کن.');
    captureVisionFrame();
    visionTimer = window.setInterval(captureVisionFrame, 7000);
  } catch (error) {
    stopVisionConversation();
    notify('دسترسی به دوربین ناموفق بود: ' + (error?.message || error), true);
  }
}

function stopVisionConversation() {
  visionActive = false;
  visionBusy = false;
  if (visionTimer) window.clearInterval(visionTimer);
  visionTimer = null;
  visionStream?.getTracks().forEach((track) => track.stop());
  visionStream = null;
  const video = $('#visionVideo');
  if (video) video.srcObject = null;
  $('#visionAskBtn')?.setAttribute('disabled', '');
  $('#visionStatus') && ($('#visionStatus').textContent = 'دوربین خاموش است.');
  $('#visionDrawer')?.classList.remove('open');
  window.setTimeout(() => {
    const drawer = $('#visionDrawer');
    if (drawer && !drawer.classList.contains('open')) drawer.hidden = true;
  }, 250);
}

function captureVisionFrame() {
  if (!visionActive || visionBusy) return;
  const video = $('#visionVideo');
  const canvas = $('#visionCanvas');
  if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return;
  canvas.width = Math.min(video.videoWidth, 960);
  canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const imageData = canvas.toDataURL('image/jpeg', 0.72);
  analyzeVisionFrame(imageData);
}

async function analyzeVisionFrame(imageData) {
  const apiKey = window.GROQ_API_KEY || localStorage.getItem('shayn.groq_api_key');
  if (!apiKey || visionBusy || !visionActive) return;
  visionBusy = true;
  const status = $('#visionStatus');
  if (status) status.textContent = 'شاین در حال نگاه کردن و تحلیل تصویر است...';
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'meta-llama/llama-4-scout-17b-16e-instruct',
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: 'این تصویر دوربین کاربر است. اگر موضوع قابل مشاهده‌ای مثل لباس، مو، استایل، ظاهر کلی، محیط یا چیزی که کاربر درباره‌اش نظر می‌خواهد وجود دارد، کوتاه و طبیعی به فارسی توضیح بده. اگر کاربر فقط در حال مکالمه است، فقط مهم‌ترین چیزی را که می‌بینی بگو. درباره ویژگی‌های حساس یا هویت شخص حدس نزن. ادعای چیزی که واضح نیست نکن.' },
            { type: 'image_url', image_url: { url: imageData } }
          ]
        }],
        temperature: 0.4,
        max_completion_tokens: 300
      })
    });
    if (!response.ok) throw new Error('خطای بینایی Groq: ' + response.status);
    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (reply && visionActive) {
      renderMessages(reply, 'agent');
      if (shaynServices?.shaynCore) await shaynServices.shaynCore.rememberConversation('assistant', reply);
      if (voiceActive) speakShayn(reply);
      if (status) status.textContent = 'شاین تصویر را دید و آماده نگاه بعدی است.';
    }
  } catch (error) {
    if (status) status.textContent = 'تحلیل تصویر انجام نشد: ' + (error?.message || error);
  } finally {
    visionBusy = false;
  }
}

function notify(message, isError = false) {
  if (!composerNote) return;
  composerNote.textContent = (isError ? '⚠️ ' : '✓ ') + message;
  composerNote.dataset.state = isError ? 'error' : 'success';
  window.clearTimeout(notify.timer);
  notify.timer = window.setTimeout(() => {
    composerNote.textContent = 'پاسخ‌ها از طریق Groq API تولید می‌شوند. اگر کلید API تنظیم نشده باشد، پیام خطا نمایش داده می‌شود.';
    delete composerNote.dataset.state;
  }, 4000);
}

function bind(element, eventName, handler) {
  if (!element) return;
  element.addEventListener(eventName, async (event) => {
    try {
      await handler(event);
    } catch (error) {
      console.error('Shayn control error:', error);
      notify(error?.message || 'اجرای این فرمان ناموفق بود.', true);
    }
  });
}

function renderMessages(message, type = 'assistant') {
  if (!messagesEl || message === null || message === undefined || message === '') return;
  $('#welcome')?.remove();
  const row = document.createElement('div');
  row.className = 'msg ' + (type === 'user' ? 'msg--user' : 'msg--assistant');
  const bubble = document.createElement('div');
  bubble.className = 'msg__bubble';
  bubble.textContent = String(message);
  bubble.style.fontSize = getFontSize();
  row.appendChild(bubble);
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderTitle(title) {
  const titleEl = $('#topbarTitle');
  if (titleEl) titleEl.textContent = title;
}

function renderAll() {
  if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
}

function getFontSize() {
  const size = localStorage.getItem('shayn.font_size') || $('#fontSelect')?.value || 'md';
  return ({ sm: '13px', md: '15px', lg: '18px' })[size] || '15px';
}

function applyFontSize(size) {
  const safeSize = ['sm', 'md', 'lg'].includes(size) ? size : 'md';
  localStorage.setItem('shayn.font_size', safeSize);
  if ($('#fontSelect')) $('#fontSelect').value = safeSize;
  document.querySelectorAll('.msg__bubble').forEach((bubble) => {
    bubble.style.fontSize = getFontSize();
  });
}

function applyTheme(enabled) {
  document.documentElement.classList.toggle('dark', !!enabled);
  localStorage.setItem('shayn.dark_mode', enabled ? '1' : '0');
  const toggle = $('#darkToggle');
  if (toggle) toggle.checked = !!enabled;
}

function closeSidebar() {
  $('#sidebar')?.classList.remove('open');
  const scrim = $('#scrim');
  if (scrim) scrim.hidden = true;
  $('#menuBtn')?.setAttribute('aria-expanded', 'false');
}

function openSidebar() {
  const sidebar = $('#sidebar');
  const scrim = $('#scrim');
  if (!sidebar || !scrim) return;
  $('#settingsDrawer')?.classList.remove('open');
  $('#settingsDrawer')?.setAttribute('hidden', '');
  sidebar.classList.add('open');
  scrim.hidden = false;
  $('#menuBtn')?.setAttribute('aria-expanded', 'true');
}

function openSettings() {
  closeSidebar();
  const drawer = $('#settingsDrawer');
  if (!drawer) return;
  drawer.hidden = false;
  requestAnimationFrame(() => drawer.classList.add('open'));
}

function closeSettings() {
  const drawer = $('#settingsDrawer');
  if (!drawer) return;
  drawer.classList.remove('open');
  window.setTimeout(() => { drawer.hidden = true; }, 620);
}

function resetConversation() {
  if (!messagesEl) return;
  messagesEl.innerHTML = '';
  if (welcomeMarkup) {
    const template = document.createElement('template');
    template.innerHTML = welcomeMarkup.trim();
    messagesEl.appendChild(template.content.cloneNode(true));
  }
  renderTitle('گفتگوی جدید');
  closeSidebar();
  closeSettings();
}

async function handleUserInput(userInput, options = {}) {
  if (!userInput) return;
  renderMessages(userInput, 'user');
  renderTitle('در حال پردازش...');
  try {
    const shaynCore = await shaynCoreReady;
    if (shaynCore) await shaynCore.rememberConversation('user', userInput);
    const needsLiveData = /(?:قیمت|نرخ)\s*(?:(?:امروز|الان|فعلی|لحظه[‌ ]?ای)\s*)?(?:دلار|یورو|پوند|درهم|لیر|تتر|بیت ?کوین|اتریوم)|(?:دلار|یورو|پوند|درهم|لیر|تتر|بیت ?کوین|اتریوم)\s*(?:(?:امروز|الان|فعلی|لحظه[‌ ]?ای)\s*)?(?:چنده|چند است|چقدر(?:ه| است)?)/i.test(userInput) || shaynServices?.isLiveInformationQuestion?.(userInput) === true;
    let coreResult = null;
    if (shaynCore) {
      try {
        coreResult = await shaynCore.execute({ text: userInput });
      } catch (coreError) {
        if (!needsLiveData) throw coreError;
        console.warn('Shayn Core live lookup failed; trying direct web search:', coreError?.message || coreError);
      }
      if (coreResult !== null && coreResult !== undefined && coreResult !== false) {
        const coreReply = typeof coreResult === 'string' ? coreResult : JSON.stringify(coreResult);
        renderMessages(coreReply, 'agent');
        if (shaynCore) await shaynCore.rememberConversation('assistant', coreReply);
        if (options.speakReply && voiceActive) speakShayn(coreReply);
        return;
      }
    }

    // Never let ordinary chat invent an answer for a question that requires current information.
    if (needsLiveData) {
      try {
        if (!shaynServices?.webSearchEngine) throw new Error('موتور جست‌وجوی وب بارگذاری نشده است.');
        const liveData = await shaynServices.webSearchEngine.search(userInput, { max_results: 7, cacheTtlMs: 0 });
        const liveResults = (liveData.results || []).slice(0, 7);
        const liveLines = liveResults.map((item, index) =>
          (index + 1) + '. ' + (item.title || 'بدون عنوان') + '\\n' +
          (item.content || '') + '\\nمنبع: ' + (item.url || '')
        ).join('\\n\\n');
        const liveAnswer = [liveData.answer || 'نتایج جست‌وجوی زنده:', liveLines].filter(Boolean).join('\\n\\n');
        const liveReply = liveAnswer || 'جست‌وجوی زنده انجام شد، اما منبع قابل استفاده‌ای برنگشت.';
        renderMessages(liveReply, 'agent');
        if (shaynCore) await shaynCore.rememberConversation('assistant', liveReply);
        if (options.speakReply && voiceActive) speakShayn(liveReply);
      } catch (liveError) {
        renderMessages('برای این سؤال به اطلاعات زنده نیاز است، اما جست‌وجوی وب موفق نشد. لطفاً اتصال و اعتبار کلید Tavily را در تنظیمات بررسی کن. جزئیات خطا: ' + (liveError?.message || liveError), 'system_error');
      }
      return;
    }

    const apiKey = window.GROQ_API_KEY || localStorage.getItem('shayn.groq_api_key');
    if (!apiKey) {
      renderMessages('برای چت واقعی، ابتدا کلید Groq API را در تنظیمات وارد کنید.', 'system_warning');
      return;
    }

    const memoryContext = shaynCore ? await shaynCore.getMemoryContext(userInput, { maxItems: 10 }) : '';
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    let response;
    try {
      response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      signal: controller.signal,
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        messages: [
          {
            role: 'system',
            content: 'تو «شاین» هستی؛ دستیار هوشمند اختصاصی کاربر. هویت تو شاین است و هرگز خودت را ChatGPT، OpenAI یا Groq معرفی نکن. Groq فقط سرویس فنیِ پردازش پاسخ‌هاست، نه هویت تو. اگر کاربر پرسید «تو کی هستی؟» یا خواست خودت را معرفی کنی، طبیعی و کوتاه بگو: «من شاین هستم، دستیار هوشمند اختصاصی شما.» پاسخ‌ها را به‌طور پیش‌فرض فارسی بده، مگر کاربر زبان دیگری بخواهد. صادق باش و هرگز قابلیت یا اقدامی را که واقعاً در دسترس تو نیست، انجام‌شده یا فعال معرفی نکن. لحن تو طبیعی، محترمانه و دوستانه باشد.' + (memoryContext ? '\n\nحافظه مرتبط و ذخیره‌شده شاین؛ فقط موارد مرتبط را استفاده کن و اگر با پیام فعلی تعارض دارند، از کاربر سؤال کن:\n' + memoryContext : '')
          },
          { role: 'user', content: userInput }
        ],
        temperature: 0.7,
        max_completion_tokens: 1000
      })
      });
    } finally {
      window.clearTimeout(timeout);
    }
    if (!response.ok) throw new Error('خطای Groq API: ' + response.status);
    const data = await response.json();
    const assistantReply = data.choices?.[0]?.message?.content || 'پاسخی دریافت نشد.';
    renderMessages(assistantReply, 'agent');
    if (shaynCore) await shaynCore.rememberConversation('assistant', assistantReply);
    if (options.speakReply && voiceActive) speakShayn(assistantReply);
  } catch (error) {
    renderMessages('خطا در ارسال پیام: ' + (error?.message || error), 'system_error');
  } finally {
    renderTitle('گفتگوی جدید');
    renderAll();
  }
}

async function sendMessage(text = inputEl?.value || '', options = {}) {
  const message = String(text).trim();
  if (!message || sending) return;
  sending = true;
  if (inputEl) inputEl.value = '';
  if (sendBtn) sendBtn.disabled = true;
  try {
    await handleUserInput(message, options);
  } finally {
    sending = false;
    if (sendBtn) sendBtn.disabled = !inputEl?.value.trim();
  }
}

function loadKeys() {
  const groqKey = localStorage.getItem('shayn.groq_api_key');
  if (groqKey) window.GROQ_API_KEY = groqKey;
  const groqInput = $('#groqApiKey');
  if (groqInput) groqInput.value = '';
  const tavilyInput = $('#tavilyApiKey');
  if (tavilyInput) tavilyInput.value = '';
  const livekitServerInput = $('#livekitServerUrl');
  const livekitTokenInput = $('#livekitTokenEndpoint');
  const livekitAgentInput = $('#livekitAgentName');
  if (livekitServerInput) livekitServerInput.value = '';
  if (livekitTokenInput) livekitTokenInput.value = '';
  if (livekitAgentInput) livekitAgentInput.value = localStorage.getItem('shayn.livekit_agent_name') || 'ShaynVoiceAgent';
}

bind(sendBtn, 'click', () => sendMessage());
bind($('#voiceBtn'), 'click', toggleVoiceConversation);
bind($('#cameraBtn'), 'click', startVisionConversation);
bind($('#visionCloseBtn'), 'click', stopVisionConversation);
bind($('#visionCloseBackdrop'), 'click', stopVisionConversation);
bind($('#visionStopBtn'), 'click', stopVisionConversation);
bind($('#visionAskBtn'), 'click', captureVisionFrame);
bind(inputEl, 'input', () => {
  if (sendBtn) sendBtn.disabled = !inputEl.value.trim() || sending;
});
bind(inputEl, 'keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    return sendMessage();
  }
});

bind($('#menuBtn'), 'click', () => {
  if ($('#sidebar')?.classList.contains('open')) closeSidebar();
  else openSidebar();
});
bind($('#sidebarClose'), 'click', closeSidebar);
bind($('#scrim'), 'click', closeSidebar);
bind($('#settingsBtn'), 'click', openSettings);
bind($('#newChatBtn'), 'click', resetConversation);
bind($('#newChatBtnTop'), 'click', resetConversation);
bind($('#clearHistory'), 'click', () => {
  resetConversation();
  $('#historyItems')?.replaceChildren();
  localStorage.removeItem('shayn.chat_history');
  notify('گفتگوهای فعلی پاک شدند؛ کلیدهای API حفظ شدند.');
});
bind($('#settingsDrawer'), 'click', (event) => {
  if (event.target.closest('[data-close]')) closeSettings();
});

document.querySelectorAll('.chip[data-prompt]').forEach((chip) => {
  bind(chip, 'click', () => sendMessage(chip.dataset.prompt || ''));
});

bind($('#saveGroqKey'), 'click', () => {
  const input = $('#groqApiKey');
  const key = input?.value.trim() || '';
  if (!key) return notify('لطفاً کلید Groq API را وارد کنید.', true);
  if (!key.startsWith('gsk_')) return notify('فرمت کلید Groq نامعتبر است؛ باید با gsk_ شروع شود.', true);
  localStorage.setItem('shayn.groq_api_key', key);
  window.GROQ_API_KEY = key;
  input.value = '';
  notify('کلید Groq ذخیره شد.');
});

bind($('#saveTavilyKey'), 'click', () => {
  const input = $('#tavilyApiKey');
  const key = input?.value.trim() || '';
  if (!key) return notify('لطفاً کلید Tavily را وارد کنید.', true);
  localStorage.setItem('shayn.tavily_api_key', key);
  input.value = '';
  notify('کلید جست‌وجوی زنده ذخیره شد.');
});

bind($('#saveLiveKitConfig'), 'click', () => {
  const serverUrl = $('#livekitServerUrl')?.value.trim() || '';
  const tokenEndpoint = $('#livekitTokenEndpoint')?.value.trim() || '';
  const agentName = $('#livekitAgentName')?.value.trim() || 'ShaynVoiceAgent';
  if (!serverUrl || !tokenEndpoint) return notify('آدرس سرور و Token Endpoint لایوکیت را وارد کن.', true);
  localStorage.setItem('shayn.livekit_server_url', serverUrl);
  localStorage.setItem('shayn.livekit_token_endpoint', tokenEndpoint);
  localStorage.setItem('shayn.livekit_agent_name', agentName);
  notify('تنظیمات LiveKit ذخیره شد.');
});

bind($('#darkToggle'), 'change', (event) => applyTheme(event.target.checked));
bind($('#fontSelect'), 'change', (event) => applyFontSize(event.target.value));

loadKeys();
applyTheme(localStorage.getItem('shayn.dark_mode') === null
  ? ($('#darkToggle')?.checked ?? true)
  : localStorage.getItem('shayn.dark_mode') === '1');
applyFontSize(localStorage.getItem('shayn.font_size') || $('#fontSelect')?.value || 'md');
if (sendBtn) sendBtn.disabled = !inputEl?.value.trim();

window.addEventListener('beforeunload', () => { stopVisionConversation(); stopVoiceConversation(); });
