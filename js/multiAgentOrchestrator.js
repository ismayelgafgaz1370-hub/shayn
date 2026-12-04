// MultiAgentOrchestrator: Manages the coordination, delegation, and synthesis of multiple specialized Agents.
import { accessManager } from './accessManager.js';
import { securityGuard } from './securityGuard.js';
import { userApprovalCenter } from './userApprovalCenter.js';
import { emergencyStop } from './emergencyStop.js';
import { activityMonitor } from './activityMonitor.js';
import { priorityResourceManager } from './priorityResourceManager.js';
import { retryFallbackEngine } from './retryFallbackEngine.js';
import { toolManager } from './toolManager.js';
import { purchaseAgent } from './purchaseAgent.js';
import { hotelResearchAgent } from './hotelResearchAgent.js';

export class MultiAgentOrchestrator {
  constructor() {
    this.agents = new Map();
    this.executions = new Map();
    this.isInitialized = false;
  }

  // Register a new agent for a capability
  registerAgent(capabilityName, agentImpl) {
    this.agents.set(capabilityName, agentImpl);
    return true;
  }

  // Get registered agent for a capability
  getAgent(capabilityName) {
    return this.agents.get(capabilityName);
  }

  // Main delegation entry point: Router -> Orchestrator -> Agent -> Tool/API -> Result
  async delegateTask(requestData, capability) {
    const taskId = Date.now().toString() + Math.random().toString(36).slice(2);

    // 1. Emergency Stop check
    if (emergencyStop.isEmergencyStopped?.()) {
      activityMonitor.startActivity?.(taskId, {
        stage: 'در حال بررسی دستور',
        detail: 'دستور دریافت شد و در حال بررسی امنیت و مسیر اجراست.',
        capability: capability?.name || 'unknown',
        request: requestData.text || requestData,
        status: 'stopped',
        startedAt: new Date().toISOString()
      });
      return {
        success: false,
        status: 'stopped',
        error: 'Emergency Stop is active. All operations are halted.'
      };
    }

    // 2. Log activity start
    activityMonitor.startActivity?.(taskId, {
      capability: capability?.name || 'unknown',
      request: requestData.text || requestData,
      startedAt: new Date().toISOString()
    });

    try {
      // 3. Security check
      const securityCheck = await securityGuard.checkSecurity?.({
        capability: capability?.name,
        request: requestData.text || requestData,
        requiredAPI: capability?.requiredAPI
      });
      if (!securityCheck?.allowed) {
        activityMonitor.updateActivityStatus?.(taskId, 'blocked', {
          stage: 'متوقف شد',
          detail: securityCheck?.error || 'اجرای مأموریت توسط بررسی امنیتی متوقف شد.',
          error: securityCheck?.error || 'Security check failed.'
        });
        return {
          success: false,
          status: 'blocked',
          error: securityCheck?.error || 'Security check failed.'
        };
      }

      activityMonitor.updateActivityStatus?.(taskId, 'running', { stage:'بررسی دسترسی', detail:'در حال بررسی دسترسی‌ها و سرویس‌های لازم.' });

      // 4. Permission check
      if (capability?.requiredPermissions && capability.requiredPermissions.length > 0) {
        const permissionCheck = await accessManager.checkPermission?.(
          capability.requiredPermissions
        );
        if (!permissionCheck?.granted) {
          activityMonitor.updateActivityStatus?.(taskId, 'requires_permission', {
            error: `Missing permissions: ${capability.requiredPermissions.join(', ')}`
          });
          return {
            success: false,
            status: 'requires_permission',
            error: `Missing permissions: ${capability.requiredPermissions.join(', ')}`
          };
        }
      }

      // 5. Approval check for sensitive operations (Groq API, financial, etc.)
      if (capability?.requiredAPI === 'Groq' || capability?.name === 'Chat' || capability?.name === 'Translation' || capability?.name === 'Writing') {
        const approval = await userApprovalCenter.requestApproval?.({
          operation: `api_call:${capability.name}`,
          reason: `Using ${capability.requiredAPI} API for ${capability.name}`,
          requestData
        });
        if (!approval?.granted) {
          activityMonitor.updateActivityStatus?.(taskId, 'requires_approval', {
            error: 'User approval required for API operation.'
          });
          return {
            success: false,
            status: 'requires_approval',
            error: 'User approval required for API operation.'
          };
        }
      }

      activityMonitor.updateActivityStatus?.(taskId, 'running', { stage:'اجرای مأموریت', detail:`در حال اجرای Agent مربوط به ${capability?.name || 'مأموریت'} است.` });

      // 6. Find and execute agent
      const agent = this.agents.get(capability?.name) || this.agents.get(capability?.key) || (capability?.name === 'Action Agent' ? this.agents.get('Action') : null);
      if (!agent) {
        activityMonitor.updateActivityStatus?.(taskId, 'unsupported', {
          error: `No agent registered for capability: ${capability?.name}`
        });
        return {
          success: false,
          status: 'unsupported',
          error: `No agent registered for capability: ${capability?.name}`
        };
      }

      // 7. Execute with retry/fallback
      let result;
      try {
        result = await agent.execute?.(requestData, capability) ||
          await agent.handle?.(requestData, capability) ||
          await agent.process?.(requestData, capability);
      } catch (retryError) {
        // Try fallback
        const fallback = await retryFallbackEngine.executeFallback?.(
          retryError,
          capability.name,
          requestData
        );
        if (fallback?.success) {
          activityMonitor.updateActivityStatus?.(taskId, 'completed_fallback', {
            result: fallback.result,
            completedAt: new Date().toISOString()
          });
          return {
            success: true,
            status: 'success_fallback',
            response: fallback.result,
            taskId
          };
        }
        throw retryError;
      }

      if (result && typeof result === 'object' && result.success === false) {
        const blockedStatus = result.status || 'requires_configuration';
        activityMonitor.updateActivityStatus?.(taskId, blockedStatus, {
          stage: 'نیازمند تکمیل دسترسی',
          detail: result.response || result.error || 'برای ادامه مأموریت، دسترسی لازم را تکمیل کن.',
          result,
          completedAt: null
        });
        return { ...result, success: false, status: blockedStatus, taskId };
      }

      if (result === undefined || result === null || result === '') {
        if (capability?.name === 'Action' || capability?.name === 'Action Agent') {
          result = 'مأموریت دریافت شد، اما عامل اجرا نتیجه‌ای برنگرداند. شاین خرید یا انجام عملیات را بدون سرویس واقعی تأیید نمی‌کند.';
        } else {
          throw new Error(`Agent ${capability.name} returned no result.`);
        }
      }

      // 8. Log completion
      activityMonitor.updateActivityStatus?.(taskId, 'completed', {
        stage: 'انجام شد',
        detail: 'مأموریت به پایان رسید و نتیجه ثبت شد.',
        result,
        completedAt: new Date().toISOString()
      });

      return {
        success: true,
        status: 'success',
        response: result,
        taskId
      };

    } catch (error) {
      // 9. Log failure
      activityMonitor.updateActivityStatus?.(taskId, 'failed', {
        stage: 'خطا',
        detail: error.message || 'اجرای مأموریت با خطا متوقف شد.',
        error: error.message,
        failedAt: new Date().toISOString()
      });

      return {
        success: false,
        status: 'error',
        error: error.message || 'Unknown error during execution',
        taskId
      };
    }
  }

