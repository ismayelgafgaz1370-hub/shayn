// HotelResearchAgent: researches Tehran hotel listings and prices through Brave Search.
// It reports only source-backed prices and never claims a reservation was made.
class HotelResearchAgent {
  _key() {
    return (localStorage.getItem('shayn.api.search') || window.SHAYN_SEARCH_API_KEY || '').trim();
  }

  _isHotelRequest(text) {
    return /(هتل|hotel|اقامتگاه)/i.test(String(text || ''));
  }

  async _search(query, key) {
    const url = 'https://api.search.brave.com/res/v1/web/search?q=' + encodeURIComponent(query) + '&count=10&country=ir&search_lang=fa';
    const response = await fetch(url, {
      method: 'GET',
      headers: { 'Accept': 'application/json', 'X-Subscription-Token': key }
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error('خطای سرویس جست‌وجو (' + response.status + '). ' + detail.slice(0, 180));
    }
    return response.json();
  }

  async research(requestData = {}) {
    const request = String(requestData.text || requestData.message || requestData || '').trim();
    if (!this._isHotelRequest(request)) return null;
    const key = this._key();
    if (!key) {
      return {
        success: false,
        status: 'requires_search_api_key',
        response: 'درخواست جست‌وجوی هتل را تشخیص دادم، اما کلید موتور جست‌وجو تنظیم نشده است. از تنظیمات شاین، بخش «کلیدهای سرویس»، کلید معتبر Brave Search API را در فیلد Search API وارد و ذخیره کن؛ بعد دوباره همین دستور را بفرست. بدون دسترسی به موتور جست‌وجوی زنده، قیمت هتل‌ها را حدس نمی‌زنم.'
      };
    }

    const queries = [
      'قیمت رزرو هتل تهران قیمت هر شب',
      'هتل های تهران قیمت اتاق رزرو آنلاین',
      'قیمت هتل های تهران سایت رسمی رزرو'
    ];
    const all = [];
    const errors = [];
    for (const query of queries) {
      try {
        const data = await this._search(query, key);
        const results = data?.web?.results || [];
        for (const item of results) {
          const url = item.url || '';
          if (!url || !/^https?:\/\//i.test(url)) continue;
          const title = String(item.title || '').trim();
          const description = String(item.description || '').trim();
          const signature = url.toLowerCase();
          if (!all.some(x => x.url.toLowerCase() === signature)) {
            all.push({ title, description, url });
          }
        }
      } catch (error) {
        errors.push(error.message);
      }
    }

    if (!all.length) {
      return {
        success: false,
        status: 'search_failed',
        response: errors[0] || 'نتیجه قابل اتکایی از جست‌وجوی هتل‌ها دریافت نشد. بعداً دوباره تلاش کن.'
      };
    }

    const lines = all.slice(0, 18).map((item, index) =>
      (index + 1) + '. ' + (item.title || 'نتیجه هتل') + '\n' +
      (item.description || 'توضیحات یا قیمت در نتیجه جست‌وجو درج نشده است.') + '\n' +
      'منبع: ' + item.url
    );
    return {
      success: true,
      status: 'research_completed',
      response:
        'نتایج جست‌وجوی زنده هتل‌های تهران را جمع‌آوری کردم. قیمت‌هایی که در متن منبع صریحاً ذکر نشده‌اند، قابل تأیید نیستند و باید در صفحه رزرو بررسی شوند. قیمت نهایی به تاریخ ورود و خروج، تعداد نفرات و نوع اتاق بستگی دارد.\n\n' +
        lines.join('\n\n') +
        '\n\nبرای استخراج قیمت دقیق و قابل مقایسه، تاریخ ورود و خروج و تعداد نفرات را هم مشخص کن. این جست‌وجو رزرو انجام نداده است.'
    };
  }
}

export const hotelResearchAgent = new HotelResearchAgent();
