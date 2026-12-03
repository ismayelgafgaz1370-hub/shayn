// Mission panel UI: open a dedicated, readable mission page and keep it live-updated.
(() => {
  const init = () => {
    const panel = document.getElementById('missionPanel');
    const toggle = document.getElementById('missionPanelToggle');
    const close = document.getElementById('missionPanelClose');
    const list = document.getElementById('missionList');
    if (!panel || !toggle || !close || !list) return;
    const labels = {running:'در حال اجرا',completed:'تکمیل‌شده',failed:'ناموفق',blocked:'متوقف‌شده',stopped:'متوقف‌شده',unsupported:'پشتیبانی‌نشده'};
    const records = new Map();
    const render = () => {
      if (!records.size) {
        list.innerHTML = '<div class="mission-empty">هنوز مأموریتی اجرا نشده است.<br>وقتی دستوری را به شاین بدهی، وضعیت مراحل آن اینجا نمایش داده می‌شود.</div>';
        return;
      }
      list.innerHTML = [...records.values()].reverse().map(a => {
        const steps = (a.steps || []).map(s => '<div class="mission-step '+(s.status==='done'?'done':s.status==='current'?'current':'')+'">'+String(s.title||s.label||s.name||s.detail||'مرحله').replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]))+'</div>').join('');
        const safe = v => String(v||'').replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
        return '<article class="mission-card"><div class="mission-card__top"><span class="mission-dot '+safe(a.status)+'"></span><div class="mission-request">'+safe(a.request||'مأموریت شاین')+'</div></div><div class="mission-status">'+safe(labels[a.status]||a.status||'در انتظار')+'</div><div class="mission-stage">'+safe(a.stage||'')+'</div><div class="mission-detail">'+safe(a.detail||'')+'</div>'+(steps?'<div class="mission-steps">'+steps+'</div>':'')+'</article>';
      }).join('');
    };
    const open = () => { panel.hidden=false; panel.classList.add('is-open'); toggle.setAttribute('aria-expanded','true'); document.getElementById('messages')?.setAttribute('aria-hidden','true'); };
    const shut = () => { panel.hidden=true; panel.classList.remove('is-open'); toggle.setAttribute('aria-expanded','false'); document.getElementById('messages')?.removeAttribute('aria-hidden'); };
    window.shaynOpenMissionPanel = open;
    window.shaynCloseMissionPanel = shut;
    toggle.addEventListener('click', open);
    close.addEventListener('click', shut);
    window.addEventListener('shayn:mission', e => { const a=e.detail; if(a?.taskId){records.set(String(a.taskId),a);render();} });
    render();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true}); else init();
})();