  const apiKeyInput = $('groqApiKey');
  const HISTORY_KEY = 'shayn.chat_history';
  const API_KEY = 'shayn.groq_api_key';
  let history = [];
  let sending = false;
  let activeRequestController = null;
  let powerEpoch = 0;
  let pendingImage = null;

  // Keep the app pinned to the top of the visual viewport and resize only its
  // available height. This prevents Android's keyboard from pushing the whole
  // chat upward while keeping the composer above the keyboard.
  (() => {
    const setViewportHeight = () => {
      const vv = window.visualViewport;
      const height = vv ? vv.height : window.innerHeight;
      document.documentElement.style.setProperty('--shayn-viewport-height', height + 'px');
      window.scrollTo(0, 0);
    };
    setViewportHeight();
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', setViewportHeight, { passive: true });
    }
    window.addEventListener('resize', setViewportHeight, { passive: true });
  })();

