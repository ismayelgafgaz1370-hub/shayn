const recoveryStyle = document.createElement('style');
recoveryStyle.textContent = `
.recovery-status{padding:9px 10px;border:1px solid var(--border);border-radius:10px;background:var(--surface);font-size:12px;line-height:1.7}.recovery-actions{display:flex;gap:8px;margin-top:9px}.recovery-actions .btn{flex:1}.recovery-note{white-space:pre-wrap;max-height:110px;overflow:auto;padding:9px;border-radius:10px;background:var(--surface);color:var(--muted);font-size:11px;line-height:1.7}`;
document.head.appendChild(recoveryStyle);

/* Shayn Recovery Guard
 * Local safety layer for approved self-updates.
 * It snapshots non-secret runtime state and can request Service Worker rollback.
 */
const RECOVERY_KEY = 'shayn.recovery.v1';
const RECOVERY_MAX = 5;
const SECRET_HINT = /(api[_-]?key|token|password|secret|private|seed|credential)/i;

function safeRead() {
  const state = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || SECRET_HINT.test(key)) continue;
    try { state[key] = localStorage.getItem(key); } catch (_) {}
  }
  return state;
}
function readRecovery() {
  try {
    const v = JSON.parse(localStorage.getItem(RECOVERY_KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch (_) { return {}; }
}
function writeRecovery(v) {
  localStorage.setItem(RECOVERY_KEY, JSON.stringify(v));
}
function listBackups() {
  const r = readRecovery();
  return Array.isArray(r.backups) ? r.backups : [];
}
function createBackup(label = 'پشتیبان دستی') {
  const r = readRecovery();
  const backup = {
    id: 'backup_' + Date.now(),
    label: String(label),
    createdAt: new Date().toISOString(),
    state: safeRead()
  };
  r.backups = [backup, ...listBackups()].slice(0, RECOVERY_MAX);
  r.lastBackupId = backup.id;
  r.lastBackupAt = backup.createdAt;
  writeRecovery(r);
  return backup;
}
function restoreBackup(backup) {
  if (!backup?.state) return false;
  const currentKeys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && !SECRET_HINT.test(key)) currentKeys.push(key);
  }
  currentKeys.forEach(k => localStorage.removeItem(k));
  Object.entries(backup.state).forEach(([k,v]) => {
    try { localStorage.setItem(k, v); } catch (_) {}
  });
  return true;
}
async function requestServiceWorkerRollback() {
  try {
    const reg = await navigator.serviceWorker?.ready;
    reg?.active?.postMessage({ type: 'SHAYN_ROLLBACK_TO_STABLE' });
    return true;
  } catch (_) { return false; }
}
async function rollback(reason = 'خطای غیرمنتظره') {
  const r = readRecovery();
  const backup = listBackups()[0];
  if (!backup) return false;
  restoreBackup(backup);
  r.lastRollbackAt = new Date().toISOString();
  r.lastRollbackReason = String(reason);
  r.pending = null;
  writeRecovery(r);
  await requestServiceWorkerRollback();
  return true;
}
function prepareChange(label = 'تغییر تأییدشده') {
  const r = readRecovery();
  const backup = createBackup('قبل از تغییر: ' + label);
  r.pending = {
    label: String(label),
    backupId: backup.id,
    startedAt: Date.now(),
    healthyBy: Date.now() + 45000
  };
  writeRecovery(r);
  return backup;
}
async function markHealthy() {
  const r = readRecovery();
  if (r.pending) {
    r.lastHealthyAt = new Date().toISOString();
    r.pending = null;
    writeRecovery(r);
  }
  try { localStorage.setItem('shayn.recovery.heartbeat', String(Date.now())); } catch (_) {}
  try { const reg = await navigator.serviceWorker?.ready; reg?.active?.postMessage({ type: 'SHAYN_CLEAR_ROLLBACK' }); } catch (_) {}
}
function shouldAutoRecover() {
  const r = readRecovery();
  return r.autoRecover !== false;
}
async function startupCheck() {
  const r = readRecovery();
  if (!r.pending || !shouldAutoRecover()) return;
  const age = Date.now() - Number(r.pending.startedAt || 0);
  if (age < 45000) return;
  await rollback('تغییر قبلی سلامت شاین را تأیید نکرد.');
  setTimeout(() => location.reload(), 100);
}

window.ShaynRecovery = {
  createBackup,
  prepareChange,
  markHealthy,
  rollback,
  listBackups,
  getState: readRecovery,
  setAutoRecover(enabled) {
    const r = readRecovery();
    r.autoRecover = !!enabled;
    writeRecovery(r);
  }
};

startupCheck().catch(() => {});
window.addEventListener('load', () => setTimeout(markHealthy, 1200));
