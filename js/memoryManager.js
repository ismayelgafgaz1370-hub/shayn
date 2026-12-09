import { shaynFoundationKnowledge, seedFoundationKnowledge } from './shaynFoundationKnowledge.js?v=274';
import { seedAdvancedKnowledge } from './shaynAdvancedKnowledge.js?v=275';
import { shaynGlobalKnowledgeRegistry, shaynKnowledgeDomains } from './shaynGlobalKnowledgeRegistry.js?v=277';
import { seedPracticalKnowledge } from './shaynPracticalKnowledge.js?v=280';
import { seedModelKnowledge } from './shaynModelKnowledge.js?v=280';
import { seed90Knowledge } from './shayn90Knowledge.js?v=281';
import { seedAdvancedReasoningKnowledge } from './shaynAdvancedReasoningKnowledge.js?v=281';
import { seedOccupationalKnowledge } from './shaynOccupationalKnowledge.js?v=289';
// Shayn Core: three dedicated memory cores.
// They share the existing persistent MemoryManager so data is not duplicated.
// 1) conversation: fluent dialogue context
// 2) knowledge: books, files, notes and reference material
// 3) learning: corrections, feedback and successful patterns
import { memoryManager } from './memoryManager.js?v=171';

const SHAYN_CHAT_KNOWLEDGE = [
  ['persian-language','فارسی، گفت‌وگوی فارسی، زبان، لحن، نگارش: پاسخ‌ها طبیعی، روان، دقیق و متناسب با لحن کاربر باشند؛ از ترجمه تحت‌اللفظی و عبارت‌های مصنوعی پرهیز شود.'],
  ['conversation','گفتگو، سلام، احوالپرسی، تشکر، خداحافظی: پاسخ کوتاه و انسانی باشد و بی‌دلیل توضیح طولانی ندهد.'],
  ['context','زمینه، حافظه، ادامه گفتگو: ابتدا پیام‌های نزدیک و دانش مرتبط بررسی شود و از تکرار پرسش‌هایی که پاسخشان در زمینه موجود است پرهیز شود.'],
  ['reasoning','استدلال، منطق، تحلیل، حل مسئله: مسئله به اجزای کوچک تقسیم شود، فرض‌ها روشن باشند و نتیجه فقط بر پایه اطلاعات موجود ارائه شود.'],
  ['uncertainty','اطمینان، شک، خطا: اگر اطلاعات کافی نیست، صادقانه گفته شود چه چیزی نامعلوم است و از ساختن پاسخ جعلی خودداری شود.'],
  ['math','ریاضی، محاسبه، درصد، جمع، ضرب، تقسیم: محاسبه مرحله‌ای و دقیق انجام شود و نتیجه نهایی واضح باشد.'],
  ['writing','نوشتن، بازنویسی، ویرایش، نامه، پیام، متن: متن نهایی آماده استفاده، متناسب با مخاطب و بدون حاشیه ارائه شود.'],
  ['translation','ترجمه، فارسی، انگلیسی، ترکی، زبان‌ها: معنی، لحن و ساختار حفظ شود و ترجمه طبیعی باشد نه کلمه‌به‌کلمه.'],
  ['summary','خلاصه، جمع‌بندی، مقاله، کتاب، فایل: نکات اصلی، نتیجه‌ها و موارد مهم استخراج شوند و جزئیات غیرضروری حذف شوند.'],
  ['education','آموزش، توضیح، یادگیری: از ساده شروع شود، مثال مرتبط داده شود و سپس جزئیات فنی اضافه شود.'],
  ['coding','کدنویسی، برنامه‌نویسی، خطا، جاوااسکریپت: ابتدا علت خطا مشخص شود، سپس کمترین تغییر لازم پیشنهاد یا اعمال شود و تغییرات نامرتبط انجام نشود.'],
  ['files','فایل، PDF، Word، Excel، PowerPoint، سند: محتوای فایل باید از خود فایل خوانده شود؛ از حدس‌زدن محتوای ندیده خودداری شود.'],
  ['web','اینترنت، جستجو، اخبار، قیمت، داده زنده: برای اطلاعات زمان‌مند باید منبع زنده استفاده شود؛ حافظه قدیمی جای داده زنده را نگیرد.'],
  ['privacy','حریم خصوصی، کلید، رمز، اطلاعات حساس: اطلاعات محرمانه ذخیره یا بازتولید نشود و از نمایش اسرار خودداری شود.'],
  ['tools','ابزار، اجرا، عملیات: اگر کار به ابزار واقعی نیاز دارد، نتیجه واقعی ابزار ملاک است و نباید اجرای خیالی ادعا شود.'],
  ['chat-style','چت، پاسخ، گفتگو: پاسخ مستقیم به درخواست داده شود؛ گزارش‌های داخلی، خطاهای فنی و جزئیات معماری نباید بی‌دلیل وارد چت کاربر شوند.'],
  ['follow-up','ابهام، سؤال ناقص: فقط وقتی ابهام واقعاً مانع انجام کار است سؤال تکمیلی پرسیده شود؛ در غیر این صورت بهترین تفسیر معقول اجرا شود.'],
  ['quality','کیفیت پاسخ: دقت، ارتباط با سؤال، اختصار مناسب و پیوستگی با زمینه چهار معیار اصلی پاسخ هستند.']
];

