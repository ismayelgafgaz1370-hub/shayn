// Task Manager - مدیریت وضعیت Task ها
// این کلاس وضعیت هر درخواست کاربر را نگهداری و مدیریت می کند.

export class TaskManager {
    constructor() {
        this.tasks = new Map();
        this.nextTaskId = 1;
    }

    createTask(userInput, capabilityName) {
        const taskId = `T${this.nextTaskId++}`;
        const task = {
            id: taskId,
            userInput: userInput,
            capability: capabilityName,
            status: 'queued', // queued, analyzing, running, waiting, completed, failed, cancelled
            startTime: Date.now(),
            endTime: null,
            currentStep: 'Initialization',
            result: null,
            error: null,
            progress: 0
        };
        this.tasks.set(taskId, task);
        console.log(`Task ${taskId} created for ${capabilityName}`);
        return taskId;
    }

    updateTaskStatus(taskId, status, step = null, result = null, error = null, progress = null) {
        const task = this.tasks.get(taskId);
        if (task) {
            task.status = status;
            if (step) task.currentStep = step;
            if (result) task.result = result;
            if (error) task.error = error;
            if (progress !== null) task.progress = progress;

            if (status === 'completed' || status === 'failed' || status === 'cancelled') {
                task.endTime = Date.now();
            }
        }
    }

    getTask(taskId) {
        return this.tasks.get(taskId);
    }

    getAllTasks() {
        return Array.from(this.tasks.values());
    }
}

export const taskManager = new TaskManager();