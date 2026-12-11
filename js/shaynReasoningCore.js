// Shayn Reasoning Core — deterministic reasoning layer for the main brain.
// Strengthened for exhaustive case analysis, counting, constraint solving,
// arithmetic validation, ordering puzzles, and answer verification.
// This module is deterministic: it does not replace the language model;
// it supplies a verifiable reasoning path and structured results.

const normalize = (value) => String(value ?? '')
  .normalize('NFKC')
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\u200c\u200d]/g, ' ')
  .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/\s+/g, ' ')
  .trim();

const unique = (items) => [...new Set(items)];
const isFiniteNumber = (x) => Number.isFinite(Number(x));

export const SHAYN_REASONING_PRINCIPLES = Object.freeze([
  'منطق گزاره‌ای',
  'استدلال زنجیره‌ای',
  'بررسی exhaustive همه حالت‌های ممکن',
  'رعایت همزمان همه قیود',
  'حذف حالت‌های متناقض',
  'شمارش ترکیبیاتی و enumeration قطعی',
  'محاسبه عددی با کنترل دامنه و نتیجه',
  'بررسی دوطرفه شرط‌ها',
  'تشخیص چندجوابی یا بی‌جوابی به جای حدس',
  'راستی‌آزمایی نتیجه پیش از پاسخ',
  'توضیح‌پذیری مرحله‌به‌مرحله',
  'نتیجه‌گیری فقط بر اساس شواهد کافی'
]);


export const SHAYN_REASONING_SCIENCES = Object.freeze([
  { id: 'formal-logic', name: 'منطق صوری', topics: ['منطق گزاره‌ها', 'منطق محمول‌ها', 'استنتاج', 'اعتبار برهان'] },
  { id: 'mathematical-reasoning', name: 'استدلال ریاضی', topics: ['اثبات مستقیم', 'برهان خلف', 'استقرا', 'ترکیبیات', 'نظریه مجموعه‌ها'] },
  { id: 'probabilistic-reasoning', name: 'استدلال احتمالاتی', topics: ['احتمال شرطی', 'قضیه بیز', 'استدلال تحت عدم قطعیت', 'انتظار و واریانس'] },
  { id: 'scientific-method', name: 'روش‌شناسی علم', topics: ['فرضیه', 'پیش‌بینی', 'آزمون‌پذیری', 'ابطال‌پذیری', 'تکرارپذیری', 'استنباط از شواهد'] },
  { id: 'causal-reasoning', name: 'استدلال علّی', topics: ['همبستگی و علیت', 'مداخله', 'متغیر مخدوش‌گر', 'counterfactual'] },
  { id: 'epistemology', name: 'معرفت‌شناسی', topics: ['شاهد', 'توجیه', 'باور', 'عدم قطعیت', 'تمایز دانش از ادعا'] },
  { id: 'argumentation', name: 'نظریه استدلال و مغالطات', topics: ['ساختار استدلال', 'مقدمات و نتیجه', 'اعتبار و صحت', 'مغالطات صوری و غیرصوری'] },
  { id: 'decision-theory', name: 'نظریه تصمیم', topics: ['مطلوبیت', 'ریسک', 'انتخاب تحت عدم قطعیت', 'تحلیل هزینه-فایده'] },
  { id: 'computer-science', name: 'علوم کامپیوتر و منطق محاسباتی', topics: ['الگوریتم', 'پیچیدگی', 'جست‌وجوی فضای حالت', 'SAT', 'قواعد و سیستم‌های نمادین'] }
]);