async function seedChatKnowledge() {
  await memoryManager.ready;
  const existing = await memoryManager.listMemories('knowledge', 500);
  const known = new Set((existing.memories || []).map(item => item.key));
  let added = 0;
  for (const [key, value] of SHAYN_CHAT_KNOWLEDGE) {
    const memoryKey = 'core-chat:' + key;
    if (known.has(memoryKey)) continue;
    const result = await memoryManager.saveMemory(
      memoryKey, value, 'knowledge', 'shayn_core_bootstrap', 5,
      { memoryCore: 'knowledge', bootstrap: true, purpose: 'fluent_chat' }
    );
    if (result?.success) added++;
  }
  return added;
}

const safeText = value => String(value ?? '').trim();

class ShaynMemoryCore {
  constructor(id, type, label) { this.id = id; this.type = type; this.label = label; }

  async put(key, value, metadata = {}, importance = 3) {
    const text = safeText(value);
    if (!text) return { success: false, error: 'empty_memory' };
    return memoryManager.saveMemory(
      this.id + ':' + safeText(key).slice(0, 180),
      text.slice(0, 50000), this.type, 'shayn_core', importance,
      { ...metadata, memoryCore: this.id }
    );
  }
  async search(query, limit = 20) { return memoryManager.searchMemory(query, this.type, null, limit); }
  async list(limit = 100) { return memoryManager.listMemories(this.type, limit); }
}

// Prime the knowledge core once; all data remains in the user's local persistent memory.
seedChatKnowledge().catch(error => console.warn('Shayn chat knowledge bootstrap skipped:', error?.message || error));
seedFoundationKnowledge(memoryManager).catch(error => console.warn('Shayn foundation knowledge bootstrap skipped:', error?.message || error));
seedAdvancedKnowledge(memoryManager).catch(error => console.warn('Shayn advanced knowledge bootstrap skipped:', error?.message || error));
seedModelKnowledge(memoryManager).catch(error => console.warn('Shayn model knowledge bootstrap skipped:', error?.message || error));
seedPracticalKnowledge(memoryManager).catch(error => console.warn('Shayn practical knowledge bootstrap skipped:', error?.message || error));
seed90Knowledge(memoryManager).catch(error => console.warn('Shayn 90 knowledge bootstrap skipped:', error?.message || error));
seedAdvancedReasoningKnowledge(memoryManager).catch(error => console.warn('Shayn advanced reasoning bootstrap skipped:', error?.message || error));

export const shaynMemoryCores = {
  conversation: new ShaynMemoryCore('conversation', 'conversation', 'هسته حافظه گفتگو'),
  knowledge: new ShaynMemoryCore('knowledge', 'knowledge', 'هسته حافظه دانش و فایل'),
  learning: new ShaynMemoryCore('learning', 'learning', 'هسته حافظه یادگیری'),

  async rememberConversation(role, content, metadata = {}) {
    const text = safeText(content);
    if (!text) return { success: false, error: 'empty_conversation' };
    return this.conversation.put(Date.now() + ':' + role,
      JSON.stringify({ role, content: text, at: new Date().toISOString() }), metadata, 2);
  },

  async ingestKnowledge(name, content, metadata = {}) {
    const text = safeText(content);
    if (!text) return { success: false, error: 'empty_knowledge' };
    return this.knowledge.put(safeText(name) || 'document:' + Date.now(), text,
      { ...metadata, sourceName: safeText(name) || 'document' }, 4);
  },

  async learn(kind, content, metadata = {}) {
    return this.learning.put(safeText(kind) + ':' + Date.now(), content, metadata, 4);
  },

  async buildChatContext(query = '', maxItems = 30) {
    const [conversation, knowledge, learning] = await Promise.all([
      this.conversation.search(query, Math.max(8, Math.floor(maxItems * 0.4))),
      this.knowledge.search(query, Math.max(8, Math.floor(maxItems * 0.4))),
      this.learning.search(query, Math.max(6, Math.floor(maxItems * 0.2)))
    ]);
    const format = (title, items) => items.map(item => {
      const value = typeof item.value === 'string' ? item.value : JSON.stringify(item.value);
      return '[' + title + '] ' + value.slice(0, 1600);
    });
    return [
      ...format('گفتگو', conversation.results || []),
      ...format('دانش', knowledge.results || []),
      ...format('یادگیری', learning.results || [])
    ].join('\n');
  },

  status() {
    return {
      conversation: this.conversation.label,
      knowledge: this.knowledge.label,
      learning: this.learning.label,
      persistentBackend: memoryManager.backend,
      globalKnowledgeSources: shaynGlobalKnowledgeRegistry.length,
      globalKnowledgeDomains: shaynKnowledgeDomains.length
    };
  }
};  async getRecentConversationMessages(limit = 8) {
    await this.ready;
    return [...this.memoryStore.values()]
      .filter(item => item.type === 'conversation' && item.value && ['user','assistant'].includes(item.value.role))
      .sort((a,b) => a.updatedAt.localeCompare(b.updatedAt))
      .slice(-Math.max(2, Math.min(20, Number(limit) || 8)))
      .map(item => ({ role: item.value.role, content: String(item.value.content || '').slice(0, 4000), timestamp: item.updatedAt }))
      .filter(item => item.content);
  }


