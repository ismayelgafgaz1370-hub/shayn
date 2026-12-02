export function getCapabilityRegistry() {
  // قابلیت های فعلی واقعی پروژه
  const registry = {
    Chat: { name: 'Chat', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Groq', description: 'مکالمه متنی پایه شاین.' },
    Translation: { name: 'Translation', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Groq', description: 'ترجمه متن با استفاده از Groq.' },
    Writing: { name: 'Writing/Rewriting/Correction', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Groq', description: 'بازنویسی، اصلاح و تولید متن.' },
    Voice: { name: 'Voice', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Browser API', description: 'تشخیص و تولید صدا با استفاده از API مرورگر.' },
    Vision: { name: 'Vision', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Groq (Qwen)', description: 'تحلیل تصویر با مدل qwen/qwen3.8-27b.' },
    TXT: { name: 'TXT', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side', description: 'خواندن و تحلیل فایل متنی ساده.' },
    PDF: { name: 'PDF', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side (PDF.js)', description: 'خواندن و تحلیل فایل PDF.' },
    DOCX: { name: 'DOCX', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side (Mammoth.js)', description: 'خواندن و تحلیل فایل DOCX.' },
    XLSX: { name: 'XLSX', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side (XLSX.js)', description: 'خواندن و تحلیل فایل XLSX.' },
    PPTX: { name: 'PPTX', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side (PPTX Library)', description: 'خواندن و تحلیل فایل PPTX.' },
    CSV: { name: 'CSV', status: 'enabled', enabled: true, requiredPermissions: [], requiredAPI: 'Client-Side (PapaParse)', description: 'خواندن و تحلیل فایل CSV.' },
    Location: { name: 'Location', status: 'pending', enabled: false, requiredPermissions: ['Geolocation'], requiredAPI: 'Browser API', description: 'دریافت موقعیت جغرافیایی دستگاه با اجازه کاربر.' }
  };
  return registry;
}