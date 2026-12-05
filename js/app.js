import { lunaCapabilityAgent } from './lunaServices.js';

// محتوای اجرایی js/app.js: پیاده‌سازی حلقه کامل Chat -> Router -> Orchestrator -> Result -> renderMessages

// انتخاب عناصر UI
const inputEl = document.getElementById('input');
const sendBtn = document.getElementById('sendBtn');

// --- مدیریت keyin API Groq ---
const groqApiKeyInput = document.getElementById('groqApiKey');
const saveGroqKeyBtn = document.getElementById('saveGroqKey');
const tavilyApiKeyInput = document.getElementById('tavilyApiKey');
const saveTavilyKeyBtn = document.getElementById('saveTavilyKey');

// نمایش پیام و خطا قبل از هر استفاده
function showMessage(msg) {
  console.log(msg);
}

function showError(msg) {
  console.error(msg);
  const composerNote = document.querySelector('.composer__note');
  if (composerNote) {
    composerNote.textContent = '⚠️ ' + msg;
    setTimeout(() => {
      composerNote.textContent = 'پاسخ‌ها از طریق Groq API تولید می‌شوند. اگر کلید API تنظیم نشده باشد، پیام خطا نمایش داده می‌شود.';
    }, 5000);
  }
}

// keyin را از localStorage خواندن روی‌اندازش
function loadGroqKey() {
  const storedKey = localStorage.getItem('shayn.groq_api_key');
  if (storedKey) {
    window.GROQ_API_KEY = storedKey;
    groqApiKeyInput.value = '';
  }
}

// keyin را ذخیره کردن هنگام کلیک روی دکمه ذخیره
saveGroqKeyBtn.addEventListener('click', () => {
  const key = groqApiKeyInput.value.trim();
  if (!key) {
    showError('لطفاً keyin API را وارد کنید');
    return;
  }
  if (!key.startsWith('gsk_')) {
    showError('فرمت keyin نامعتبر است (باید با gsk_ شروع شود)');
    return;
  }
  localStorage.setItem('shayn.groq_api_key', key);
  window.GROQ_API_KEY = key;
  groqApiKeyInput.value = '';
  showMessage('ک keyin API با موفقیت ذخیره شد');
});

// ذخیره کلید جست‌وجوی زنده اینترنت
if (saveTavilyKeyBtn) {
  saveTavilyKeyBtn.addEventListener('click', () => {
    const key = tavilyApiKeyInput.value.trim();
    if (!key) { showError('لطفاً کلید Tavily را وارد کنید'); return; }
    localStorage.setItem('shayn.tavily_api_key', key);
    tavilyApiKeyInput.value = '';
    showMessage('کلید جست‌وجوی زنده ذخیره شد');
    showError('جست‌وجوی زنده اینترنت فعال شد.');
  });
}

// keyin را هنگام لود صفحه دریافت کن
loadGroqKey();
// فعال کردن دکمه ارسال (حذف disabled)
if (sendBtn) {
  sendBtn.removeAttribute('disabled');
  sendBtn.disabled = false;
}

// فعال/غیرفعال کردن دکمه وقتی متن نوشته می‌شود
if (inputEl && sendBtn) {
  // حالت اولیه دکمه بر اساس محتوای input
  sendBtn.disabled = !inputEl.value.trim();

  inputEl.addEventListener('input', () => {
    sendBtn.disabled = !inputEl.value.trim();
  });
}

// مدیریت کلیک روی دکمه ارسال
sendBtn.addEventListener('click', () => {
  const text = inputEl.value.trim();
  if (!text) return;
  handleUserInput(text);
  inputEl.value = '';
  sendBtn.disabled = true;
});

// مدیریت Enter برای ارسال (Shift+Enter برای خط جدید)
inputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const text = inputEl.value.trim();
    if (!text) return;
    handleUserInput(text);
    inputEl.value = '';
    sendBtn.disabled = true;
  }
});

// اتصال منوی سه‌خط بالا سمت راست به پنجره تنظیمات
const menuBtn = document.getElementById('menuBtn');
const settingsBtn = document.getElementById('settingsBtn');
const settingsDrawer = document.getElementById('settingsDrawer');

function openSettings() {
  if (!settingsDrawer) return;
  settingsDrawer.hidden = false;
  requestAnimationFrame(() => settingsDrawer.classList.add('open'));
}

function closeSettings() {
  if (!settingsDrawer) return;
  settingsDrawer.classList.remove('open');
  setTimeout(() => {
    settingsDrawer.hidden = true;
  }, 280);
}

if (menuBtn) menuBtn.addEventListener('click', openSettings);
if (settingsBtn) settingsBtn.addEventListener('click', openSettings);

if (settingsDrawer) {
  settingsDrawer.querySelectorAll('[data-close], .settings-drawer__backdrop').forEach((el) => {
    el.addEventListener('click', closeSettings);
  });
}

async function handleUserInput(userInput) {
  if (!userInput) return;
  renderMessages(userInput, 'user');
  renderTitle('در حال پردازش...');

  try {
    // مسیر اصلی: شاین (رابط چت) -> لونا (تشخیص و اجرای قابلیت‌ها) -> ابزار/عامل تخصصی
    // اگر لونا برای درخواست عامل تخصصی نداشته باشد، پاسخ عادی از Groq گرفته می‌شود.
    const lunaResult = await lunaCapabilityAgent.execute({ text: userInput });
    if (lunaResult !== null && lunaResult !== undefined && lunaResult !== false) {
      const lunaAnswer = typeof lunaResult === 'string' ? lunaResult : JSON.stringify(lunaResult);
      renderMessages(lunaAnswer, 'agent');
      return;
    }

    const apiKey = window.GROQ_API_KEY || localStorage.getItem('shayn.groq_api_key');
    if (!apiKey) {
      renderMessages('برای چت واقعی، ابتدا کلید Groq API را در تنظیمات وارد کنید.', 'system_warning');
      return;
    }

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        messages: [{ role: 'user', content: userInput }],
        temperature: 0.7,
        max_completion_tokens: 1000
      })
    });

    if (!response.ok) throw new Error('خطای Groq API: ' + response.status);
    const data = await response.json();
    const answer = data.choices?.[0]?.message?.content || 'پاسخی دریافت نشد.';
    renderMessages(answer, 'agent');
  } catch (error) {
    renderMessages('خطا در ارسال پیام: ' + (error?.message || error), 'system_error');
  } finally {
    renderTitle('گفتگوی جدید');
    renderAll();
  }
}

function renderMessages(message, type = 'assistant') {
  const messagesEl = document.getElementById('messages');
  if (!messagesEl || !message) return;

  const welcome = document.getElementById('welcome');
  if (welcome) welcome.remove();

  const row = document.createElement('div');
  row.className = 'msg ' + (type === 'user' ? 'msg--user' : 'msg--assistant');

  const bubble = document.createElement('div');
  bubble.className = 'msg__bubble';
  bubble.textContent = String(message);

  row.appendChild(bubble);
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderTitle(title) {
  const titleEl = document.getElementById('topbarTitle');
  if (titleEl) titleEl.textContent = title;
}

function renderAll() {
  const messagesEl = document.getElementById('messages');
  if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
}

// برای تست داخلی، یک فراخوانی شبیه‌سازی شده انجام می‌دهیم:
// handleUserInput("سلام، خودت را معرفی کن"); // تست چت واقعی
// handleUserInput("یک فایل ساده بساز"); // تست موفقیت منطقی
