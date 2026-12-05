// Memory Manager: Handles structured, non-sensitive user memory.
import { getCapabilityRegistry } from './capabilityRegistry.js';
import { taskManager } from './taskManager.js';

export class MemoryManager {
  constructor() {
    this.memoryStore = new Map();
    this.nextMemoryId = 1;
    console.log('MemoryManager initialized');
  }

  _generateId() {
    return `mem_${Date.now()}_${this.nextMemoryId++}`;
  }

  // Privacy Check: Blocks sensitive data
  _isSensitive(value) {
    if (typeof value !== 'string') return false;
    return value.includes('API_KEY') || value.includes('Token') || value.includes('Password');
  }

  saveMemory(key, value, type = 'fact', source = 'user', importance = 1) {
    if (this._isSensitive(value)) {
      console.error("Privacy Violation: Sensitive data blocked from memory storage.");
      return { error: "Sensitive data detected. Storage blocked." };
    }
    const memoryId = this._generateId();
    const now = new Date().toISOString();
    const newMemory = {
      memoryId,
      key,
      value,
      type,
      source,
      createdAt: now,
      updatedAt: now,
      importance
    };
    this.memoryStore.set(memoryId, newMemory);
    return newMemory;
  }

  readMemory(memoryId) {
    const memory = this.memoryStore.get(memoryId);
    return memory ? { success: true, memory } : { success: false, error: "Memory not found." };
  }

  updateMemory(memoryId, updates) {
    const memory = this.memoryStore.get(memoryId);
    if (!memory) return { success: false, error: "Memory not found for update." };
    
    const updated = { ...memory, ...updates, updatedAt: new Date().toISOString() };
    this.memoryStore.set(memoryId, updated);
    return { success: true, memory: updated };
  }

  deleteMemory(memoryId) {
    if (this.memoryStore.has(memoryId)) {
      this.memoryStore.delete(memoryId);
      return { success: true };
    }
    return { success: false, error: "Memory not found for deletion." };
  }

  searchMemory(query, type = null, key = null) {
    const results = Array.from(this.memoryStore.values()).filter(memory => {
      const matchesQuery = memory.value.toLowerCase().includes(query.toLowerCase());
      const matchesType = !type || memory.type === type;
      const matchesKey = !key || memory.key === key;
      return matchesQuery && matchesType && matchesKey;
    });
    return { success: true, results };
  }

  listMemories() {
    return { success: true, memories: Array.from(this.memoryStore.values()) };
  }
}

export const memoryManager = new MemoryManager();