// Central API-key manager for Shayn/Luna.
// Test keys are stored locally only; never hard-code them in source files.
const PREFIX = 'shayn.api.';
const NAMES = ['groq','search','image','realtime','communication','shopping','travel','finance','iot'];
export const apiKeyManager = {
  names() { return [...NAMES]; },
  get(name) { return (localStorage.getItem(PREFIX + name) || '').trim(); },
  set(name, value) { if (!NAMES.includes(name)) throw new Error('Unknown API key: ' + name); localStorage.setItem(PREFIX + name, String(value || '').trim()); },
  remove(name) { localStorage.removeItem(PREFIX + name); },
  has(name) { return Boolean(this.get(name)); },
  status() { return Object.fromEntries(NAMES.map(n => [n, this.has(n)])); }
};
