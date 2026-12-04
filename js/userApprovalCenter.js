class UserApprovalCenter {
  constructor() {
    this.pending = new Map();
  }

  requestApproval(data = {}) {
    const id = crypto.randomUUID?.() || String(Date.now());
    const operation = String(data.operation || '');
    // Routine AI requests use a key explicitly configured by the owner.
    // They must not be blocked by a manual approval flow on every message.
    const routineApiCall = /^api_call:(Chat|Translation|Writing)$/.test(operation);
    const x = {
      id,
      ...data,
      status: routineApiCall ? 'approved' : 'pending',
      granted: routineApiCall,
      createdAt: new Date().toISOString()
    };
    this.pending.set(id, x);
    if (!routineApiCall) {
      window.dispatchEvent(new CustomEvent('shayn:approval-required', { detail: x }));
    }
    return x;
  }

  approve(id) {
    const x = this.pending.get(id);
    if (!x || x.status !== 'pending') return null;
    x.status = 'approved';
    x.granted = true;
    x.resolvedAt = new Date().toISOString();
    return x;
  }

  reject(id, reason = 'rejected') {
    const x = this.pending.get(id);
    if (!x || x.status !== 'pending') return null;
    x.status = 'rejected';
    x.granted = false;
    x.reason = reason;
    x.resolvedAt = new Date().toISOString();
    return x;
  }

  cancel(id) {
    return this.reject(id, 'cancelled');
  }

  getPendingApprovals() {
    return [...this.pending.values()].filter(x => x.status === 'pending');
  }

  getApprovalDetails(id) {
    return this.pending.get(id) || null;
  }
}

export const userApprovalCenter = new UserApprovalCenter();
