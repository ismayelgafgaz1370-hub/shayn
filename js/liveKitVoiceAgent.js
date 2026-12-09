let liveKitModulePromise = null;

async function getLiveKitModule() {
  if (!liveKitModulePromise) {
    liveKitModulePromise = import('https://cdn.jsdelivr.net/npm/livekit-client@2.26.2/+esm');
  }
  return liveKitModulePromise;
}

function readConfig() {
  return {
    serverUrl: localStorage.getItem('shayn.livekit_server_url') || 'wss://shayn-cq64t65.livekit.cloud',
    tokenEndpoint: localStorage.getItem('shayn.livekit_token_endpoint') || 'https://shayn-token.jackliuon1991.workers.dev/v1/livekit/token',
    agentName: localStorage.getItem('shayn.livekit_agent_name') || 'shayn'
  };
}

export function isConfigured() {
  const config = readConfig();
  return Boolean(config.serverUrl && config.tokenEndpoint);
}

export async function connectLiveKit(options = {}) {
  const config = { ...readConfig(), ...options };
  if (!config.serverUrl || !config.tokenEndpoint) {
    throw new Error('برای مکالمه زنده LiveKit، آدرس سرور و Token Endpoint را در تنظیمات وارد کن.');
  }

  const livekit = await getLiveKitModule();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  let tokenResponse;
  const endpoints = [config.tokenEndpoint];
  if (/\/livekit\/token$/i.test(config.tokenEndpoint) && !/\/v1\/livekit\/token$/i.test(config.tokenEndpoint)) endpoints.push(config.tokenEndpoint.replace(/\/livekit\/token$/i, '/v1/livekit/token'));
  if (/\/v1\/livekit\/token$/i.test(config.tokenEndpoint)) endpoints.push(config.tokenEndpoint.replace(/\/v1\/livekit\/token$/i, '/livekit/token'));
  let lastTokenError = null;
  for (const endpoint of [...new Set(endpoints)]) {
    try {
      tokenResponse = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomName: config.roomName || 'shayn-personal',
        participantName: config.participantName || 'shayn-user',
        agentName: config.agentName || 'ShaynVoiceAgent'
      }),
      signal: controller.signal,
      cache: 'no-store'
      });
      if (tokenResponse.ok) break;
      lastTokenError = new Error('HTTP ' + tokenResponse.status);
    } catch (error) {
      lastTokenError = error;
      if (error?.name === 'AbortError') break;
    }
  }
  clearTimeout(timeout);
  if (!tokenResponse?.ok) {
    if (lastTokenError?.name === 'AbortError') throw new Error('Token Endpoint پاسخ نداد یا زمان اتصال تمام شد.');
    throw new Error('دریافت توکن LiveKit ناموفق بود: ' + (lastTokenError?.message || 'خطای نامشخص'));
  }
  let tokenData;
  try { tokenData = await tokenResponse.json(); }
  catch (_) { throw new Error('Token Endpoint پاسخ JSON معتبر برنگرداند.'); }

  const serverUrl = tokenData.server_url || tokenData.serverUrl || config.serverUrl;
  const token = tokenData.participant_token || tokenData.participantToken || tokenData.token;
  if (!serverUrl || !token) throw new Error('Token Endpoint توکن معتبر LiveKit برنگرداند.');

  const room = new livekit.Room({
    adaptiveStream: true,
    dynacast: true,
    audioCaptureDefaults: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    },
    publishDefaults: {
      audioPreset: livekit.AudioPresets?.speech
    }
  });

  await room.connect(serverUrl, token);

  // The user's microphone is the upstream audio track.
  await room.localParticipant.setMicrophoneEnabled(options.publishMicrophone !== false, {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true
  }).catch(async () => {
    await room.localParticipant.setMicrophoneEnabled(options.publishMicrophone !== false);
  });

  if (options.publishCamera === true) {
    await room.localParticipant.setCameraEnabled(true);
  }

  return { room, livekit, serverUrl, token, voicePipeline: {
    upstream: 'microphone',
    transport: 'WebRTC/LiveKit',
    downstream: 'remote-audio-track',
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    shaynCore: true
  }};
}

export async function disconnectLiveKit(session) {
  if (!session?.room) return;
  try { await session.room.localParticipant.setMicrophoneEnabled(false); } catch (_) {}
  try { await session.room.localParticipant.setCameraEnabled(false); } catch (_) {}
  await session.room.disconnect();
}
