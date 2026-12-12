// Honest capability registry: only explicitly registered executable tools can run.
// A capability label is not proof that an implementation exists.
import { getCapabilityRegistry } from './capabilityRegistry.js';

const toolRegistry = new Map();

export function registerTool(name, toolImpl, metadata = {}) {
  const id = String(name || '').trim();
  if (!id || typeof toolImpl !== 'function') {
    throw new TypeError('ثبت ابزار به نام و تابع اجرایی واقعی نیاز دارد.');
  }
  const capability = getCapabilityRegistry()[id];
  if (!capability || capability.status !== 'enabled' || capability.enabled === false) return false;

  toolRegistry.set(id, {
    ...capability,
    ...metadata,
    name: id,
    execute: async (...args) => {
      const result = await toolImpl(...args);
      if (result === undefined) throw new Error('ابزار ' + id + ' خروجی قابل استفاده‌ای برنگرداند.');
      if (result && typeof result === 'object' && (result.success === false || result.ok === false)) {
        throw new Error(result.error || result.message || ('اجرای ابزار ' + id + ' ناموفق بود.'));
      }
      return result;
    }
  });
  return true;
}

export function unregisterTool(name) {
  return toolRegistry.delete(String(name || '').trim());
}

export function getToolRegistry() {
  return Object.fromEntries(toolRegistry.entries());
}

export async function executeTool(name, ...args) {
  const tool = toolRegistry.get(String(name || '').trim());
  if (!tool) throw new Error('ابزار اجرایی واقعی برای «' + name + '» ثبت نشده است.');
  return tool.execute(...args);
}
