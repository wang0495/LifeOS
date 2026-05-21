// Web Worker 数据库操作包装器 - 在主线程中使用 Worker 进行非阻塞操作

let worker: Worker | null = null;
let pendingCallbacks: Map<string, { resolve: (value: any) => void; reject: (error: any) => void }> = new Map();
let messageId = 0;

const getWorker = (): Worker => {
  if (!worker) {
    worker = new Worker(new URL('./db.worker.ts', import.meta.url), { type: 'module' });
    
    worker.onmessage = (event) => {
      const { id, success, result, error } = event.data;
      const callback = pendingCallbacks.get(id);
      
      if (callback) {
        pendingCallbacks.delete(id);
        if (success) {
          callback.resolve(result);
        } else {
          callback.reject(new Error(error));
        }
      }
    };

    worker.onerror = (error) => {
      console.error('[DB Worker] Error:', error);
    };
  }
  
  return worker;
};

const sendToWorker = <T>(type: string, payload?: any): Promise<T> => {
  return new Promise((resolve, reject) => {
    const id = `msg_${++messageId}_${Date.now()}`;
    const worker = getWorker();
    
    pendingCallbacks.set(id, { resolve, reject });
    
    worker.postMessage({ type, payload, id });
  });
};

// 批量操作方法 - 使用 Worker
export async function workerGetAllTasks(): Promise<any[]> {
  return sendToWorker('GET_ALL_TASKS');
}

export async function workerGetAllEvents(): Promise<any[]> {
  return sendToWorker('GET_ALL_EVENTS');
}

export async function workerBulkAddTasks(tasks: any[]): Promise<any> {
  return sendToWorker('BULK_ADD_TASKS', tasks);
}

export async function workerBulkUpdateTasks(updates: Array<{ id: number; changes: any }>): Promise<any> {
  return sendToWorker('BULK_UPDATE_TASKS', updates);
}

export async function workerBulkDeleteTasks(ids: number[]): Promise<any> {
  return sendToWorker('BULK_DELETE_TASKS', ids);
}

export async function workerBulkAddEvents(events: any[]): Promise<any> {
  return sendToWorker('BULK_ADD_EVENTS', events);
}

export async function workerClearAllData(): Promise<any> {
  return sendToWorker('CLEAR_ALL');
}

export async function workerPing(): Promise<string> {
  return sendToWorker('PING');
}

// 终止 Worker
export function terminateWorker(): void {
  if (worker) {
    worker.terminate();
    worker = null;
    pendingCallbacks.clear();
  }
}
