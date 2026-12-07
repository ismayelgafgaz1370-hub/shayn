// Goal & Mission Engine coordinated by Shayn Core.
// This module is deliberately deterministic: one mission -> one plan -> ordered steps.
// Sensitive external actions must still be approved by the caller/capability.

import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';
import { AgentPlanner } from './agentPlanner.js';

const now = () => new Date();
const id = (prefix) => prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
const terminalStatuses = new Set(['completed', 'failed', 'cancelled', 'stopped', 'blocked']);

export class Mission {
  constructor(missionId, goal, priority = 1, createdAt = now()) {
    this.missionId = missionId;
    this.goal = String(goal || '').trim();
    this.status = 'created';
    this.createdAt = createdAt;
    this.updatedAt = now();
    this.priority = Number.isFinite(priority) ? priority : 1;
    this.currentPlanId = null;
    this.currentStepId = null;
    this.currentStepIndex = -1;
    this.progress = 0;
    this.result = null;
    this.error = null;
    this.stopReason = null;
  }

  setStatus(status, reason = null) {
    this.status = status;
    if (reason) this.stopReason = String(reason);
    this.updatedAt = now();
  }

  setPlan(planId) {
    this.currentPlanId = planId || null;
    this.updatedAt = now();
  }

  setProgress(progress) {
    this.progress = Math.max(0, Math.min(100, Number(progress) || 0));
    this.updatedAt = now();
  }

  setCurrentStep(stepId, index = -1) {
    this.currentStepId = stepId || null;
    this.currentStepIndex = Number.isInteger(index) ? index : -1;
    this.updatedAt = now();
  }

  setResult(result) {
    this.result = result;
    this.error = null;
    this.stopReason = null;
    this.progress = 100;
    this.status = 'completed';
    this.updatedAt = now();
  }

  setError(error) {
    const message = error?.message || String(error || 'خطای نامشخص');
    this.error = message;
    this.stopReason = message;
    this.status = 'failed';
    this.updatedAt = now();
  }
}

export class Plan {
  constructor(planId, goal, createdAt = now()) {
    this.planId = planId;
    this.goal = String(goal || '').trim();
    this.status = 'planning';
    this.createdAt = createdAt;
    this.updatedAt = now();
    this.totalSteps = 0;
    this.currentStepId = null;
    this.steps = [];
    this.progress = 0;
  }

  addStep(step) {
    this.steps.push(step);
    this.steps.sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
    this.totalSteps = this.steps.length;
    this.updatedAt = now();
    return step;
  }

  setCurrentStep(stepId) {
    this.currentStepId = stepId || null;
    this.updatedAt = now();
  }

  setStatus(status) {
    this.status = status;
    this.updatedAt = now();
  }

  setProgress(progress) {
    this.progress = Math.max(0, Math.min(100, Number(progress) || 0));
    this.updatedAt = now();
  }
}

export class Step {
  constructor(stepId, title, description, status = 'pending', order = 0, dependency = null, capability = null, result = null, error = null) {
    this.stepId = stepId;
    this.title = String(title || '').trim();
    this.description = String(description || '').trim();
    this.status = status;
    this.order = Number.isFinite(order) ? order : 0;
    this.dependency = dependency;
    this.capability = capability;
    this.result = result;
    this.error = error;
    this.startedAt = null;
    this.completedAt = null;
  }
}

export class GoalMissionEngine {
  constructor() {
    this.missions = new Map();
    this.plans = new Map();
    this.steps = new Map();
    this.currentMissionId = null;
    this.currentPlanId = null;
  }

  createMission(goal, priority = 1) {
    const mission = new Mission(id('mission'), goal, priority);
    this.missions.set(mission.missionId, mission);
    this.currentMissionId = mission.missionId;
    return mission;
  }

  createPlan(missionId, goal) {
    const mission = this.missions.get(missionId);
    if (!mission) return null;
    const plan = new Plan(id('plan'), goal || mission.goal);
    mission.setPlan(plan.planId);
    this.plans.set(plan.planId, plan);
    this.steps.set(plan.planId, plan.steps);
    this.currentMissionId = missionId;
    this.currentPlanId = plan.planId;
    return plan;
  }

  createStep(title, description, capability, order = 0, dependency = null, planId = this.currentPlanId) {
    const plan = this.plans.get(planId);
    if (!plan) return null;
    const step = new Step(id('step'), title, description, 'pending', order, dependency, capability);
    plan.addStep(step);
    this.steps.set(plan.planId, plan.steps);
    return step;
  }

  getPlan(planId) { return this.plans.get(planId) || null; }
  getMission(missionId) { return this.missions.get(missionId) || null; }
  getPlanSteps(planId) { return this.plans.get(planId)?.steps || []; }

  updatePlanStatus(planId, status) {
    const plan = this.plans.get(planId);
    if (!plan) return false;
    plan.setStatus(status);
    return true;
  }

  updatePlanProgress(planId, progress) {
    const plan = this.plans.get(planId);
    if (!plan) return false;
    plan.setProgress(progress);
    return true;
  }

