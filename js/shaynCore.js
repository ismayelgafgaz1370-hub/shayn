// شاین — هسته اصلی برنامه
import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';
import { AgentPlanner } from './agentPlanner.js';

const shaynCoreKernel = {
  init() {
    this.capabilities = getCapabilityRegistry();
    this.planner = new AgentPlanner(this.capabilities, taskManager);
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
