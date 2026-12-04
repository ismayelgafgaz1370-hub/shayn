  const apiKeyInput = $('groqApiKey');
  const HISTORY_KEY = 'shayn.chat_history';
  const API_KEY = 'shayn.groq_api_key';
  let history = [];
  let sending = false;
  let activeRequestController = null;
  let powerEpoch = 0;
  let pendingImage = null;

  // Use the browser's visual viewport as the source of truth on mobile.
  // Keep the app fitted to it at all times; keyboard detection only adjusts spacing.
  (() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let raf = 0;
    let wasKeyboardOpen = false;
    const syncViewport = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const height = Math.max(1, Math.round(viewport.height));
        const top = Math.max(0, Math.round(viewport.offsetTop || 0));
        const layoutHeight = Math.max(
          document.documentElement.clientHeight || 0,
          window.innerHeight || 0
        );
        const keyboardOpen = layoutHeight - (height + top) > 90;
        const root = document.documentElement;
        root.style.setProperty('--shayn-viewport-height', height + 'px');
        root.style.setProperty('--shayn-viewport-top', top + 'px');
        root.classList.add('visual-viewport-ready');
        root.classList.toggle('keyboard-open', keyboardOpen);

        // Keep the bottom of the chat attached to the top edge of the
        // keyboard while it opens/closes. Do not disturb the user's scroll
        // position except during the keyboard transition itself.
        if (keyboardOpen && !wasKeyboardOpen) {
          requestAnimationFrame(() => {
            messagesEl?.scrollTo({ top: messagesEl.scrollHeight, behavior: 'auto' });
          });
        }
        wasKeyboardOpen = keyboardOpen;
      });
    };
    viewport.addEventListener('resize', syncViewport, { passive: true });
    viewport.addEventListener('scroll', syncViewport, { passive: true });
    window.addEventListener('resize', syncViewport, { passive: true });
    window.addEventListener('orientationchange', syncViewport, { passive: true });
    syncViewport();
  })();
