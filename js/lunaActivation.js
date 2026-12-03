// Luna / Shayn — capability activation layer
// Loads every locally implemented engine without changing the existing UI or chat flow.
// External capabilities remain gated by their real API / browser / device requirements.

const MODULES = {
  core: './lunaCore.js',
  planner: './agentPlanner.js',
  tools: './toolManager.js',
  toolRegistry: './toolRegistry.js',
  goals: './goalMissionEngine.js',
  tasks: './taskManager.js',
  memory: './memoryManager.js',
  longTermMemory: './longTermMemory.js',
  longTermMission: './longTermMissionEngine.js',
  learning: './learningEngine.js',
  personalKnowledge: './personalKnowledgeBase.js',
  planMemory: './planMemory.js',
  selfCheck: './selfCheckEngine.js',
  selfRecovery: './selfRecoveryEngine.js',
  retryFallback: './retryFallbackEngine.js',
  priorityResource: './priorityResourceManager.js',
  activityMonitor: './activityMonitor.js',
  accessManager: './accessManager.js',
  approvalCenter: './userApprovalCenter.js',
  secrets: './secretsManager.js',
  security: './securityGuard.js',
  emergencyStop: './emergencyStop.js',
  webSearch: './webSearchEngine.js',
  research: './researchAgent.js',
  webExtractor: './webExtractor.js',
  vision: './visionAgent.js',
  imageGeneration: './imageGenerationAgent.js',
  voice: './voiceEngine.js',
  deviceControl: './deviceControlAgent.js',
  sensors: './sensorManager.js',
  externalDevices: './externalDeviceController.js',
  communication: './communicationAgent.js',
  calendar: './calendarScheduler.js',
  background: './backgroundAssistant.js',
  purchase: './purchaseAgent.js',
  travel: './hotelResearchAgent.js',
  finance: './financialAgent.js',
  income: './incomeAgent.js',
  autonomousIncome: './autonomousIncomeAgent.js',
  multiAgent: './multiAgentOrchestrator.js',
  plugins: './pluginSkillManager.js',
  robotics: './roboticsVehicleHomeController.js',
  liveMonitor: './liveMonitor.js',
  actionBridge: './actionAgentBridge.js'
};

const state = {
  startedAt: new Date().toISOString(),
  modules: {},
  active: false
};

async function activateLuna() {
  const entries = Object.entries(MODULES);
  for (const [name, path] of entries) {
    try {
      const mod = await import(path);
      state.modules[name] = {
        status: 'active',
        exports: Object.keys(mod),
        module: mod
      };
    } catch (error) {
      state.modules[name] = {
        status: 'error',
        error: String(error?.message || error)
      };
    }
  }

  // Install browser-native adapters where the platform supports them.
  try {
    const voice = state.modules.voice?.module;
    if (voice?.voiceEngine) {
      const v = voice.voiceEngine;
      if (!v.textToSpeech) v.textToSpeech = async (text, options={}) => { if (!('speechSynthesis' in window)) return {success:false,error:'Speech synthesis unavailable'}; const u=new SpeechSynthesisUtterance(String(text||'')); if(options.lang) u.lang=options.lang; speechSynthesis.speak(u); return {success:true}; };
      if (!v.getAvailableVoices) v.getAvailableVoices = () => ('speechSynthesis' in window ? speechSynthesis.getVoices() : []);
      if (!v.getVoiceStatus) v.getVoiceStatus = () => ({available:'speechSynthesis' in window,recognition:!!(window.SpeechRecognition||window.webkitSpeechRecognition)});
    }
    const sensors = state.modules.sensors?.module?.sensorManager;
    if (sensors && !sensors._lunaBrowserAdapter) {
      sensors._lunaBrowserAdapter=true; sensors.sources=new Map();
      sensors.registerSource=(name,source)=>{sensors.sources.set(name,{name,source,status:'registered'});return true;};
      sensors.getSourceStatus=(name)=>sensors.sources.get(name)||null;
      sensors.getMonitoringStatus=()=>({active:[...sensors.sources.values()].filter(x=>x.status==='active').length});
      sensors.startMonitoring=async(name)=>{const s=sensors.sources.get(name);if(!s)return {success:false,error:'source not found'};s.status='active';return {success:true};};
      sensors.stopMonitoring=(name)=>{const s=sensors.sources.get(name);if(!s)return false;s.status='stopped';return true;};
    }
    const calendar=state.modules.calendar?.module?.calendarScheduler;
    if(calendar && !calendar._lunaLocalAdapter){calendar._lunaLocalAdapter=true;calendar._events=[];calendar.createEvent=(event)=>{const e={id:crypto.randomUUID?.()||String(Date.now()),...event};calendar._events.push(e);return e;};calendar.getEvents=(from,to)=>calendar._events.filter(e=>(!from||e.start>=from)&&(!to||e.start<=to));calendar.updateEvent=(id,p)=>{const e=calendar._events.find(x=>x.id===id);if(!e)return null;Object.assign(e,p);return e;};calendar.deleteEvent=(id)=>{calendar._events=calendar._events.filter(x=>x.id!==id);return true;};}
  } catch (adapterError) { state.browserAdapterError=String(adapterError?.message||adapterError); }

  // Initialize the central core after its dependencies have been loaded.
  try {
    const core = await import('./lunaCore.js');
    if (core.lunaCore?.init) core.lunaCore.init();
    state.coreInitialized = true;
  } catch (error) {
    state.coreInitialized = false;
    state.coreError = String(error?.message || error);
  }

  state.active = true;
  state.finishedAt = new Date().toISOString();
  window.shaynLunaActivation = state;
  window.dispatchEvent(new CustomEvent('shayn:luna-ready', { detail: state }));
  return state;
}

window.shaynLunaActivation = state;
window.__shaynActivateLuna = activateLuna;
activateLuna();
