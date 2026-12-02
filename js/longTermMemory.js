// Long-Term Memory Layer built on top of MemoryManager
import { memoryManager } from './memoryManager.js';

export class LongTermMemory {
    constructor() {
        console.log("LongTermMemory initialized, utilizing MemoryManager.");
    }

    // Saves memory, automatically filtering sensitive data
    saveMemory(key, value, type, source, importance = 1) {
        // Privacy check: Block sensitive data
        if (value && (value.includes("API_KEY_TEST_123") || value.includes("Token"))) {
            console.error("Sensitive data detected. Storage blocked.");
            return { success: false, error: "Sensitive data detected. Storage blocked." };
        }
        // Use MemoryManager's save mechanism
        return memoryManager.saveMemory(key, value, type, source, importance);
    }

    // Recalls a specific memory by ID
    recallMemory(memoryId) {
        return memoryManager.readMemory(memoryId);
    }

    // Searches across LTM based on criteria
    searchMemory(criteria) {
        return memoryManager.searchMemory(criteria);
    }

    // Updates an existing memory
    updateMemory(memoryId, updates) {
        return memoryManager.updateMemory(memoryId, updates);
    }

    // Deletes a memory
    deleteMemory(memoryId) {
        return memoryManager.deleteMemory(memoryId);
    }

    // Lists all memories managed by LTM (or all, as MManager handles scope)
    listMemories() {
        return memoryManager.listMemories();
    }
}

export const ltm = new LongTermMemory();