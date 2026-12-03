// js/router.js
import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';

export class Router {
  constructor() {
    this.capabilityRegistry = getCapabilityRegistry();
    this.taskManager = taskManager;
  }

  // Extract text from request (string or object)
  _extractText(request) {
    if (typeof request === 'string') return request;
    if (request && typeof request === 'object') {
      return request.text || request.message || request.input || String(request);
    }
    return String(request);
  }

  // Request Understanding - determine request type
  understandRequest(request) {
    const text = this._extractText(request);
    const lowerRequest = text.toLowerCase().trim();

    if (this._isActionRequest(lowerRequest)) {
      return 'action';
    }
    else if (lowerRequest.includes('chat') ||
        lowerRequest.includes('سلام') ||
        lowerRequest.includes('سلام علیکم') ||
        lowerRequest.includes('می‌خوام با تو صحبت کنم') ||
        lowerRequest.includes('سلام، خودت را معرفی کن') ||
        lowerRequest.includes('معرفی')) {
      return 'chat';
    }
    else if (lowerRequest.includes('ترجمه') ||
             lowerRequest.includes('ترجم') ||
             lowerRequest.includes('ترجم کن')) {
      return 'translation';
    }
    else if (lowerRequest.includes('نوشتن') ||
             lowerRequest.includes('نویس') ||
             lowerRequest.includes('متن') ||
             lowerRequest.includes('متن بنویس') ||
             lowerRequest.includes('یک متن')) {
      return 'writing';
    }
    else if (lowerRequest.includes('صدا') ||
             lowerRequest.includes('صدا بزن') ||
             lowerRequest.includes('صدا بده')) {
      return 'voice';
    }
    else if (lowerRequest.includes('تصویر') ||
             lowerRequest.includes('عکس') ||
             lowerRequest.includes('عکس بزن') ||
             lowerRequest.includes('تصویر بزن')) {
      return 'vision';
    }
    else if (lowerRequest.includes('فایل') ||
             lowerRequest.includes('فایل بفرست') ||
             lowerRequest.includes('فایل بارگذاری کن')) {
      return 'file';
    }
    else if (lowerRequest.includes('موقعیت') ||
             lowerRequest.includes('موقعیت جغرافیایی') ||
             lowerRequest.includes('location')) {
      return 'location';
    }
    else {
      return 'unsupported';
    }
  }

  // Find capability by type name in registry object
  _findCapability(requestType) {
    const typeMap = {
      'action': 'Purchase',
      'chat': 'Chat',
      'translation': 'Translation',
      'writing': 'Writing',
      'voice': 'Voice',
      'vision': 'Vision',
      'file': 'TXT',
      'location': 'Location'
    };
    const capName = typeMap[requestType];
    if (capName && this.capabilityRegistry[capName]) {
      return this.capabilityRegistry[capName];
    }
    return null;
  }

  _isActionRequest(text) {
    const actionWords = [
      'بخر', 'بخرش', 'خرید', 'خریدش', 'رزرو', 'رزروش', 'ثبت کن',
      'انجام بده', 'انجامش بده', 'پیدا کن', 'مقایسه کن', 'سفارش بده',
      'book', 'buy', 'purchase', 'order', 'reserve', 'checkout'
    ];
    return actionWords.some(word => text.includes(word));
  }

  // AI Router - route request to appropriate capability
  routeRequest(request) {
    const requestType = this.understandRequest(request);

    if (requestType === 'unsupported') {
      return {
        success: false,
        error: 'Request type not supported. Please use chat, translation, writing, vision, file, voice, or location.'
      };
    }

    // Find the appropriate capability
    const capability = this._findCapability(requestType);

    if (!capability || !capability.enabled) {
      return {
        success: false,
        error: `Capability "${requestType}" is not available or disabled.`
      };
    }

    // Create a task and route to the capability
    const taskId = this.taskManager.createTask(request, requestType);

    return {
      success: true,
      taskId,
      capability
    };
  }
}
