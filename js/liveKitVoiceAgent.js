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
  return Boolean(config.serverUrl && config.tokenEndpoint);
}

export async function connectLiveKit(options = {}) {
  const config = { ...readConfig(), ...options };
  if (!config.serverUrl || !config.tokenEndpoint) {
    throw new Error('برای مکالمه زنده LiveKit، آدرس سرور و Token Endpoint را در تنظیمات وارد کن.');
  }

  const livekit = await getLiveKitModule();
  const tokenResponse = await fetch(config.tokenEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      roomName: config.roomName || 'shayn-personal',
      participantName: config.participantName || 'shayn-user',
      agentName: config.agentName || config.agentName
    })
  });
  if (!tokenResponse.ok) throw new Error('دریافت توکن LiveKit ناموفق بود: ' + tokenResponse.status);
  const tokenData = await tokenResponse.json();
  const serverUrl = tokenData.server_url || tokenData.serverUrl || config.serverUrl;
  const token = tokenData.participant_token || tokenData.participantToken || tokenData.token;
  if (!serverUrl || !token) throw new Error('Token Endpoint توکن معتبر LiveKit برنگرداند.');

  const room = new livekit.Room({
    adaptiveStream: true,
    dynacast: true
  });
  await room.connect(serverUrl, token);

  // Publish both tracks so a remote Voice/Vision Agent can receive the live stream.
  await room.localParticipant.setMicrophoneEnabled(options.publishMicrophone !== false);
  await room.localParticipant.setCameraEnabled(options.publishCamera === true);

  return { room, livekit, serverUrl, token };
}

export async function disconnectLiveKit(session) {
  if (!session?.room) return;
  await session.room.disconnect();
}