export const SHAYN_REASONING_BOOKS = Object.freeze([
  { title: 'Organon', author: 'Aristotle', field: 'منطق', contribution: 'منطق قیاسی و ساختار برهان' },
  { title: 'Elements', author: 'Euclid', field: 'ریاضیات', contribution: 'تعریف، اصل موضوع و اثبات هندسی' },
  { title: 'The Laws of Thought', author: 'George Boole', field: 'منطق ریاضی', contribution: 'جبر بولی و صورت‌بندی جبری منطق' },
  { title: 'Begriffsschrift', author: 'Gottlob Frege', field: 'منطق صوری', contribution: 'صورت‌بندی دقیق‌تر منطق گزاره‌ای و محمولی' },
  { title: 'Principia Mathematica', author: 'Alfred North Whitehead & Bertrand Russell', field: 'منطق و مبانی ریاضیات', contribution: 'صورت‌بندی صوری مبانی ریاضیات' },
  { title: 'On Formally Undecidable Propositions...', author: 'Kurt Gödel', field: 'منطق و مبانی', contribution: 'حدود اثبات‌پذیری در دستگاه‌های صوری' },
  { title: 'The Logic of Scientific Discovery', author: 'Karl Popper', field: 'فلسفه علم', contribution: 'فرضیه، آزمون و ابطال‌پذیری' },
  { title: 'Probability Theory: The Logic of Science', author: 'E. T. Jaynes', field: 'استدلال احتمالاتی', contribution: 'نگاه احتمالاتی به استنتاج و عدم قطعیت' },
  { title: 'Causality', author: 'Judea Pearl', field: 'استدلال علّی', contribution: 'مدل‌های علّی، مداخله و counterfactual' }
]);

export class ShaynReasoningCore {
  constructor() {
    this.version = '2.0.0';
    this.principles = [...SHAYN_REASONING_PRINCIPLES];
    this.sciences = SHAYN_REASONING_SCIENCES.map(item => ({ ...item, topics: [...item.topics] }));
    this.books = SHAYN_REASONING_BOOKS.map(item => ({ ...item }));
  }

  status() {
    return {
      id: 'reasoning',
      name: 'هسته استدلال',
      version: this.version,
      strength: 100,
      sciences: this.sciences.map(item => ({ ...item, topics: [...item.topics] })),
      books: this.books.map(item => ({ ...item })),
      principles: [...this.principles],
      methods: [
        'propositional',
        'chain',
        'case-analysis',
        'constraint-checking',
        'consistency-checking',
        'exhaustive-enumeration',
        'counting',
        'clock-enumeration',
        'permutation-search',
        'truth-table',
        'arithmetic-validation',
        'result-verification',
        'justification'
      ]
    };
  }

  knowledgeMap() {
    return {
      sciences: this.sciences.map(item => ({ ...item, topics: [...item.topics] })),
      books: this.books.map(item => ({ ...item }))
    };
  }

  isReasoningTask(text) {
    const value = normalize(text);
    return /(?:منطق|استدلال|معما|اگر|درستگو|راستگو|دروغگو|اثبات|تناقض|شرط|حالت.?ها|چند حالت|کدام گزینه|چرا|چگونه|نتیجه بگیر|ساعت|زمان|hh:?mm|چهار رقم|رقم متفاوت|شمارش|چند بار|ترتیب|صف|جایگاه|احتمال|احتمالات|محاسبه|حساب کن|چندتا|چند تا)/.test(value);
  }

  isClockCountingTask(text) {
    const value = normalize(text);
    return /(?:ساعت دیجیتال|ساعت ۲۴|ساعت 24|hh:?mm|چهار رقم.*متفاوت|رقم.*متفاوت.*زمان|بازه.?ی ۲۴|بازه.?ی 24|00:00.*23:59|23:59.*00:00)/.test(value);
  }

