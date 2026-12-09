// شاین — هسته اصلی برنامه
import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';
// Agent Planner is intentionally disconnected from Shayn Core for now.
const shaynCoreKernel = {
  init() {
    this.capabilities = getCapabilityRegistry();
    this.planner = null;
    return true;
  },
  getCapabilities() {
    return this.capabilities || [];
  },
  getPlanner() {
    return this.planner;
  },
  isInitialized: false
};

export { shaynCoreKernel };
