// Agent Planner: Handles multi-step request decomposition.
import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';

export class AgentPlanner {
  constructor(capabilities, taskManager) {
    this.capabilities = capabilities;
    this.taskManager = taskManager;
  }

  planRequest(request) {
    // Logic to analyze request and decompose into steps (e.g., Location -> Check -> Report)
    const plan = {
      planId: Date.now().toString(),
      goal: request,
      status: 'created',
      createdAt: new Date().toISOString(),
      currentStep: 0,
      totalSteps: 3, // Example for Location -> Check -> Report
      steps: [
        { stepId: 's1', title: 'Get Location', description: 'Request user location permission.', status: 'pending', order: 1, dependency: null, capability: 'Location', result: null, error: null },
        { stepId: 's2', title: 'Check Result', description: 'Analyze the result from Step 1.', status: 'pending', order: 2, dependency: 's1', capability: 'Chat', result: null, error: null },
        { stepId: 's3', title: 'Final Report', description: 'Compile the final answer for the user.', status: 'pending', order: 3, dependency: 's2', capability: 'Chat', result: null, error: null }
      ]
    };
    
    const taskId = this.taskManager.createTask(request, plan);
    console.log(`Plan created for Task ID: ${taskId}`);
    return taskId;
  }
}