// Shayn Voice Agent transport.
// LiveKit handles realtime audio transport; the remote Voice Agent handles STT/TTS.
// Shayn Core remains the orchestration layer in the client.
import { securityGuard } from './securityGuard.js';
import { emergencyStop } from './emergencyStop.js';
import { connectLiveKit, disconnectLiveKit, isConfigured } from './liveKitVoiceAgent.js';

export class VoiceAgent {
  constructor() {
    this.session = null;
    this.active = false;
    this.agentName = 'ShaynVoiceAgent';
    this.onStatus = null;
  }

  configure({ agentName, onStatus } = {}) {
    if (agentName) this.agentName = agentName;
    if (onStatus) this.onStatus = onStatus;
  }

  async start(options = {}) {
    if (this.active) return this.session;
    if (emergencyStop.isEmergencyStopped()) throw new Error('توقف اضطراری فعال است.');
    if (!isConfigured()) throw new Error('LiveKit هنوز تنظیم نشده است. Server URL و Token Endpoint را در تنظیمات وارد کن.');
    const security = await securityGuard.checkSecurity({ request: 'شروع مکالمه زنده صوتی', capability: 'Voice' });
    if (!security.allowed) throw new Error(security.error || 'بررسی امنیتی اجازه مکالمه صوتی نداد.');
    this.session = await connectLiveKit({
      roomName: options.roomName || 'shayn-personal',
      participantName: options.participantName || 'shayn-user',
      agentName: options.agentName || this.agentName,
      publishMicrophone: options.publishMicrophone !== false,
      publishCamera: options.publishCamera === true
    });
    this.active = true;
    this.onStatus?.('active', this.session);
    return this.session;
  }

  async stop() {
    if (this.session) await disconnectLiveKit(this.session);
    this.session = null;
    this.active = false;
    this.onStatus?.('stopped');
  }

  getStatus() { return { active: this.active, configured: isConfigured(), agentName: this.agentName }; }
}

export const voiceAgent = new VoiceAgent();
