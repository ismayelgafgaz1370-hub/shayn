// محتوای اجرایی js/app.js: پیاده‌سازی حلقه کامل Chat -> Router -> Orchestrator -> Result -> renderMessages
import { Router } from './router.js';
import { multiAgentOrchestrator } from './multiAgentOrchestrator.js';
// سایر ایمپورت‌های ضروری مانند renderMessages، renderHistory، load، saveChats در دسترس هستند.

const router = new Router();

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

// برای تست داخلی، یک فراخوانی شبیه‌سازی شده انجام می‌دهیم:
// handleUserInput("سلام، خودت را معرفی کن"); // تست چت واقعی
// handleUserInput("یک فایل ساده بساز"); // تست موفقیت منطقی
