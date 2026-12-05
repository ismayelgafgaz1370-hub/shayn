// Goal & Mission Engine coordinated by Shayn Core
import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';
import { AgentPlanner } from './agentPlanner.js';

export class Mission {
  constructor(missionId, goal, createdAt = new Date()) {
    this.missionId = missionId;
    this.goal = goal;
    this.status = 'created';
    this.createdAt = createdAt;
    this.updatedAt = new Date();
    this.priority = 1;
    this.currentPlanId = null;
    this.progress = 0;
    this.result = null;
    this.error = null;
  }

  setStatus(status) {
    this.status = status;
    this.updatedAt = new Date();
  }

  setPlan(planId) {
    this.currentPlanId = planId;
  }

  setProgress(progress) {
    this.progress = progress;
    this.updatedAt = new Date();
  }

  setResult(result) {
    this.result = result;
    this.status = 'completed';
    this.updatedAt = new Date();
  }

  setError(error) {
    this.error = error;
    this.status = 'failed';
    this.updatedAt = new Date();
  }
}

export class Plan {
  constructor(planId, goal, createdAt = new Date()) {
    this.planId = planId;
    this.goal = goal;
    this.status = 'planning';
    this.createdAt = createdAt;
    this.totalSteps = 0;
    this.currentStepId = null;
    this.steps = [];
  }

  addStep(step) {
    this.steps.push(step);
    this.totalSteps++;
  }

  setCurrentStep(stepId) {
    this.currentStepId = stepId;
  }

  setStatus(status) {
    this.status = status;
  }

  setProgress(progress) {
    this.progress = progress;
  }
}

export class Step {
  constructor(stepId, title, description, status = 'pending', order = 0, dependency = null, capability = null, result = null, error = null) {
    this.stepId = stepId;
    this.title = title;
    this.description = description;
    this.status = status;
    this.order = order;
    this.dependency = dependency;
    this.capability = capability;
    this.result = result;
    this.error = error;
  }
}

export class GoalMissionEngine {
  constructor() {
    this.missions = new Map();
    this.plans = new Map();
    this.steps = new Map();
    this.currentMissionId = null;
  }

  createMission(goal, priority = 1) {
    const missionId = `mission_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const mission = new Mission(missionId, goal, priority);
    this.missions.set(missionId, mission);
    this.currentMissionId = missionId;
    return mission;
  }

  createPlan(missionId, goal) {
    const planId = `plan_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const plan = new Plan(planId, goal);
    const mission = this.missions.get(missionId);
    if (mission) {
      mission.setPlan(planId);
      this.plans.set(planId, plan);
      this.steps.set(planId, plan.steps);
    }
    return plan;
  }

  createStep(title, description, capability, order, dependency = null) {
    const stepId = `step_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const step = new Step(stepId, title, description, 'pending', order, dependency, capability);
    const plan = this.plans.get(this.currentPlanId);
    if (plan) {
      plan.addStep(step);
      this.steps.set(planId, plan.steps);
    }
    return step;
  }

  getPlan(planId) {
    return this.plans.get(planId);
  }

  getMission(missionId) {
    return this.missions.get(missionId);
  }

  getPlanSteps(planId) {
    return this.steps.get(planId);
  }

  updatePlanStatus(planId, status) {
    const plan = this.plans.get(planId);
    if (plan) {
      plan.setStatus(status);
    }
  }

  updatePlanProgress(planId, progress) {
    const plan = this.plans.get(planId);
    if (plan) {
      plan.setProgress(progress);
    }
  }

  updateMissionProgress(missionId, progress) {
    const mission = this.missions.get(missionId);
    if (mission) {
      mission.setProgress(progress);
    }
  }

  updateMissionStatus(missionId, status) {
    const mission = this.missions.get(missionId);
    if (mission) {
      mission.setStatus(status);
    }
  }

  async executeStep(planId, stepId) {
    const plan = this.plans.get(planId);
    const step = plan ? this.steps.get(stepId) : null;
    if (!plan || !step) {
      return { error: 'Plan or step not found' };
    }

    // Check capability availability
    const capabilityRegistry = getCapabilityRegistry();
    const capability = capabilityRegistry.find(c => c.name === step.capability);
    if (!capability || !capability.enabled) {
      return { error: `Capability ${step.capability} not available` };
    }

    // Execute step
    try {
      const result = await step.capability.execute(step);
      step.result = result;
      step.status = 'completed';
      plan.setProgress(plan.progress + (1 / plan.totalSteps));
      mission.setProgress(mission.progress + (1 / mission.totalSteps));
      return { result };
    } catch (error) {
      step.error = error.message;
      step.status = 'failed';
      plan.setProgress(plan.progress - (1 / plan.totalSteps));
      mission.setProgress(mission.progress - (1 / mission.totalSteps));
      mission.setError(error.message);
      return { error };
    }
  }

  executePlan(missionId) {
    const mission = this.missions.get(missionId);
    const plan = this.plans.get(this.currentPlanId);
    if (!mission || !plan) {
      return { error: 'Mission or plan not found' };
    }

    const planSteps = this.steps.get(this.currentPlanId);
    if (!planSteps) {
      return { error: 'No steps found for plan' };
    }

    const steps = planSteps.steps;
    let currentStepId = this.currentPlanId; // Start with plan

    // Execute steps in order
    for (const step of steps) {
      const stepResult = this.executeStep(plan.id, step.stepId);
      if (stepResult.error) {
        return { error: stepResult.error };
      }
      if (step.status === 'completed') {
        // Update plan progress
        this.updatePlanProgress(plan.id, plan.progress + (1 / plan.totalSteps));
        this.updateMissionProgress(mission.id, mission.progress + (1 / mission.totalSteps));
      }
    }

    // Set mission status
    if (steps.every(step => step.status === 'completed')) {
      mission.setResult('Mission completed successfully');
      mission.setStatus('completed');
    }

    return { success: true };
  }
}

