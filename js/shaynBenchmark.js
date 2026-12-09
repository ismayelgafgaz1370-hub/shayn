// Shayn Benchmark Engine v283
// Lightweight repeatable evaluation for the cognitive core.
// It measures observable answer quality, not hidden reasoning.

import { shaynCognitiveOrchestrator } from './shaynCognitiveOrchestrator.js?v=282';

export async function runShaynBenchmark(generate, options = {}) {
  const suite = shaynCognitiveOrchestrator.benchmarkSuite();
  const limit = Math.max(1, Math.min(suite.length, Number(options.limit || suite.length)));
  const results = [];
  for (const test of suite.slice(0, limit)) {
    const started = Date.now();
    try {
      const result = await generate(test.prompt, test);
      const text = typeof result === 'string' ? result : result?.text || '';
      const gate = shaynCognitiveOrchestrator.qualityGate(text, test.prompt, { domain: test.domain });
      results.push({ ...test, ok: gate.pass, score: gate.score, issues: gate.issues, latencyMs: Date.now() - started });
    } catch (error) {
      results.push({ ...test, ok: false, score: 0, issues: ['exception'], error: error?.message || String(error), latencyMs: Date.now() - started });
    }
  }
  const score = results.length ? Math.round(results.reduce((sum, item) => sum + item.score, 0) / results.length) : 0;
  return { version: 283, score, passed: results.filter(x => x.ok).length, total: results.length, results, checkedAt: new Date().toISOString() };
}

if (typeof window !== 'undefined') window.shaynBenchmark = { runShaynBenchmark };
