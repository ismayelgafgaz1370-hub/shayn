// Shayn Reasoning Core — built-in reasoning discipline for the main brain.
// Focus: propositional logic, chained inference, exhaustive case checking,
// constraint satisfaction, and explicit justification.
// This module is deterministic and does not replace the language model; it
// gives the main core a structured reasoning path before producing an answer.

const normalize = (value) => String(value ?? '')
  .normalize('NFKC')
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\u200c\u200d]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export const SHAYN_REASONING_PRINCIPLES = Object.freeze([
  'منطق گزاره‌ای: تشخیص درست/غلط بودن گزاره‌ها و پیامدهای آن‌ها',
  'استدلال زنجیره‌ای: دنبال کردن نتیجه از یک گزاره تا گزاره بعدی',
  'بررسی حالت‌ها: آزمون منظم فرض‌های ممکن به جای حدس',
  'رعایت قیود: حفظ همه شروط مسئله در تمام مراحل',
  'سازگاری: حذف حالت‌هایی که با یکدیگر تناقض دارند',
  'نتیجه‌گیری حداقلی: فقط نتیجه‌ای که شواهد کافی برای آن وجود دارد',
  'توضیح‌پذیری: ارائه مسیر استدلال و دلیل نتیجه نهایی'
]);

export class ShaynReasoningCore {
  constructor() {
    this.version = '1.0.0';
    this.principles = [...SHAYN_REASONING_PRINCIPLES];
  }

  status() {
    return {
      id: 'reasoning',
      name: 'هسته استدلال',
      version: this.version,
      principles: [...this.principles],
      methods: ['propositional', 'chain', 'case-analysis', 'constraint-checking', 'consistency-checking', 'justification']
    };
  }

  isReasoningTask(text) {
    const value = normalize(text);
    return /(?:منطق|استدلال|معما|اگر|درستگو|راستگو|دروغگو|اثبات|تناقض|شرط|حالت.?ها|چند حالت|کدام گزینه|چرا|چگونه|نتیجه بگیر)/.test(value);
  }

  truthAssignments(names, predicate) {
    const items = Array.isArray(names) ? names.map(String) : [];
    if (!items.length || typeof predicate !== 'function') return [];
    const total = 2 ** items.length;
    const valid = [];
    for (let mask = 0; mask < total; mask += 1) {
      const assignment = {};
      items.forEach((name, i) => { assignment[name] = Boolean(mask & (1 << i)); });
      if (predicate(assignment)) valid.push(assignment);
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
      if (typeof constraint === 'function' && !constraint(candidate)) failed.push('constraint');
      else if (constraint && typeof constraint.check === 'function' && !constraint.check(candidate)) {
        failed.push(constraint.name || 'constraint');
      }
    }
    return { valid: failed.length === 0, failed };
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
