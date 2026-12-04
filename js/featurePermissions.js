// Shayn feature permissions — user-controlled allow/deny switches.
const KEY='shayn.feature_permissions';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch{return{}}};
const enabled=n=>read()[String(n)]!==false;
const denied=n=>({success:false,status:'permission_denied',error:'دسترسی این قابلیت در تنظیمات شاین خاموش است.',feature:Number(n)});
export const shaynFeaturePermissions={enabled,denied};