  updateMissionProgress(missionId, progress) {
    const mission = this.missions.get(missionId);
    if (!mission) return false;
    mission.setProgress(progress);
    return true;
  }

  updateMissionStatus(missionId, status, reason = null) {
    const mission = this.missions.get(missionId);
    if (!mission) return false;
    mission.setStatus(status, reason);
    return true;
  }

  resolveCapability(step) {
    const registry = getCapabilityRegistry();
    const entries = Array.isArray(registry) ? registry : [];
    const wanted = typeof step.capability === 'string'
      ? step.capability
      : step.capability?.name;
    const entry = entries.find(c => c?.name === wanted || c?.id === wanted);
    if (!entry || entry.enabled === false) return null;
    return entry;
  }

  async executeStep(planId, stepId, missionId = this.currentMissionId) {
    const plan = this.plans.get(planId);
    const mission = this.missions.get(missionId);
    const step = plan?.steps.find(item => item.stepId === stepId);
    if (!plan || !mission || !step) {
      return { success: false, error: 'ماموریت، برنامه یا مرحله پیدا نشد.' };
    }

    const index = plan.steps.findIndex(item => item.stepId === stepId);
    mission.setCurrentStep(step.stepId, index);
    plan.setCurrentStep(step.stepId);

    if (step.dependency) {
      const dependency = plan.steps.find(item => item.stepId === step.dependency || item.order === step.dependency);
      if (dependency && dependency.status !== 'completed') {
        step.status = 'blocked';
        step.error = 'مرحله وابسته هنوز تکمیل نشده است.';
        mission.setStatus('blocked', step.error);
        return { success: false, error: step.error };
      }
    }

    const capability = this.resolveCapability(step);
    if (!capability) {
      step.status = 'failed';
      step.error = 'قابلیت موردنیاز برای این مرحله در دسترس نیست.';
      mission.setError(step.error);
      return { success: false, error: step.error };
    }

    const executor = typeof capability.execute === 'function'
      ? capability.execute.bind(capability)
      : typeof step.capability === 'object' && typeof step.capability.execute === 'function'
        ? step.capability.execute.bind(step.capability)
        : null;

    if (!executor) {
      step.status = 'failed';
      step.error = 'قابلیت ثبت شده، تابع اجرای معتبر ندارد.';
      mission.setError(step.error);
      return { success: false, error: step.error };
    }

    step.status = 'running';
    step.startedAt = now();
    mission.setStatus('running');
    plan.setStatus('running');

    try {
      const result = await executor(step, { mission, plan, engine: this, taskManager, AgentPlanner });
      if (result?.success === false || result?.error) {
        throw new Error(result.error || 'مرحله با خطا تمام شد.');
      }
      step.result = result;
      step.error = null;
      step.status = 'completed';
      step.completedAt = now();

      const completed = plan.steps.filter(item => item.status === 'completed').length;
      const progress = plan.totalSteps ? Math.round((completed / plan.totalSteps) * 100) : 0;
      plan.setProgress(progress);
      mission.setProgress(progress);

      if (completed === plan.totalSteps) {
        plan.setStatus('completed');
        mission.setResult('ماموریت با موفقیت تکمیل شد.');
      }
      return { success: true, result, step, mission, plan };
    } catch (error) {
      step.status = 'failed';
      step.error = error?.message || String(error);
      mission.setError(step.error);
      plan.setStatus('failed');
      return { success: false, error: step.error, step, mission, plan };
    }
  }

  async executePlan(missionId, planId = null) {
    const mission = this.missions.get(missionId);
    const plan = this.plans.get(planId || mission?.currentPlanId);
    if (!mission || !plan) return { success: false, error: 'ماموریت یا برنامه پیدا نشد.' };

    this.currentMissionId = missionId;
    this.currentPlanId = plan.planId;
    mission.setPlan(plan.planId);
    mission.setStatus('running');

    for (let index = 0; index < plan.steps.length; index++) {
      const step = plan.steps[index];
      if (terminalStatuses.has(step.status)) {
        if (step.status !== 'completed') {
          return { success: false, error: step.error || 'اجرای ماموریت متوقف شد.', mission, plan };
        }
        continue;
      }

      const result = await this.executeStep(plan.planId, step.stepId, missionId);
      if (!result.success) return result;
    }

    if (plan.steps.every(step => step.status === 'completed')) {
      mission.setResult('ماموریت با موفقیت تکمیل شد.');
      plan.setStatus('completed');
      return { success: true, result: mission.result, mission, plan };
    }

    return { success: false, error: 'همه مراحل ماموریت تکمیل نشده‌اند.', mission, plan };
  }

  cancelMission(missionId, reason = 'به درخواست کاربر متوقف شد.') {
    const mission = this.missions.get(missionId);
    if (!mission) return false;
    mission.setStatus('cancelled', reason);
    return true;
  }

  reset() {
    this.missions.clear();
    this.plans.clear();
    this.steps.clear();
    this.currentMissionId = null;
    this.currentPlanId = null;
  }
}

export const goalMissionEngine = new GoalMissionEngine();
