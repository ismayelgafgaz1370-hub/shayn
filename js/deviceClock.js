// Hidden device clock/calendar service. No visible UI is created.
const STORAGE_KEY = 'shayn.device_clock.v1';
const MAX_SYNC_AGE = 6 * 60 * 60 * 1000;
const readAnchor = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); }
  catch (_) { return {}; }
};
let anchor = readAnchor();
let offsetMs = Number(anchor.offsetMs) || 0;
let lastSyncAt = Number(anchor.syncedAt) || 0;
let trustedEpoch = Number(anchor.trustedEpoch) || 0;
let trustedDeviceEpoch = Number(anchor.deviceEpoch) || 0;
let sessionAnchorPerf = performance.now();
let sessionAnchorEpoch = Date.now() + offsetMs;

function nowEpoch() {
  const elapsed = performance.now() - sessionAnchorPerf;
  const monotonicNow = sessionAnchorEpoch + elapsed;
  const deviceNow = Date.now() + offsetMs;
  // Keep monotonic time through the current app session if the wall clock is adjusted.
  return Math.abs(deviceNow - monotonicNow) > 120000 ? monotonicNow : deviceNow;
}
function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      offsetMs, syncedAt:lastSyncAt, trustedEpoch:nowEpoch(),
      deviceEpoch:Date.now(), timezone:Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    }));
  } catch (_) {}
}
async function sync() {
  if (!navigator.onLine) return { synced:false, reason:'offline' };
  try {
    const response = await fetch('./?shayn_clock_sync=' + Date.now(), {
      method:'HEAD', cache:'no-store', credentials:'same-origin'
    });
    const serverDate = response.headers.get('Date');
    if (!serverDate) return { synced:false, reason:'no-server-date' };
    const serverEpoch = Date.parse(serverDate);
    if (!Number.isFinite(serverEpoch)) return { synced:false, reason:'invalid-server-date' };
    // Compensate for half the measured round trip to approximate server time at receipt.
    const roundTrip = Math.max(0, Math.min(10000, Date.now() - requestStartedAt));
    const deviceEpoch = Date.now();
    offsetMs = serverEpoch + roundTrip / 2 - deviceEpoch;
    lastSyncAt = deviceEpoch;
    trustedEpoch = serverEpoch + roundTrip / 2;
    trustedDeviceEpoch = deviceEpoch;
    sessionAnchorEpoch = Date.now() + offsetMs;
    sessionAnchorPerf = performance.now();
    persist();
    return { synced:true, timezone:Intl.DateTimeFormat().resolvedOptions().timeZone || '' };
  } catch (error) {
    return { synced:false, reason:error?.message || 'network-error' };
  }
}
let requestStartedAt = 0;
function syncNow() { requestStartedAt = Date.now(); return sync(); }
function getNow() { return new Date(nowEpoch()); }
function getCalendar() {
  const date = getNow();
  return {
    iso:date.toISOString(),
    unix:date.getTime(),
    timezone:Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    localDate:date.toLocaleDateString('fa-IR-u-nu-latn'),
    localTime:date.toLocaleTimeString('fa-IR-u-nu-latn'),
    weekday:date.toLocaleDateString('fa-IR',{weekday:'long'}),
    year:date.getFullYear(), month:date.getMonth()+1, day:date.getDate(),
    hour:date.getHours(), minute:date.getMinutes(), second:date.getSeconds()
  };
}
const api = Object.freeze({
  getNow, getCalendar, sync:syncNow,
  getStatus:() => ({ synced:lastSyncAt>0, lastSyncAt, ageMs:lastSyncAt?Date.now()-lastSyncAt:null, online:navigator.onLine, timezone:Intl.DateTimeFormat().resolvedOptions().timeZone || '' })
});
Object.defineProperty(window,'ShaynClock',{value:api,configurable:false,writable:false});
window.addEventListener('online',syncNow);
window.addEventListener('pageshow',()=>{ if (!lastSyncAt || Date.now()-lastSyncAt>MAX_SYNC_AGE) syncNow(); });
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'&&(!lastSyncAt||Date.now()-lastSyncAt>MAX_SYNC_AGE))syncNow(); });
syncNow();
