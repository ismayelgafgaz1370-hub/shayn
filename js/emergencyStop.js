// Central emergency stop shared by every Shayn/Luna operation.
class EmergencyStop {
  constructor() {
    this.key = 'shayn.emergency_stop';
    this.stopped = localStorage.getItem(this.key) === '1';
  }
  activateEmergencyStop(reason = 'user') {
    this.stopped = true;
    localStorage.setItem(this.key, '1');
    window.dispatchEvent(new CustomEvent('shayn:emergency-stop', { detail: { reason } }));
    return true;
  }
  releaseEmergencyStop() {
    // Turning Shayn back on only clears the stop state; it never resumes old work.
    this.stopped = false;
    localStorage.setItem(this.key, '0');
    localStorage.setItem('shayn.resume_blocked', '1');
    window.dispatchEvent(new Event('shayn:emergency-release'));
    return true;
  }
  isEmergencyStopped() { return this.stopped || localStorage.getItem(this.key) === '1'; }
  stopActivity() { return this.activateEmergencyStop('activity-stop'); }
  getEmergencyStopStatus() { return { stopped: this.isEmergencyStopped(), timestamp: Date.now() }; }
}
export const emergencyStop = new EmergencyStop();
