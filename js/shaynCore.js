// شاین — هسته اصلی برنامه
import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';
import { shaynSpiderArchitecture } from './shaynSpiderArchitecture.js?v=286';
// Agent Planner is intentionally disconnected from Shayn Core for now.
const shaynCoreKernel = {
  init() {
    this.capabilities = getCapabilityRegistry();
    this.planner = null;
    this.architecture = shaynSpiderArchitecture;
    return true;
  },
  getCapabilities() {
    return this.capabilities || [];
  },
  getPlanner() {
    return this.planner;
  },
  getArchitecture() {
    return this.architecture || shaynSpiderArchitecture;
  },
  getArchitectureStatus() {
    return this.getArchitecture().status();
  },
  isInitialized: false
};

export { shaynCoreKernel };
