/**
 * Shayn Android Bridge Adapter
 * Web-side contract for an optional native Android shell.
 *
 * It does not create Android permissions by itself. A native host may expose
 * window.ShaynAndroid with any of the supported methods; this adapter normalizes
 * capability discovery, permission state, and safe invocation for Core #1.
 */
const VERSION = '1.0.0';

const nativeObject = () => {
  try { return typeof window !== 'undefined' ? window.ShaynAndroid : null; } catch (_) { return null; }
};

const methodAliases = {
  call: ['callPhone','makeCall','call'],
  sms: ['sendSms','sendSMS','sms'],
  camera: ['openCamera','captureCamera','camera'],
  microphone: ['openMicrophone','captureMicrophone','microphone'],
  location: ['getLocation','location'],
  share: ['share','openShare'],
  notification: ['notify','showNotification','notification'],
  openApp: ['openApp','launchApp'],
  deviceInfo: ['deviceInfo','getDeviceInfo'],
  permission: ['requestPermission','requestPermissions'],
  permissionState: ['permissionState','getPermissionState'],
  background: ['runInBackground','scheduleBackground'],
  file: ['pickFile','pickFiles']
};

const findMethod = (kind) => {
  const api = nativeObject();
  if (!api) return null;
  for (const name of (methodAliases[kind] || [])) {
    if (typeof api[name] === 'function') return api[name].bind(api);
  }
  return null;
};

const normalizeResult = (kind, result) => ({
  ok: true,
  native: true,
  kind,
  result: result ?? null,
  at: new Date().toISOString()
});

class ShaynAndroidBridgeAdapter {
  constructor() {
    this.version = VERSION;
    this.lastCalls = [];
    this.maxHistory = 50;
  }

  available() { return !!nativeObject(); }

  methods() {
    const out = {};
    for (const kind of Object.keys(methodAliases)) out[kind] = !!findMethod(kind);
    return out;
  }

  capabilities() {
    return {
      available: this.available(),
      version: this.version,
      methods: this.methods(),
      note: 'مجوزهای واقعی را Android تعیین می‌کند؛ مرورگر به‌تنهایی مجوز سیستمی ایجاد نمی‌کند.'
    };
  }

  async invoke(kind, payload = {}, options = {}) {
    const fn = findMethod(kind);
    if (!fn) throw new Error('Android Bridge برای «' + kind + '» در دسترس نیست.');
    if (options.signal?.aborted) throw new Error('عملیات توسط کاربر لغو شد.');
    const started = Date.now();
    const result = await fn(payload);
    const item = { kind, durationMs:Date.now()-started, ok:true, at:new Date().toISOString() };
    this.lastCalls.push(item);
    if (this.lastCalls.length > this.maxHistory) this.lastCalls.shift();
    return normalizeResult(kind, result);
  }

  async requestPermission(permission, options = {}) {
    return this.invoke('permission', { permission }, options);
  }

  async permissionState(permission, options = {}) {
    try { return await this.invoke('permissionState', { permission }, options); }
    catch (_) { return { ok:false, native:false, permission, state:'unknown' }; }
  }

  async call(phone, options = {}) {
    return this.invoke('call', { phone }, options);
  }

  async sms(phone, message, options = {}) {
    return this.invoke('sms', { phone, message }, options);
  }

  async openCamera(options = {}) { return this.invoke('camera', options); }
  async openMicrophone(options = {}) { return this.invoke('microphone', options); }
  async location(options = {}) { return this.invoke('location', options); }
  async share(payload = {}, options = {}) { return this.invoke('share', payload, options); }
  async notify(payload = {}, options = {}) { return this.invoke('notification', payload, options); }
  async openApp(packageName, options = {}) { return this.invoke('openApp', { packageName }, options); }
  async deviceInfo(options = {}) { return this.invoke('deviceInfo', {}, options); }
  async runInBackground(payload = {}, options = {}) { return this.invoke('background', payload, options); }
  async pickFiles(payload = {}, options = {}) { return this.invoke('file', payload, options); }

  status() {
    return {
      version:this.version,
      available:this.available(),
      capabilities:this.capabilities(),
      recentCalls:[...this.lastCalls]
    };
  }
}

export const shaynAndroidBridge = new ShaynAndroidBridgeAdapter();
if (typeof window !== 'undefined') window.ShaynAndroidBridge = shaynAndroidBridge;
