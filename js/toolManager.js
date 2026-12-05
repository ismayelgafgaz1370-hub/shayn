// Tool Manager: Orchestrates tool execution based on Planner's needs.
import { getToolRegistry } from './toolRegistry.js';
import { taskManager } from './taskManager.js';

export class ToolManager {
  async executeTool(toolName, input) {
    const registry = getToolRegistry();
    const tool = registry[toolName];

    if (!tool) {
      return { error: `Tool ${toolName} not found in registry.` };
    }
    if (tool.status !== 'enabled') {
      return { error: `Tool ${toolName} is disabled.` };
    }

    // Permission check (simplified for now)
    if (tool.requiredPermissions && !checkPermissions(tool.requiredPermissions)) {
      return { error: `Missing required permissions for ${toolName}.` };
    }

    try {
      // Execution
      const result = await tool.execute(input);
      return { result: result.result || result };
    } catch (e) {
      return { error: `Execution failed for ${toolName}: ${e.message}` };
    }
  }
}

// Placeholder for actual permission check (must interact with browser API)
function checkPermissions(permissions) {
  // For Location, this would check if the browser has granted access.
  return true; 
}

export const toolManager = new ToolManager();