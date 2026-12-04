  const apiKeyInput = $('groqApiKey');
  const HISTORY_KEY = 'shayn.chat_history';
  const API_KEY = 'shayn.groq_api_key';
  let history = [];
  let sending = false;
  let activeRequestController = null;
  let powerEpoch = 0;
  let pendingImage = null;

  // Android handles keyboard viewport resizing through the page viewport.
  // Keep the chat in normal document flow so the top stays anchored and only
  // the available height shrinks when the keyboard opens.

