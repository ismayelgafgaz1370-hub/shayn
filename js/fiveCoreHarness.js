// Shayn Five-Core Evaluation Harness v1.0.0
// Pure regression harness: it does not call network services or modify application state.
import { createShaynFiveCorePipeline } from './requestPipeline.js';

const CASES = [
  { name: 'chat', input: 'سلام شاین، حالت خوبه؟', intent: 'chat', type: 'text' },
  { name: 'image', input: 'یک تصویر از یک شهر آینده‌نگر بساز', intent: 'image_generation', type: 'image' },
  { name: 'green-banana-image', input: 'عکس یه موز سبز روی درخت بده', intent: 'image_generation', type: 'image' },
  { name: 'web', input: 'قیمت فعلی دلار را بررسی کن', intent: 'web_search', type: 'text' },
  { name: 'research', input: 'درباره این موضوع یک گزارش جامع تهیه کن', intent: 'research', type: 'text' },
  { name: 'voice', input: 'این متن را با صدا بخوان', intent: 'voice', type: 'audio' }
];

function fakeAgent(intent, instruction) {
  const type = intent === 'image_generation' ? 'image' : intent === 'voice' ? 'audio' : 'text';
  if (type === 'image') return { output: 'data:image/png;base64,TEST', test: true };
  if (type === 'audio') return { output: 'data:audio/wav;base64,TEST', test: true };
  return { output: 'خروجی آزمایشی برای: ' + instruction.slice(0, 80), test: true };
}

export async function runShaynFiveCoreEvaluation() {
  const pipeline = createShaynFiveCorePipeline({ agentExecutor: fakeAgent });
  const results = [];
  for (const test of CASES) {
    try {
      const result = await pipeline.run(test.input);
      const c2 = result.cores.core2;
      const c3 = result.cores.core3;
      const pass = c2.intent === test.intent && c2.agent === null && result.renderType === test.type &&
        c3.agent && c3.instruction && result.cores.core1.decision === null && result.cores.core1.agent === null;
      results.push({ ...test, pass, detectedIntent: c2.intent, renderType: result.renderType, agent: c3.agent, trace: result.trace });
    } catch (error) {
      results.push({ ...test, pass: false, error: String(error?.message || error) });
    }
  }
  return { version: '1.0.0', passed: results.filter(x => x.pass).length, total: results.length, ok: results.every(x => x.pass), results };
}

if (typeof window !== 'undefined') window.runShaynFiveCoreEvaluation = runShaynFiveCoreEvaluation;
