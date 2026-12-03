export function getCapabilityRegistry() {
  const key = (name) => {
    const modern = localStorage.getItem('shayn.api.' + name);
    if (modern) return modern.trim();
    if (name === 'groq') return (localStorage.getItem('shayn.groq_api_key') || window.GROQ_API_KEY || window.SHAYN_GROQ_API_KEY || '').trim();
    return (window['SHAYN_' + name.toUpperCase() + '_API_KEY'] || '').trim();
  };
  const has = (name) => Boolean(key(name));
  const registry = {
    Chat:{name:'Chat',status:has('groq')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Groq',apiKeyName:'groq'},
    Translation:{name:'Translation',status:has('groq')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Groq',apiKeyName:'groq'},
    Writing:{name:'Writing',status:has('groq')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Groq',apiKeyName:'groq'},
    Location:{name:'Location',status:'permission_required',enabled:true,requiredPermissions:['Geolocation'],requiredAPI:'Browser API'},
    Voice:{name:'Voice / TTS',status:'enabled',enabled:true,requiredAPI:'Browser API'},
    LiveVoice:{name:'Live Voice',status:has('realtime')?'enabled':'requires_api_key',enabled:true,requiredPermissions:['Microphone'],requiredAPI:'Browser/Realtime API',apiKeyName:'realtime'},
    Vision:{name:'Vision',status:has('groq')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Groq Vision',apiKeyName:'groq'},
    ImageGeneration:{name:'Image Generation & Editing',status:has('image')?'enabled':'requires_api_key',enabled:true,requiredAPI:'OpenAI Image API',apiKeyName:'image'},
    WebSearch:{name:'Web Search',status:has('search')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Search API',apiKeyName:'search'},
    Research:{name:'Research Agent',status:has('search')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Search API',apiKeyName:'search'},
    WebExtraction:{name:'Website Extraction',status:'enabled',enabled:true,requiredAPI:'Browser/Fetch'},
    PersonalKnowledge:{name:'Personal Knowledge Base',status:'enabled',enabled:true,requiredAPI:'Local Storage'},
    PlanMemory:{name:'Plan Memory',status:'enabled',enabled:true,requiredAPI:'Local Storage'},
    Learning:{name:'Learning Engine',status:has('groq')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Local Storage + AI',apiKeyName:'groq'},
    SelfCheck:{name:'Self Check',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    SelfRecovery:{name:'Self Recovery',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    RetryFallback:{name:'Retry & Fallback',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    PriorityResource:{name:'Priority & Resource Management',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    ActivityMonitor:{name:'Activity Monitoring',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    AccessManager:{name:'Access Management',status:'permission_required',enabled:true,requiredAPI:'Browser Permissions'},
    ApprovalCenter:{name:'User Approval Center',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    Secrets:{name:'Keys & Secrets Management',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    Security:{name:'Security & Restrictions',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    EmergencyStop:{name:'Emergency Stop',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    GoalMission:{name:'Goal & Mission Engine',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    AgentPlanner:{name:'Smart Agent Planner',status:has('groq')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Client-Side + AI',apiKeyName:'groq'},
    ToolManager:{name:'Tool Management',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    Background:{name:'Background Assistant',status:'enabled',enabled:true,requiredAPI:'Browser Scheduler'},
    Calendar:{name:'Calendar & Scheduling',status:'enabled',enabled:true,requiredAPI:'Browser/Calendar integration'},
    Communication:{name:'Communications Agent',status:has('communication')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Email/SMS provider',apiKeyName:'communication'},
    DeviceControl:{name:'Phone & App Control',status:'permission_required',enabled:true,requiredPermissions:['Device APIs'],requiredAPI:'Browser/Native bridge'},
    Sensors:{name:'Sensors',status:'permission_required',enabled:true,requiredPermissions:['Sensors'],requiredAPI:'Browser/Device APIs'},
    ExternalDevices:{name:'External Device Control',status:'permission_required',enabled:true,requiredPermissions:['Bluetooth/USB'],requiredAPI:'Web APIs'},
    Action:{name:'Action Agent',status:'enabled',enabled:true,requiredAPI:'Client-Side Agent Router'},
    Purchase:{name:'Purchase Agent',status:has('shopping')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Shopping/Commerce API',apiKeyName:'shopping'},
    Travel:{name:'Travel Agent',status:has('travel')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Travel API',apiKeyName:'travel'},
    Finance:{name:'Financial Agent',status:has('finance')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Financial API',apiKeyName:'finance'},
    Income:{name:'Income Agent',status:has('groq')?'enabled':'requires_api_key',enabled:true,requiredAPI:'AI/Web APIs',apiKeyName:'groq'},
    MultiAgent:{name:'Multi-Agent System',status:has('groq')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Client-Side + AI',apiKeyName:'groq'},
    Plugins:{name:'Plugins & Skills',status:'enabled',enabled:true,requiredAPI:'Client-Side'},
    Robotics:{name:'Robotics / Vehicle / Smart Home',status:has('iot')?'enabled':'permission_required',enabled:true,requiredPermissions:['External Device Access'],requiredAPI:'Device/IoT API',apiKeyName:'iot'},
    LiveMonitor:{name:'Live Information & Monitoring',status:has('search')?'enabled':'requires_api_key',enabled:true,requiredAPI:'Search/Live Data API',apiKeyName:'search'}
  };
  for (const [name,api] of [['TXT','Client-Side'],['PDF','PDF.js'],['DOCX','Mammoth.js'],['XLSX','XLSX.js'],['PPTX','Client-Side'],['CSV','PapaParse']]) {
    registry[name]={name,status:'enabled',enabled:true,requiredAPI:api};
  }
  return registry;
}
