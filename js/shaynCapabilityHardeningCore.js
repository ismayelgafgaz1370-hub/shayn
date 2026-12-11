/**
 * Shayn Capability Hardening Core
 * Cross-capability reliability layer for Core #1.
 * Browser-safe, keyless where the underlying capability is keyless.
 * Never fabricates unavailable permissions, cloud access, or native control.
 */

const now = () => new Date().toISOString();
const safe = (fn, fallback = null) => { try { return fn(); } catch (_) { return fallback; } };

class ShaynCapabilityHardeningCore {
  constructor() {
    this.version = '1.0.0';
    this.history = [];
    this.maxHistory = 100;
    this.retryPolicy = { attempts: 3, baseDelayMs: 250, maxDelayMs: 2000 };
  }

  record(event) {
    const item = { ...event, at: now() };
    this.history.push(item);
    if (this.history.length > this.maxHistory) this.history.splice(0, this.history.length - this.maxHistory);
    return item;
  }

  async retry(task, options = {}) {
    const attempts = Math.max(1, Number(options.attempts || this.retryPolicy.attempts));
    const base = Math.max(0, Number(options.baseDelayMs || this.retryPolicy.baseDelayMs));
    const max = Math.max(base, Number(options.maxDelayMs || this.retryPolicy.maxDelayMs));
    let lastError = null;
    for (let i = 1; i <= attempts; i++) {
      try {
        const result = await task(i);
        this.record({ type:'retry', success:true, attempt:i });
        return { ok:true, result, attempts:i };
      } catch (error) {
        lastError = error;
        this.record({ type:'retry', success:false, attempt:i, error:String(error?.message || error) });
        if (i < attempts) {
          const delay = Math.min(max, base * (2 ** (i - 1)));
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    return { ok:false, error:String(lastError?.message || lastError || 'unknown-error'), attempts };
  }

  async executeTool(registry, id, payload = {}, options = {}) {
    if (!registry || typeof registry.call !== 'function') {
      return { ok:false, error:'tool-registry-unavailable', verified:false };
    }
    const meta = typeof registry.get === 'function' ? registry.get(id) : null;
    if (!meta) return { ok:false, error:'unknown-tool', tool:id, verified:false };

    const approvalRequired = !!meta.sensitive;
    if (approvalRequired && options.approved !== true) {
      return {
        ok:false, pendingApproval:true, tool:id,
        message:'برای این ابزار حساس، تأیید صریح کاربر لازم است.',
        verified:false
      };
    }

    const result = await this.retry(
      () => registry.call(id, payload),
      { attempts: options.attempts || (meta.sensitive ? 1 : 3) }
    );

    const verified = !!result.ok && result.result != null;
    this.record({ type:'tool', tool:id, ok:!!result.ok, verified, attempts:result.attempts });
    return { ...result, tool:id, verified };
  }

  capabilityMatrix() {
    const nav = safe(() => navigator, {});
    const win = safe(() => window, {});
    const has = (x) => !!x;
    return {
      browser: {
        fetch: typeof fetch === 'function',
        storage: has(nav.storage) || typeof localStorage !== 'undefined',
        clipboard: has(nav.clipboard),
        share: has(nav.share),
        notifications: typeof win.Notification !== 'undefined',
        geolocation: has(nav.geolocation),
        media: has(nav.mediaDevices?.getUserMedia),
        speechTts: has(win.speechSynthesis),
        speechStt: has(win.SpeechRecognition || win.webkitSpeechRecognition),
        filePicker: typeof document !== 'undefined'
      },
      shayn: {
        deviceTools: has(win.ShaynDeviceTools),
        androidBridge: has(win.ShaynAndroid),
        reasoningSuperCore: has(win.ShaynReasoningSuperCore),
        rhetoricWritingCore: has(win.ShaynRhetoricWritingCore)
      },
      cloud: {
        note: 'کلیدها و مجوزهای سرویس‌های ابری باید جداگانه بررسی شوند؛ این لایه آن‌ها را جعل نمی‌کند.'
      }
    };
  }

  healthCheck() {
    const matrix = this.capabilityMatrix();
    const flat = [
      ...Object.entries(matrix.browser).filter(([,v]) => typeof v === 'boolean'),
      ...Object.entries(matrix.shayn).filter(([,v]) => typeof v === 'boolean')
    ];
    const available = flat.filter(([,v]) => v).length;
    const total = flat.length;
    return {
      ok: available > 0,
      score: total ? Math.round((available / total) * 100) : 0,
      available,
      total,
      matrix,
      recentEvents: this.history.slice(-10)
    };
  }

  verifyResult(result, kind = 'generic') {
    if (result == null) return { ok:false, reason:'empty-result', kind };
    if (typeof result === 'string') return { ok:result.trim().length > 0, reason:result.trim() ? null : 'empty-string', kind };
    if (typeof result === 'object') {
      if ('ok' in result && result.ok === false) return { ok:false, reason:result.error || 'operation-failed', kind };
      return { ok:true, reason:null, kind };
    }
    return { ok:true, reason:null, kind };
  }

  getStatus() {
    return { version:this.version, historySize:this.history.length, retryPolicy:{...this.retryPolicy}, health:this.healthCheck() };
  }
}

export const shaynCapabilityHardeningCore = new ShaynCapabilityHardeningCore();
if (typeof window !== 'undefined') {
  window.ShaynCapabilityHardeningCore = shaynCapabilityHardeningCore;
}
