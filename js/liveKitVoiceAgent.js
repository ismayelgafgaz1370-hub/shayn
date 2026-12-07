let liveKitModulePromise = null;

async function getLiveKitModule() {
  if (!liveKitModulePromise) {
    liveKitModulePromise = import('https://cdn.jsdelivr.net/npm/livekit-client@2.26.2/+esm');
  }
  return liveKitModulePromise;
}

function readConfig() {
  return {
    serverUrl: localStorage.getItem('shayn.livekit_server_url') || '',
    tokenEndpoint: localStorage.getItem('shayn.livekit_token_endpoint') || '',
    agentName: localStorage.getItem('shayn.livekit_agent_name') || 'ShaynVoiceAgent'
  };
}

export function isConfigured() {
  const config = readConfig();
  const tokenEndpoint = String(config.tokenEndpoint || '').trim();
  const isDevTokenServer = /\\.sandbox\\.livekit\\.io$/i.test(tokenEndpoint);
  return Boolean(config.tokenEndpoint && (config.serverUrl || isDevTokenServer));
}

function getDevelopmentTokenServerId(tokenEndpoint) {
  try {
    const url = new URL(tokenEndpoint);
    const match = url.hostname.match(/^(.+)\\.sandbox\\.livekit\\.io$/i);
    return match ? match[1] : '';
  } catch (_) {
    return '';
  }
}

export async function connectLiveKit(options = {}) {
  const config = { ...readConfig(), ...options };
  if (!config.tokenEndpoint) {
    throw new Error('آدرس Token Server یا Token Endpoint لایوکیت را در تنظیمات وارد کن.');
  }

  const livekit = await getLiveKitModule();
  let serverUrl = config.serverUrl || '';
  let token = '';
  const devTokenServerId = getDevelopmentTokenServerId(config.tokenEndpoint);

  if (devTokenServerId && livekit.TokenSource?.developmentTokenServer) {
    try {
      const tokenSource = livekit.TokenSource.developmentTokenServer(devTokenServerId);
      const credentials = await tokenSource.fetch({
        roomName: config.roomName || 'shayn-personal',
        participantName: config.participantName || 'shayn-user',
        agentName: config.agentName || 'ShaynVoiceAgent'
      });
      serverUrl = credentials.serverUrl || credentials.server_url || serverUrl;
      token = credentials.participantToken || credentials.participant_token || credentials.token || '';
    } catch (error) {
      throw new Error('LiveKit Development Token Server توکن نداد: ' + (error?.message || error));
    }
  } else {
    if (!serverUrl) throw new Error('آدرس سرور LiveKit وارد نشده است.');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    let tokenResponse;
    try {
      tokenResponse = await fetch(config.tokenEndpoint, {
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
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error('Token Endpoint پاسخ نداد یا زمان اتصال تمام شد.');
      throw new Error('اتصال به Token Endpoint ناموفق بود: ' + (error?.message || error));
    } finally {
      clearTimeout(timeout);
    }

    if (!tokenResponse.ok) throw new Error('دریافت توکن LiveKit ناموفق بود: ' + tokenResponse.status);
    let tokenData;
    try { tokenData = await tokenResponse.json(); }
    catch (_) { throw new Error('Token Endpoint پاسخ JSON معتبر برنگرداند.'); }

    serverUrl = tokenData.server_url || tokenData.serverUrl || config.serverUrl;
    token = tokenData.participant_token || tokenData.participantToken || tokenData.token || '';
  }

  if (!serverUrl || !token) throw new Error('LiveKit توکن معتبر برنگرداند.');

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
