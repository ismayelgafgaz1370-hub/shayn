  const apiKeyInput = $('groqApiKey');
  const HISTORY_KEY = 'shayn.chat_history';
  const API_KEY = 'shayn.groq_api_key';
  let history = [];
  let sending = false;
  let activeRequestController = null;
  let powerEpoch = 0;
  let pendingImage = null;

  // Mobile keyboard controller: move the complete Shayn app upward
  // by exactly the amount covered by the keyboard.
  (() => {
    const root = document.documentElement;

    const updateKeyboardOffset = () => {
      const vv = window.visualViewport;
      const keyboardHeight = vv
        ? Math.max(0, window.innerHeight - (vv.height + vv.offsetTop))
        : 0;

      root.style.setProperty(
        '--shayn-keyboard-height',
        Math.round(keyboardHeight) + 'px'
      );
    };

    updateKeyboardOffset();

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateKeyboardOffset, { passive: true });
      window.visualViewport.addEventListener('scroll', updateKeyboardOffset, { passive: true });
    }

    window.addEventListener('resize', updateKeyboardOffset, { passive: true });
    window.addEventListener('orientationchange', updateKeyboardOffset, { passive: true });
  })();
