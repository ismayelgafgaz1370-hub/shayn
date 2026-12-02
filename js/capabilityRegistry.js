export function getCapabilityRegistry() {
  // قابلیت های فعلی واقعی پروژه
  const registry = {
    Chat: { name: 'Chat', status: 'requires_api_key', enabled: true, requiredPermissions: [], requiredAPI: 'Groq', description: 'مکالمه متنی پایه شاین. نیاز به کلید API Groq.' },
    Translation: { name: 'Translation', status: 'requires_api_key', enabled: true, requiredPermissions: [], requiredAPI: 'Groq', description: 'ترجمه متن با استفاده از Groq. نیاز به کلید API Groq.' },
    Writing: { name: 'Writing/Rewriting/Correction', status: 'requires_api_key', enabled: true, requiredPermissions: [], requiredAPI: 'Groq', description: 'بازنویسی، اصلاح و تولید متن. نیاز به کلید API Groq.' },
    Voice: { name: 'Voice', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Browser API', description: 'تشخیص و تولید صدا با استفاده از API مرورگر. بدون کلید خارجی.' },
    Vision: { name: 'Vision', status: 'requires_api_key', enabled: true, requiredPermissions: [], requiredAPI: 'Groq (Qwen)', description: 'تحلیل تصویر با مدل qwen/qwen3.8-27b. نیاز به کلید API Groq.' },
    TXT: { name: 'TXT', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side', description: 'خواندن و تحلیل فایل متنی ساده. بدون کلید خارجی.' },
    PDF: { name: 'PDF', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side (PDF.js)', description: 'خواندن و تحلیل فایل PDF. بدون کلید خارجی.' },
    DOCX: { name: 'DOCX', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side (Mammoth.js)', description: 'خواندن و تحلیل فایل DOCX. بدون کلید خارجی.' },
    XLSX: { name: 'XLSX', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side (XLSX.js)', description: 'خواندن و تحلیل فایل XLSX. بدون کلید خارجی.' },
    PPTX: { name: 'PPTX', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side (PPTX Library)', description: 'خواندن و تحلیل فایل PPTX. بدون کلید خارجی.' },
    CSV: { name: 'CSV', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side (PapaParse)', description: 'خواندن و تحلیل فایل CSV. بدون کلید خارجی.' },
    Location: { name: 'Location', status: 'disabled', enabled: false, requiredPermissions: ['Geolocation'], requiredAPI: 'Browser API', description: 'دریافت موقعیت جغرافیایی دستگاه با اجازه کاربر. غیرفعال است.' },
    WebSearch: { name: 'Web Search', status: 'requires_api_key', enabled: true, requiredPermissions: [], requiredAPI: 'External Search API', description: 'جستجوی وب. نیاز به کلید API سرویس جستجو (مثلاً Google Custom Search یا Brave Search).' }
  };
  return registry;
}