  // Get execution status
  getExecutionStatus(taskId) {
    return this.executions.get(taskId) || { status: 'unknown' };
  }

  // Initialize default agents for built-in capabilities
  async initialize() {
    if (this.isInitialized) return;

    // --- Action Agent: never claims a transaction completed without a real provider ---
    this.registerAgent('Action', {
      async execute(requestData) {
        const text = requestData?.text || requestData?.message || requestData || '';
        const lower = String(text).toLowerCase();

        // Real web search through the user's own Tavily key.
        // Search requests must be handled before the generic purchase/action path.
        const wantsWebSearch = /(?:سرچ|جستجو|جست‌وجو|اینترنت|وب|خبر|اخبار|آخرین|به ?روز|قیمت|نرخ|دلار|یورو|طلا|سکه|بورس|ارز|بیت ?کوین|اتریوم|قیمت ?لحظه.?ای|نرخ ?لحظه.?ای|what.?s new|search|web search|look up|latest|news|price|rate)/i.test(lower);
        if (wantsWebSearch) {
          // Support both the dedicated Tavily field and the legacy Search API field.
          // Never send a non-Tavily credential to Tavily.
          const candidates = [
            localStorage.getItem('shayn.api.tavily'),
            localStorage.getItem('shayn.api.search'),
            localStorage.getItem('shayn.web_search_api_key'),
            window.SHAYN_TAVILY_API_KEY,
            window.SHAYN_SEARCH_API_KEY
          ];
          const tavilyKey = candidates
            .map(value => String(value || '').trim().replace(/^['"`]|['"`]$/g, ''))
            .find(value => /^tvly-/i.test(value)) || '';

          if (!tavilyKey) {
            return {
              success: false,
              status: 'requires_configuration',
              error: 'کلید Tavily وارد نشده است.'
            };
          }

          if (!/^tvly-/i.test(tavilyKey)) {
            return {
              success: false,
              status: 'invalid_configuration',
              error: 'کلید Tavily نامعتبر است؛ کلید باید با tvly- شروع شود.'
            };
          }

          const response = await fetch('https://api.tavily.com/search', {
            method: 'POST',
            headers: {
              'Authorization': 'Bearer ' + tavilyKey,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              query: String(text),
              search_depth: 'basic',
              max_results: 5,
              include_answer: true
            })
          });

          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            const detail = data?.detail?.error || data?.error?.message || ('HTTP ' + response.status);
            throw new Error('Tavily: ' + detail);
          }

          const results = Array.isArray(data?.results) ? data.results : [];
          if (!results.length && !data?.answer) {
            return 'نتیجه‌ای از جستجوی اینترنتی پیدا نشد.';
          }

          const answer = String(data?.answer || '').trim();
          const sources = results.map((item, index) => {
            const title = String(item?.title || 'منبع ' + (index + 1)).trim();
            const url = String(item?.url || '').trim();
            const content = String(item?.content || '').replace(/\s+/g, ' ').trim().slice(0, 900);
            return (index + 1) + '. ' + title + (url ? '\n' + url : '') + (content ? '\n' + content : '');
          }).join('\n\n');

          return [answer, sources].filter(Boolean).join('\n\n');
        }

        if (/(هتل|hotel|اقامتگاه)/i.test(lower)) {
          return await hotelResearchAgent.research({ ...requestData, text:String(text) });
        }
        const kind = /(بیت ?کوین|bitcoin|btc|اتریوم|ethereum|eth|کریپتو|رمزارز)/i.test(lower) &&
                     /(بخر|خرید|buy|purchase|سفارش)/i.test(lower)
          ? 'crypto_purchase' : 'general_action';
        return await purchaseAgent.executeMission({ ...requestData, text:String(text) }, {kind});
      }
    });

    // --- Chat Agent (requires Groq API) ---
    this.registerAgent('Chat', {
      async execute(requestData, capability) {
        const apiKey = window.GROQ_API_KEY || localStorage.getItem('shayn.groq_api_key');
        if (!apiKey) {
          throw new Error('GROQ_API_KEY is not set. Please configure it in Settings or js/secrets.js.');
        }

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'openai/gpt-oss-20b',
            messages: [
              {
                role: 'system',
                content: 'تو شاین هستی و با کاربر به فارسی طبیعی و دوستانه گفتگو می‌کنی. پیام‌های کوتاه و محاوره‌ای مثل «سلام»، «خوبی؟»، «چطوری؟»، «چه خبر؟»، «ممنون» و «مرسی» را به‌عنوان گفتگوی مستقیم با خودت در نظر بگیر، نه درخواست ترجمه، تعریف لغت یا فرهنگ لغت. اگر کاربر فقط احوالپرسی یا گفتگوی ساده دارد، همان‌طور طبیعی و کوتاه پاسخ بده. فقط وقتی کاربر صریحاً معنی، ترجمه، تعریف یا توضیح یک واژه را خواست، آن را به‌صورت لغت/ترجمه بررسی کن.'
              },
              { role: 'user', content: requestData.text || requestData }
            ],
            temperature: 0.7,
            max_tokens: 1000
          })
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Groq API error (${response.status}): ${errorText}`);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || 'No response from Groq API.';
      }
    });

    // --- Translation Agent (requires Groq API) ---
    this.registerAgent('Translation', {
      async execute(requestData, capability) {
        const apiKey = window.GROQ_API_KEY || localStorage.getItem('shayn.groq_api_key');
        if (!apiKey) {
          throw new Error('GROQ_API_KEY is required for translation.');
        }

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'openai/gpt-oss-20b',
            messages: [{ role: 'user', content: `Translate the following text: "${requestData.text || requestData}"` }],
            temperature: 0.3,
            max_tokens: 1000
          })
        });

        if (!response.ok) {
          throw new Error(`Groq API error (${response.status})`);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || 'No translation result.';
      }
    });

    // --- Writing Agent (requires Groq API) ---
    this.registerAgent('Writing', {
      async execute(requestData, capability) {
        const apiKey = window.GROQ_API_KEY || localStorage.getItem('shayn.groq_api_key');
        if (!apiKey) {
          throw new Error('GROQ_API_KEY is required for writing tasks.');
        }

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'openai/gpt-oss-20b',
            messages: [{ role: 'user', content: `Write/rewrite/correct the following: "${requestData.text || requestData}"` }],
            temperature: 0.7,
            max_tokens: 1000
          })
        });

        if (!response.ok) {
          throw new Error(`Groq API error (${response.status})`);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || 'No writing result.';
      }
    });

    // --- Vision Agent (requires Groq API - Qwen model) ---
    this.registerAgent('Vision', {
      async execute(requestData, capability) {
        const apiKey = window.GROQ_API_KEY || localStorage.getItem('shayn.groq_api_key');
        if (!apiKey) {
          throw new Error('GROQ_API_KEY is required for Vision/Image Analysis. Please configure it in Settings.');
        }

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'qwen/qwen3.8-27b',
            messages: [{
              role: 'user',
              content: requestData.imageDataUrl
                ? [
                    { type: 'text', text: requestData.text || 'این تصویر را بررسی کن و پاسخ بده.' },
                    { type: 'image_url', image_url: { url: requestData.imageDataUrl } }
                  ]
                : (requestData.text || requestData || 'Analyze this image')
            }],
            temperature: 0.7,
            max_tokens: 1000
          })
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Groq API error (${response.status}): ${errorText}`);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || 'No response from Groq Vision API.';
      }
    });

    // --- Image Generation Agent (OpenAI Images API; key stored locally as shayn.api.image) ---
    this.registerAgent('ImageGeneration', {
      async execute(requestData) {
        const apiKey = (localStorage.getItem('shayn.api.image') || window.SHAYN_IMAGE_API_KEY || '').trim();
        if (!apiKey) {
          return {
            success: false,
            status: 'requires_api_key',
            error: 'برای ساخت تصویر، کلید Image API را در تنظیمات شاین وارد و ذخیره کن.'
          };
        }
        const prompt = String(requestData?.text || requestData?.message || requestData || '').trim();
        if (!prompt) throw new Error('توضیح تصویر خالی است.');

        const response = await fetch('https://api.openai.com/v1/images/generations', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + apiKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'gpt-image-2',
            prompt,
            size: '1024x1024',
            quality: 'auto'
          })
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data?.error?.message || ('Image API error (' + response.status + ')'));
        }

        const item = data?.data?.[0];
        const imageDataUrl = item?.b64_json ? ('data:image/png;base64,' + item.b64_json) : (item?.url || '');
        if (!imageDataUrl) throw new Error('سرویس تصویر خروجی تصویری برنگرداند.');

        return {
          success: true,
          status: 'success',
          response: 'تصویر آماده شد.',
          imageDataUrl
        };
      }
    });

    // --- Voice Agent (client-side, no API key) ---
    this.registerAgent('Voice', {
      async execute(requestData, capability) {
        if (!('SpeechSynthesisUtterance' in window)) {
          throw new Error('Speech synthesis not supported in this browser.');
        }
        const utterance = new SpeechSynthesisUtterance(requestData.text || requestData);
        utterance.lang = 'fa-IR';
        window.speechSynthesis.speak(utterance);
        return 'Voice output started.';
      }
    });

    // --- Location Agent (client-side, requires permission) ---
    this.registerAgent('Location', {
      async execute(requestData, capability) {
        if (!navigator.geolocation) {
          throw new Error('Geolocation not supported.');
        }
        const position = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject);
        });
        return `Location: ${position.coords.latitude}, ${position.coords.longitude}`;
      }
    });

    // --- Web Search Agent (requires External Search API key) ---
    this.registerAgent('WebSearch', {
      async execute(requestData, capability) {
        const apiKey = localStorage.getItem('shayn.web_search_api_key');
        if (!apiKey) {
          throw new Error('Web Search API key is required. Please configure it in Settings.');
        }
        throw new Error('Web Search service is not yet integrated. Please configure an external search API key and implement the search endpoint.');
      }
    });

    // --- File agents (client-side) ---
    this.registerAgent('TXT', {
      async execute(requestData, capability) {
        return 'File reading requires user file selection via input element.';
      }
    });

    this.isInitialized = true;
    return true;
  }
}

export const multiAgentOrchestrator = new MultiAgentOrchestrator();
