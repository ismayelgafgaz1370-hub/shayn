// ActivityMonitor: real-time mission lifecycle store for the Shayn mission window.
class ActivityMonitor {
  constructor(){this.activities=new Map();}
  _emit(activity){
    try{window.dispatchEvent(new CustomEvent('shayn:mission',{detail:JSON.parse(JSON.stringify(activity))}));}catch{}
  }
  startActivity(taskId,data={}){
    const activity={
      taskId:String(taskId),
      capability:data.capability||'unknown',
      request:String(data.request||''),
      status:data.status||'running',
      stage:data.stage||'شروع مأموریت',
      detail:data.detail||'در حال آماده‌سازی مأموریت…',
      steps:Array.isArray(data.steps)?data.steps:[],
      startedAt:data.startedAt||new Date().toISOString(),
      updatedAt:new Date().toISOString()
    };
    this.activities.set(activity.taskId,activity); this._emit(activity); return activity;
  }
  updateActivityStatus(taskId,status,data={}){
    const id=String(taskId), a=this.activities.get(id)||{taskId:id,steps:[]};
    Object.assign(a,{...data,status,updatedAt:new Date().toISOString()});
    this.activities.set(id,a); this._emit(a); return a;
  }
  addStep(taskId,step){
    const a=this.activities.get(String(taskId)); if(!a)return null;
    a.steps.push({...step,at:new Date().toISOString()}); a.updatedAt=new Date().toISOString();
    this._emit(a); return a;
  }
  getActiveActivities(){return [...this.activities.values()].filter(a=>!['completed','failed','blocked','stopped','unsupported'].includes(a.status));}
  getRecentActivities(limit=20){return [...this.activities.values()].slice(-limit).reverse();}
  getActivityDetails(taskId){return this.activities.get(String(taskId))||null;}
}
export const activityMonitor=new ActivityMonitor();
