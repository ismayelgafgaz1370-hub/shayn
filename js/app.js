// محتوای اجرایی js/app.js: پیاده‌سازی حلقه کامل Chat -> Router -> Orchestrator -> Result -> renderMessages
import { Router } from './router.js';
import { multiAgentOrchestrator } from './multiAgentOrchestrator.js';
// سایر ایمپورت‌های ضروری مانند renderMessages، renderHistory، load، saveChats در دسترس هستند.

const router = new Router();

// انتخاب عناصر UI
const inputEl = document.getElementById('input');
const sendBtn = document.getElementById('sendBtn');

// --- مدیریت keyin API Groq ---
const groqApiKeyInput = document.getElementById('groqApiKey');
const saveGroqKeyBtn = document.getElementById('saveGroqKey');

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

// Initialize orchestrator with default agents
multiAgentOrchestrator.initialize().catch(err => {
  console.error('Orchestrator initialization failed:', err);
});

async function handleUserInput(userInput) {
    if (!userInput) return;

    // 1. نمایش پیام کاربر در UI
    renderMessages(userInput, 'user');

    // 2. مدیریت وضعیت بارگذاری
    renderTitle("Processing Request...");

    try {
        // 3. ارسال به Router برای شناسایی قابلیت
        const requestData = { text: userInput };
        const routeResult = await router.routeRequest(requestData);

        if (!routeResult.success) {
            // 4a. خطا در مسیردهی (مثلاً نوع درخواست پشتیبانی نشده)
            renderMessages(`خطا در مسیردهی: ${routeResult.error}`, 'system_error');
            return;
        }

        // 4b. ارسال به Orchestrator برای اجرا واقعی
        const result = await multiAgentOrchestrator.delegateTask(requestData, routeResult.capability);

        // 5. نمایش نتیجه واقعی در Chat
        if (result.success) {
            renderMessages(result.response || "پاسخ موفقیت‌آمیز دریافت شد.", 'agent');
        } else if (result.status === 'requires_integration' || result.status === 'requires_permission' || result.status === 'requires_approval') {
            renderMessages(`نیاز به اقدام خارجی: ${result.error}`, 'system_warning');
        } else if (result.status === 'stopped') {
            renderMessages(`متوقف شده: ${result.error}`, 'system_error');
        } else {
            renderMessages(`خطا در پردازش: ${result.error || 'خطای ناشناخته'}`, 'system_error');
        }
    } catch (error) {
        // 6. مدیریت خطای ناگهانی (مانند خطای شبکه یا اجرای Orchestrator)
        renderMessages(`خطای سیستمی در زنجیره: ${error.message}`, 'system_error');
    } finally {
        // 7. حذف وضعیت بارگذاری
        renderTitle("SHINE Assistant");
        renderAll(); // برای اطمینان از به‌روزرسانی UI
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
