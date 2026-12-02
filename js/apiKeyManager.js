// Central API-key manager for Shayn/Luna.
// Test keys stay on the local device; never hard-code real keys in source.
const PREFIX = 'shayn.api.';
const NAMES = ['groq','search','image','realtime','communication','shopping','travel','finance','iot'];
export const apiKeyManager = {
  names() { return [...NAMES]; },
  get(name) {
    if (!NAMES.includes(name)) return '';
    if (name === 'groq') return (localStorage.getItem(PREFIX+'groq') || localStorage.getItem('shayn.groq_api_key') || window.GROQ_API_KEY || '').trim();
    return (localStorage.getItem(PREFIX+name) || window['SHAYN_'+name.toUpperCase()+'_API_KEY'] || '').trim();
  },
  set(name,value) {
    if (!NAMES.includes(name)) throw new Error('Unknown API key: '+name);
    const v=String(value||'').trim();
    localStorage.setItem(PREFIX+name,v);
    if (name==='groq') localStorage.setItem('shayn.groq_api_key',v);
  },
  remove(name) {
    localStorage.removeItem(PREFIX+name);
    if(name==='groq') localStorage.removeItem('shayn.groq_api_key');
  },
  has(name){ return Boolean(this.get(name)); },
  status(){ return Object.fromEntries(NAMES.map(n=>[n,this.has(n)])); }
};