  solveDistinctDigits24Hour() {
    const validTimes = [];
    for (let hour = 0; hour < 24; hour += 1) {
      for (let minute = 0; minute < 60; minute += 1) {
        const display = `${String(hour).padStart(2, '0')}${String(minute).padStart(2, '0')}`;
        if (new Set(display).size === 4) {
          validTimes.push(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
        }
      }
    }
    return {
      count: validTimes.length,
      method: 'exhaustive-enumeration-00:00-to-23:59',
      condition: 'هر چهار رقم باید متفاوت باشند',
      verified: validTimes.length === 644,
      validTimes
    };
  }

  solveCountingTask(text) {
    if (this.isClockCountingTask(text)) return this.solveDistinctDigits24Hour();
    return null;
  }

  // Generic exhaustive search. Each candidate is accepted only when every
  // supplied constraint passes; therefore it cannot silently ignore a rule.
  enumerate(items, constraints = []) {
    const list = Array.isArray(items) ? items : [];
    const rules = Array.isArray(constraints) ? constraints : [];
    const valid = [];
    for (const candidate of list) {
      const checks = rules.map(rule => {
        try {
          if (typeof rule === 'function') return Boolean(rule(candidate));
          if (rule && typeof rule.check === 'function') return Boolean(rule.check(candidate));
          return true;
        } catch (_) {
          return false;
        }
      });
      if (checks.every(Boolean)) valid.push(candidate);
    }
    return { valid, count: valid.length, checked: list.length };
  }

  permutations(items) {
    const source = Array.isArray(items) ? [...items] : [];
    if (source.length <= 1) return [source];
    const out = [];
    const used = Array(source.length).fill(false);
    const path = [];
    const visit = () => {
      if (path.length === source.length) {
        out.push([...path]);
        return;
      }
      for (let i = 0; i < source.length; i += 1) {
        if (used[i]) continue;
        used[i] = true;
        path.push(source[i]);
        visit();
        path.pop();
        used[i] = false;
      }
    };
    visit();
    return out;
  }

  solveOrdering(items, constraints = []) {
    const candidates = this.permutations(items);
    return this.enumerate(candidates, constraints);
  }

  truthAssignments(names, predicate) {
    const items = Array.isArray(names) ? unique(names.map(String)) : [];
    if (!items.length || typeof predicate !== 'function') return [];
    const total = 2 ** items.length;
    const valid = [];
    for (let mask = 0; mask < total; mask += 1) {
      const assignment = {};
      items.forEach((name, i) => { assignment[name] = Boolean(mask & (1 << i)); });
      let ok = false;
      try { ok = Boolean(predicate(assignment)); } catch (_) { ok = false; }
      if (ok) valid.push(assignment);
    }
    return valid;
  }

  solveExactlyOneTruth(names, statements) {
    const items = Array.isArray(names) ? names.map(String) : [];
    const rules = Array.isArray(statements) ? statements : [];
    return this.truthAssignments(items, (assignment) => {
      const truthCount = items.reduce((n, name) => n + (assignment[name] ? 1 : 0), 0);
      if (truthCount !== 1) return false;
      return rules.every((rule) => {
        if (typeof rule?.evaluate !== 'function') return true;
        const statementTruth = Boolean(rule.evaluate(assignment));
        const speakerTruth = Boolean(assignment[rule.speaker]);
        return statementTruth === speakerTruth;
      });
    });
  }

  validateConstraints(candidate, constraints = []) {
    const failed = [];
    for (const constraint of Array.isArray(constraints) ? constraints : []) {
      try {
        if (typeof constraint === 'function' && !constraint(candidate)) failed.push('constraint');
        else if (constraint && typeof constraint.check === 'function' && !constraint.check(candidate)) {
          failed.push(constraint.name || 'constraint');
        }
      } catch (_) {
        failed.push(constraint?.name || 'constraint-error');
      }
    }
    return { valid: failed.length === 0, failed };
  }

  verifyResult(result, verifier) {
    try {
      const ok = typeof verifier === 'function' ? Boolean(verifier(result)) : true;
      return { ok, result, verifiedAt: new Date().toISOString() };
    } catch (error) {
      return { ok: false, result, error: String(error?.message || error) };
    }
  }

  calculate(expression) {
    // Deliberately restricted arithmetic evaluator: numbers and + - * / % ** and parentheses.
    const source = normalize(expression).replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '');
    if (!/^[0-9+\\-*/%().\s*]+$/.test(source)) {
      return { ok: false, error: 'unsupported-expression' };
    }
    try {
      const value = Function('"use strict"; return (' + source + ')')();
      if (!isFiniteNumber(value)) return { ok: false, error: 'non-finite-result' };
      return { ok: true, value: Number(value) };
    } catch (_) {
      return { ok: false, error: 'invalid-expression' };
    }
  }

  buildJustification(steps = [], conclusion = '') {
    return {
      steps: Array.isArray(steps) ? steps.filter(Boolean) : [],
      conclusion: String(conclusion || '').trim(),
      requiresEvidence: true
    };
  }
}

export const shaynReasoningCore = new ShaynReasoningCore();

if (typeof window !== 'undefined') {
  window.shaynReasoningCore = shaynReasoningCore;
}
