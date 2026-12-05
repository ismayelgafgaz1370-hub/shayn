export class LearningEngine {
  constructor() {
    this.records = new Map();
    this.patterns = new Map();
  }

  registerFeedback(userFeedback) {
    if (this.isSensitive(userFeedback)) {
      return { error: "sensitive_data" };
    }
    const record = {
      id: Date.now().toString(),
      userFeedback: userFeedback,
      correction: null,
      learningType: "feedback",
      timestamp: new Date().toISOString(),
      source: "user"
    };
    this.records.set(record.id, record);
    this.detectPatterns();
    return { success: true, recordId: record.id };
  }

  registerCorrection(originalText, correctedText) {
    if (this.isSensitive(originalText) || this.isSensitive(correctedText)) {
      return { error: "sensitive_data" };
    }
    const record = {
      id: new Date().toISOString(),
      originalText: originalText,
      correctedText: correctedText,
      learningType: "correction",
      timestamp: new Date().toISOString(),
      source: "user"
    };
    this.records.set(record.id, record);
    this.detectPatterns();
    return { success: true, recordId: record.id };
  }

  detectPatterns() {
    // Scan for repeated patterns in recent records
    const recentRecords = Array.from(this.records.values()).filter(r => 
      (r.learningType === "feedback" || r.learningType === "correction") &&
      new Date().getTime() - new Date(r.timestamp).getTime() < 86400000 // 24 hours
    );

    const feedbackPatterns = new Map();
    const correctionPatterns = new Map();

    recentRecords.forEach(record => {
      if (record.learningType === "feedback") {
        const key = record.userFeedback.toLowerCase().substring(0, 50);
        feedbackPatterns.set(key, (feedbackPatterns.get(key) || 0) + 1);
      } else if (record.learningType === "correction") {
        const key = `${record.originalText.toLowerCase().substring(0, 30)} -> ${record.correctedText.toLowerCase().substring(0, 30)}`;
        correctionPatterns.set(key, (correctionPatterns.get(key) || 0) + 1);
      }
    });

    // Store patterns for future reference
    this.patterns.set("feedbackPatterns", feedbackPatterns);
    this.patterns.set("correctionPatterns", correctionPatterns);
  }

  retrieveRecords(filter = {}) {
    const allRecords = Array.from(this.records.values());
    return allRecords.filter(record => {
      return Object.keys(filter).every(key => {
        const value = filter[key];
        switch(key) {
          case "learningType":
            return record.learningType === value;
          case "timestamp":
            return new Date(record.timestamp).getTime() >= new Date(filter.timestamp).getTime();
          case "source":
            return record.source === value;
          default:
            return true;
        }
      });
    });
  }

  updateRecord(learningRecordId, updates) {
    if (!this.records.has(learningRecordId)) {
      return { error: "record_not_found" };
    }
    const record = this.records.get(learningRecordId);
    Object.keys(updates).forEach(key => {
      if (key in record) {
        record[key] = updates[key];
      }
    });
    this.records.set(learningRecordId, record);
    return { success: true };
  }

  deleteRecord(learningRecordId) {
    if (!this.records.has(learningRecordId)) {
      return { error: "record_not_found" };
    }
    this.records.delete(learningRecordId);
    return { success: true };
  }

  listRecords() {
    return Array.from(this.records.values()).map(record => ({
      id: record.id,
      type: record.learningType,
      timestamp: record.timestamp,
      source: record.source
    }));
  }

  isSensitive(text) {
    const sensitivePatterns = [
      /api[_\-]?key/i,
      /token/i,
      /password/i,
      /secret/i,
      /key/i,
      /credential/i,
      /secret/i,
      /token/i,
      /pass/i
    ];
    return sensitivePatterns.some(pattern => pattern.test(text));
  }
}

export const learningEngine = new LearningEngine();