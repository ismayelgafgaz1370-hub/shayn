export function getCapabilityRegistry(){
  const names={
    Chat:'مکالمه متنی',Translation:'ترجمه',Writing:'تولید و اصلاح متن',Voice:'خروجی صدا',Vision:'تحلیل تصویر',
    TXT:'فایل متنی',PDF:'PDF',DOCX:'DOCX',XLSX:'XLSX',PPTX:'PPTX',CSV:'CSV',Location:'موقعیت',
    WebSearch:'جستجوی وب',ShaynCoreAgent:'مغز مرکزی و هماهنگ‌کننده شاین',Research:'تحقیق',WebExtractor:'استخراج وب',LiveMonitor:'اطلاعات زنده',
    ImageGeneration:'تولید تصویر',VoiceLive:'مکالمه صوتی زنده',DeviceControl:'کنترل دستگاه',Sensors:'حسگرها',
    ExternalDevices:'دستگاه خارجی',Communication:'ارتباطات',Calendar:'تقویم',Background:'دستیار پس‌زمینه',
    Purchase:'خرید',Travel:'سفر',Financial:'مالی',Income:'درآمدزایی',AutonomousIncome:'درآمدزایی خودکار',
    MultiAgent:'سیستم چندعاملی'
  };
  const registry={};
  for(const [name,description] of Object.entries(names))registry[name]={name,status:'enabled',enabled:true,requiredPermissions:[],requiredAPI:'Browser/Local',description};
  registry.Chat.requiredAPI='Groq';registry.Translation.requiredAPI='Groq';registry.Writing.requiredAPI='Groq';registry.Vision.requiredAPI='Groq';
  registry.WebSearch.requiredAPI='Tavily';registry.ImageGeneration.requiredAPI='Replicate';
  // Multi-agent routing is intentionally disabled until explicitly re-enabled.
  registry.MultiAgent.status='disabled';
  registry.MultiAgent.enabled=false;
  return registry;
}