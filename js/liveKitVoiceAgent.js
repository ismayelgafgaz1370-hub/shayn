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
    tokenServerId: localStorage.getItem('shayn.livekit_token_server_id') || '',
    agentName: localStorage.getItem('shayn.livekit_agent_name') || 'ShaynVoiceAgent'
  };
}

export function isConfigured() {
  const config = readConfig();
  return Boolean(config.tokenServerId);
}

export async function connectLiveKit(options = {}) {
  const config = { ...readConfig(), ...options };
  if (!config.tokenServerId) {
    throw new Error('برای مکالمه زنده LiveKit، شناسه Token Server را در تنظیمات وارد کن.');
  }

  const livekit = await getLiveKitModule();
  const tokenSource = livekit.TokenSource.developmentTokenServer(config.tokenServerId);

  const connectionDetails = await tokenSource.fetch({
    roomName: config.roomName || 'shayn-personal',
    participantName: config.participantName || 'shayn-user',
    agentName: config.agentName || 'ShaynVoiceAgent'
  });

  const serverUrl = connectionDetails.serverUrl || config.serverUrl;
  const token = connectionDetails.participantToken;

  if (!serverUrl || !token) {
    throw new Error('LiveKit Token Server اطلاعات اتصال معتبر برنگرداند.');
  }

  const room = new livekit.Room({
    adaptiveStream: true,
    dynacast: true
  });
  await room.connect(serverUrl, token);

  // Publish both tracks so a remote Voice/Vision Agent can receive the live stream.
  await room.localParticipant.setMicrophoneEnabled(true);
  await room.localParticipant.setCameraEnabled(true);

  return { room, livekit, serverUrl, token };
}

export async function disconnectLiveKit(session) {
  if (!session?.room) return;
  await session.room.disconnect();
}
