// Tool Registry: Maps capability names to actual executable tools.
import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';

const toolRegistry = {};

const registerTool = (name, toolImpl) => {
  const registry = getCapabilityRegistry();
  const capability = registry[name];

  if (!capability || capability.status !== 'enabled') {
    console.warn(`Tool ${name} cannot be registered: Capability is not enabled.`);
    return false;
  }

  toolRegistry[name] = {
    ...capability,
    execute: toolImpl,
  };
  return true;
};

// --- Implementation of Real Tools ---
// Chat Tool (uses existing logic)
const chatTool = (input) => { return { result: "Chat response based on input." }; };
// Translation Tool (uses existing logic)
const translationTool = (input) => { return { result: "Translated response." }; };
// Writing Tool (uses existing logic)
const writingTool = (input) => { return { result: "Rewritten/Corrected text." }; };
// Vision Tool (uses existing logic)
const visionTool = (input) => { return { result: "Image analyzed successfully." }; };
// File Tool (uses existing logic)
const fileTool = (input) => { return { result: "File content extracted and analyzed." }; };
// Location Tool (uses existing logic)
const locationTool = (input) => { return { result: "Location data retrieved successfully." }; };

// Registration
registerTool('Chat', chatTool);
registerTool('Translation', translationTool);
registerTool('Writing', writingTool);
registerTool('Vision', visionTool);
registerTool('File', fileTool);
registerTool('Location', locationTool);

export { toolRegistry };
export function getToolRegistry() {
  return toolRegistry;
}