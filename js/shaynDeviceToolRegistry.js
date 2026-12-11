/**
 * Shayn Device & Keyless Tool Bridge
 * Browser-first, no API keys.
 *
 * This layer exposes capabilities that the browser or an optional Android bridge
 * can legitimately provide. It never pretends that GitHub Pages has unrestricted
 * access to the phone. Sensitive actions remain user-mediated unless a native
 * ShaynAndroid bridge explicitly implements the operation and Android grants it.
 */
import { shaynAndroidBridge } from './shaynAndroidBridge.js?v=1';

const KEY = 'shayn.device_tools.v1';

const hasAndroid = () => typeof window !== 'undefined' && !!window.ShaynAndroid;
const native = async (method, payload = {}) => {
  if (!hasAndroid()) return null;
  try {
    if (method === 'callPhone') return (await shaynAndroidBridge.call(payload.phone)).result;
    if (method === 'sendSms') return (await shaynAndroidBridge.sms(payload.phone, payload.message)).result;
    if (typeof window.ShaynAndroid[method] !== 'function') return null;
    return await window.ShaynAndroid[method](payload);
  } catch (error) {
    throw new Error('Android Bridge: ' + String(error?.message || error));
  }
};

const normalizePhone = (value) => String(value || '').trim().replace(/[^+\d*#]/g, '');

class ShaynDeviceToolRegistry {
  constructor() {
    this.version = '1.0.0';
    this.tools = new Map([
      ['phone.call', { name:'تماس تلفنی', mode:'native-or-dialer', keyless:true, sensitive:true }],
      ['sms.send', { name:'ارسال پیامک', mode:'native-or-sms-composer', keyless:true, sensitive:true }],
      ['location.get', { name:'موقعیت مکانی', mode:'browser-geolocation', keyless:true, sensitive:true }],
      ['camera.capture', { name:'دوربین', mode:'browser-media', keyless:true, sensitive:true }],
      ['microphone.capture', { name:'میکروفون', mode:'browser-media', keyless:true, sensitive:true }],
      ['share.open', { name:'اشتراک‌گذاری', mode:'web-share', keyless:true, sensitive:false }],
      ['clipboard.read', { name:'خواندن کلیپ‌بورد', mode:'clipboard-api', keyless:true, sensitive:true }],
      ['clipboard.write', { name:'نوشتن کلیپ‌بورد', mode:'clipboard-api', keyless:true, sensitive:false }],
      ['notifications.show', { name:'اعلان', mode:'notifications-api', keyless:true, sensitive:false }],
      ['file.pick', { name:'انتخاب فایل', mode:'file-input', keyless:true, sensitive:true }],
      ['storage.local', { name:'ذخیره‌سازی محلی', mode:'local-storage', keyless:true, sensitive:false }],
      ['device.info', { name:'اطلاعات پایه دستگاه', mode:'browser', keyless:true, sensitive:false }]
    ]);
  }

  list() {
    return [...this.tools.entries()].map(([id, meta]) => ({ id, ...meta }));
  }

  get(id) { return this.tools.get(id) || null; }

  async call(id, payload = {}) {
    const tool = this.get(id);
    if (!tool) throw new Error('ابزار ناشناخته: ' + id);

    if (id === 'phone.call') return this.callPhone(payload);
    if (id === 'sms.send') return this.sendSms(payload);
    if (id === 'location.get') return this.getLocation();
    if (id === 'camera.capture') return this.getMedia({ video:true, audio:false });
    if (id === 'microphone.capture') return this.getMedia({ video:false, audio:true });
    if (id === 'share.open') return this.share(payload);
    if (id === 'clipboard.read') return this.readClipboard();
    if (id === 'clipboard.write') return this.writeClipboard(payload.text);
    if (id === 'notifications.show') return this.notify(payload);
    if (id === 'file.pick') return this.pickFiles(payload);
    if (id === 'storage.local') return this.storage(payload);
    if (id === 'device.info') return this.deviceInfo();
    throw new Error('اجرای ابزار پشتیبانی نمی‌شود: ' + id);
  }

  async callPhone({ phone } = {}) {
    const number = normalizePhone(phone);
    if (!number) throw new Error('شماره تلفن مشخص نشده است.');
    const result = await native('callPhone', { phone:number });
    if (result != null) return { ok:true, native:true, result };
    window.location.href = 'tel:' + encodeURIComponent(number);
    return { ok:true, native:false, userAction:true, message:'صفحه تماس تلفنی دستگاه باز شد.' };
  }

  async sendSms({ phone, message = '' } = {}) {
    const number = normalizePhone(phone);
    if (!number) throw new Error('شماره تلفن مشخص نشده است.');
    const text = String(message);
    const result = await native('sendSms', { phone:number, message:text });
    if (result != null) return { ok:true, native:true, result };
    const body = encodeURIComponent(text);
    window.location.href = 'sms:' + encodeURIComponent(number) + '?body=' + body;
    return { ok:true, native:false, userAction:true, message:'صفحه پیامک دستگاه باز شد؛ ارسال نهایی با خودت است.' };
  }

  getLocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('موقعیت مکانی در این دستگاه/مرورگر در دسترس نیست.'));
      navigator.geolocation.getCurrentPosition(
        p => resolve({ ok:true, latitude:p.coords.latitude, longitude:p.coords.longitude, accuracy:p.coords.accuracy }),
        e => reject(new Error('دسترسی موقعیت مکانی رد شد یا در دسترس نیست: ' + e.message)),
        { enableHighAccuracy:true, timeout:15000, maximumAge:0 }
      );
    });
  }

  async getMedia({ video=false, audio=false } = {}) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('دوربین/میکروفون در این مرورگر در دسترس نیست.');
    return navigator.mediaDevices.getUserMedia({ video, audio });
  }

  async share({ title='شاین', text='', url='' } = {}) {
    if (!navigator.share) throw new Error('اشتراک‌گذاری سیستمی در این مرورگر در دسترس نیست.');
    await navigator.share({ title, text, ...(url ? {url} : {}) });
    return { ok:true };
  }

  async readClipboard() {
    if (!navigator.clipboard?.readText) throw new Error('خواندن کلیپ‌بورد در این مرورگر مجاز نیست.');
    return { ok:true, text:await navigator.clipboard.readText() };
  }

  async writeClipboard(text='') {
    if (!navigator.clipboard?.writeText) throw new Error('نوشتن کلیپ‌بورد در این مرورگر مجاز نیست.');
    await navigator.clipboard.writeText(String(text));
    return { ok:true };
  }

  async notify({ title='شاین', body='' } = {}) {
    if (!('Notification' in window)) throw new Error('اعلان در این مرورگر در دسترس نیست.');
    let permission = Notification.permission;
    if (permission === 'default') permission = await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('مجوز اعلان داده نشد.');
    new Notification(title, { body:String(body) });
    return { ok:true };
  }

  async pickFiles({ accept='', multiple=true } = {}) {
    const input = document.createElement('input');
    input.type='file'; input.multiple=!!multiple; input.accept=String(accept);
    return new Promise(resolve => {
      input.onchange=() => resolve({ ok:true, files:[...(input.files||[])].map(f => ({
        name:f.name, type:f.type, size:f.size, lastModified:f.lastModified, file:f
      })) });
      input.click();
    });
  }

  storage({ action='get', key='', value=null } = {}) {
    if (!key) throw new Error('کلید ذخیره‌سازی مشخص نشده است.');
    if (action === 'set') { localStorage.setItem(key, JSON.stringify(value)); return {ok:true}; }
    if (action === 'remove') { localStorage.removeItem(key); return {ok:true}; }
    try { return {ok:true, value:JSON.parse(localStorage.getItem(key) || 'null')}; }
    catch (_) { return {ok:true, value:localStorage.getItem(key)}; }
  }

  deviceInfo() {
    return {
      ok:true,
      platform:navigator.platform || '',
      userAgent:navigator.userAgent || '',
      language:navigator.language || '',
      online:navigator.onLine,
      screen:{ width:screen.width, height:screen.height, pixelRatio:window.devicePixelRatio || 1 },
      androidBridge:hasAndroid()
    };
  }

  capabilities() {
    return {
      keyless:true,
      browserNative:true,
      androidBridge:hasAndroid(),
      androidBridgeAdapter:shaynAndroidBridge.status(),
      tools:this.list().map(x => ({
        ...x,
        available:
          x.id === 'location.get' ? !!navigator.geolocation :
          x.id === 'camera.capture' || x.id === 'microphone.capture' ? !!navigator.mediaDevices?.getUserMedia :
          x.id === 'share.open' ? !!navigator.share :
          x.id === 'clipboard.read' || x.id === 'clipboard.write' ? !!navigator.clipboard :
          x.id === 'notifications.show' ? ('Notification' in window) :
          true
      }))
    };
  }
}

export const shaynDeviceToolRegistry = new ShaynDeviceToolRegistry();
if (typeof window !== 'undefined') {
  window.ShaynDeviceTools = shaynDeviceToolRegistry;
  window.ShaynKeylessTools = shaynDeviceToolRegistry;
}
