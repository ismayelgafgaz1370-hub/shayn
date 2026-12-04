  const apiKeyInput = $('groqApiKey');
  const HISTORY_KEY = 'shayn.chat_history';
  const API_KEY = 'shayn.groq_api_key';
  let history = [];
  let sending = false;
  let activeRequestController = null;
  let powerEpoch = 0;
  let pendingImage = null;

  // Mobile keyboard controller: keep the page fixed and lift only the composer
  // by the amount of the keyboard overlay. The top of the chat never moves.
  (() => {
    const root = document.documentElement;
    const composer = document.getElementById('composer');

    const updateKeyboardLayout = () => {
      const vv = window.visualViewport;
      const keyboardHeight = vv
        ? Math.max(0, window.innerHeight - (vv.height + vv.offsetTop))
        : 0;

      root.style.setProperty('--shayn-keyboard-height', Math.round(keyboardHeight) + 'px');

      if (composer) {
        const height = composer.getBoundingClientRect().height;
        root.style.setProperty('--shayn-composer-height', Math.round(height) + 'px');
      }
    };

    updateKeyboardLayout();

    if (window.ResizeObserver && composer) {
      new ResizeObserver(updateKeyboardLayout).observe(composer);
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateKeyboardLayout, { passive: true });
      window.visualViewport.addEventListener('scroll', updateKeyboardLayout, { passive: true });
    }
    window.addEventListener('resize', updateKeyboardLayout, { passive: true });
    window.addEventListener('orientationchange', updateKeyboardLayout, { passive: true });
  })();

