// Plan memory API managed by Shayn Core's persistent memory store.
import { ltm } from './longTermMemory.js';

class PlanMemory {
  async savePlan(plan) {
    if (!plan || !Array.isArray(plan.steps) || plan.steps.length < 2) return { success: false, error: 'non_trivial_plan_required' };
    return ltm.saveMemory('plan:' + String(plan.id || Date.now()), plan, 'plan', 'shayn_core', 3);
  }
  async recallPlan(id) {
    const result = await ltm.searchMemory('', 'plan');
    return { success: true, plan: result.results.find(item => item.key === 'plan:' + id)?.value || null };
  }
  async searchPlan(query = '') { return ltm.searchMemory(query, 'plan'); }
  async updatePlan(id, updates) {
    const current = await this.recallPlan(id);
    if (!current.plan) return { success: false, error: 'plan_not_found' };
    const result = await ltm.searchMemory('', 'plan');
    const record = result.results.find(item => item.key === 'plan:' + id);
    return ltm.updateMemory(record.memoryId, { value: { ...current.plan, ...updates } });
  }
  async deletePlan(id) {
    const result = await ltm.searchMemory('', 'plan');
    const record = result.results.find(item => item.key === 'plan:' + id);
    return record ? ltm.deleteMemory(record.memoryId) : { success: false, error: 'plan_not_found' };
  }
  async listPlans() { return ltm.listMemories('plan'); }
}
export const planMemory = new PlanMemory();
