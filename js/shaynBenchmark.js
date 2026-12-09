// Shayn Benchmark Engine v290
// Lightweight repeatable evaluation for the cognitive core.
// It measures observable answer quality, not hidden reasoning.

import { shaynCognitiveOrchestrator } from './shaynCognitiveOrchestrator.js?v=287';

export const frontierNineTrackBenchmark = Object.freeze([
 {id:'reasoning',tests:12,target:98},{id:'language',tests:10,target:98},
 {id:'knowledge',tests:12,target:98},{id:'retrieval',tests:10,target:98},
 {id:'coding',tests:12,target:98},{id:'tools',tests:10,target:98},
 {id:'multimodal',tests:8,target:95},{id:'memory',tests:10,target:98},
 {id:'agentic_execution',tests:10,target:98}
]);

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
  return { version: 290, score, passed: results.filter(x => x.ok).length, total: results.length, results, checkedAt: new Date().toISOString() };
}

if (typeof window !== 'undefined') window.shaynBenchmark = { runShaynBenchmark, frontierNineTrackBenchmark };


export function benchmarkScoreCard(results=[]){
 const rows=Array.isArray(results)?results:[];
 const by={};
 for(const r of rows){
  const d=r.domain||'general';
  (by[d]??=[]).push(Number(r.score)||0);
 }
 const dimensions=Object.fromEntries(Object.entries(by).map(([k,v])=>[k,{
  score:Math.round(v.reduce((a,b)=>a+b,0)/v.length),
  tests:v.length,
  passed:v.filter(x=>x>=70).length
 }]));
 const overall=rows.length?Math.round(rows.reduce((a,r)=>a+(Number(r.score)||0),0)/rows.length):0;
 return {overall,dimensions,reproducible:true,measured:rows.length>0,rule:'فقط نتیجه اجرای واقعی آزمون معتبر است.'};
}
