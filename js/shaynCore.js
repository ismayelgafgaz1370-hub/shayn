// شاین — هسته اصلی برنامه
import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';
import { shaynSpiderArchitecture } from './shaynSpiderArchitecture.js?v=3';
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
  // Runtime execution is owned by the functional main-core service layer.
  // This kernel exposes that path without exposing the independent search core as the front door.
  async execute(request = {}) {
    const services = await import('./shaynCoreServices.js?v=422');
    const core = services.shaynCore || services.default;
    if (!core?.execute) throw new Error('هسته اجرایی اصلی شاین آماده نیست.');
    return core.execute(request);
  },
  isInitialized: false
};

export { shaynCoreKernel };
