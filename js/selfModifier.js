const SELF_MOD_DB = 'shayn-self-mod-v1';
const SNAPSHOT_STORE = 'snapshots';
const PROPOSAL_STORE = 'proposals';
const ALLOWED = new Set((window.ShaynCodeRepository?.files || []).filter(Boolean));

function openSelfModDB() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(SELF_MOD_DB, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) db.createObjectStore(SNAPSHOT_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(PROPOSAL_STORE)) db.createObjectStore(PROPOSAL_STORE, { keyPath: 'id' });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function put(store, value) {
  const db = await openSelfModDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(value);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}
async function get(store, id) {
  const db = await openSelfModDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const q = tx.objectStore(store).get(id);
    q.onsuccess = () => resolve(q.result || null);
    q.onerror = () => reject(q.error);
  });
}

function isAllowed(path) {
  return typeof path === 'string' && (ALLOWED.has(path) || path === 'index.html' || path === 'styles.css' || path === 'sw.js');
}

async function requestChange({ path, content, reason = 'تغییر پیشنهادی شاین' }) {
  if (!isAllowed(path)) throw new Error('فایل خارج از مخزن شاین مجاز نیست.');
  if (typeof content !== 'string' || !content.trim()) throw new Error('محتوای جدید خالی است.');
  const id = 'proposal-' + Date.now();
  const proposal = { id, path, content, reason, createdAt: new Date().toISOString(), status: 'pending' };
  await put(PROPOSAL_STORE, proposal);
  window.dispatchEvent(new CustomEvent('shayn:self-change-proposed', { detail: proposal }));
  return proposal;
}

async function approveChange(id) {
  const proposal = await get(PROPOSAL_STORE, id);
  if (!proposal || proposal.status !== 'pending') throw new Error('درخواست تغییر پیدا نشد.');
  if (!window.ShaynCodeRepository) throw new Error('مخزن کد آماده نیست.');

  const current = (await window.ShaynCodeRepository.list()).find(f => f.path === proposal.path);
  const snapshot = {
    id: 'snapshot-' + Date.now(),
    proposalId: id,
    path: proposal.path,
    content: current?.content || '',
    createdAt: new Date().toISOString()
  };
  await put(SNAPSHOT_STORE, snapshot);

  if (window.ShaynRecovery?.prepareChange) window.ShaynRecovery.prepareChange('تغییر کد: ' + proposal.path);

  const ok = await new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = e => resolve(!!e.data?.ok);
    navigator.serviceWorker?.controller?.postMessage({
      type: 'SHAYN_APPLY_CODE',
      path: proposal.path,
      content: proposal.content
    }, [channel.port2]);
    setTimeout(() => resolve(false), 8000);
  });

  if (!ok) {
    proposal.status = 'failed';
    proposal.error = 'فعال‌سازی توسط Service Worker انجام نشد.';
    await put(PROPOSAL_STORE, proposal);
    throw new Error(proposal.error);
  }

  await new Promise((resolve, reject) => {
    const finish = async () => {
      try {
        await new Promise(r => setTimeout(r, 120));
        await window.ShaynCodeRepository?.updateLocalFile?.(proposal.path, proposal.content, 'self-modifier-approved');
        proposal.status = 'applied';
        proposal.appliedAt = new Date().toISOString();
        await put(PROPOSAL_STORE, proposal);
        resolve();
      } catch (e) { reject(e); }
    };
    finish();
  });

  return proposal;
}

async function rollbackLastCodeChange() {
  const db = await openSelfModDB();
  const snapshot = await new Promise((resolve, reject) => {
    const tx = db.transaction(SNAPSHOT_STORE, 'readonly');
    const q = tx.objectStore(SNAPSHOT_STORE).getAll();
    q.onsuccess = () => resolve((q.result || []).sort((a,b) => b.createdAt.localeCompare(a.createdAt))[0] || null);
    q.onerror = () => reject(q.error);
  });
  if (!snapshot) return false;
  const ok = await new Promise(resolve => {
    const channel = new MessageChannel();
    channel.port1.onmessage = e => resolve(!!e.data?.ok);
    navigator.serviceWorker?.controller?.postMessage({ type:'SHAYN_APPLY_CODE', path:snapshot.path, content:snapshot.content }, [channel.port2]);
    setTimeout(() => resolve(false), 8000);
  });
  if (ok) {
    await window.ShaynRecovery?.markHealthy?.();
    return true;
  }
  return false;
}

async function proposeInstruction(instruction, planner) {
  const text = String(instruction || '').trim();
  if (!text) throw new Error('دستور تغییر خالی است.');
  if (typeof planner !== 'function') throw new Error('موتور پیشنهاد تغییر آماده نیست.');
  return planner(text);
}

window.ShaynSelfModifier = {
  requestChange,
  proposeInstruction,
  approveChange,
  rollbackLastCodeChange,
  getProposal: id => get(PROPOSAL_STORE, id)
};
