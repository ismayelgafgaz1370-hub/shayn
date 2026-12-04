  const apiKeyInput = $('groqApiKey');
  const HISTORY_KEY = 'shayn.chat_history';
  const API_KEY = 'shayn.groq_api_key';
  let history = [];
  let sending = false;
  let activeRequestController = null;
  let powerEpoch = 0;
  let pendingImage = null;

  // Single mobile-keyboard viewport controller.
  // The app never moves; only its height follows the visual viewport.
  (() => {
    const root = document.documentElement;
    const updateVisualHeight = () => {
      const vv = window.visualViewport;
      const height = vv ? vv.height : window.innerHeight;
      root.style.setProperty('--shayn-visual-height', Math.max(1, Math.round(height)) + 'px');
    };

    updateVisualHeight();

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateVisualHeight, { passive: true });
    }
    window.addEventListener('resize', updateVisualHeight, { passive: true });
    window.addEventListener('orientationchange', updateVisualHeight, { passive: true });
  })();

