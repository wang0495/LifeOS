// IndexedDB Worker - 将所有数据库操作移至 Worker 线程，不阻塞主线程

const TASK_LIMIT = 5000;

interface Task {
  id?: number;
  uuid: string;
  title: string;
  description?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  dueDate: string | null;
  estimatedTime: number;
  actualTime: number;
  completedAt: string | null;
  isCalendarEvent: boolean;
  startDate?: string;
  endDate?: string;
  allDay: boolean;
  color?: string;
  location?: string;
  reminderMinutes?: number;
  parentId: string | null;
  isExpanded: boolean;
  level: number;
  progress: number;
  projectId: string | null;
  createdAt: string;
  updatedAt: string;
  syncedAt?: number;
  deleted: boolean;
}

interface CalendarEvent {
  id?: number;
  uuid: string;
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  allDay: boolean;
  color: string;
  location?: string;
  reminderMinutes?: number;
  relatedTaskId?: string;
  createdAt: string;
  updatedAt: string;
  syncedAt?: number;
  deleted: boolean;
}

let db: IDBDatabase | null = null;
const DB_NAME = 'SOPDatabase';
const DB_VERSION = 1;

const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    if (db) {
      resolve(db);
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const database = (event.target as IDBOpenDBRequest).result;

      if (!database.objectStoreNames.contains('tasks')) {
        const taskStore = database.createObjectStore('tasks', { keyPath: 'id', autoIncrement: true });
        taskStore.createIndex('uuid', 'uuid', { unique: true });
        taskStore.createIndex('status', 'status', { unique: false });
      }

      if (!database.objectStoreNames.contains('calendarEvents')) {
        const eventStore = database.createObjectStore('calendarEvents', { keyPath: 'id', autoIncrement: true });
        eventStore.createIndex('uuid', 'uuid', { unique: true });
        eventStore.createIndex('startDate', 'startDate', { unique: false });
      }
    };
  });
};

const dbOperation = async <T>(
  storeName: string,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T> | Promise<T>
): Promise<T> => {
  const database = await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    
    transaction.onerror = () => reject(transaction.error);
    transaction.oncomplete = () => resolve(undefined as unknown as T);

    Promise.resolve(operation(store))
      .then((request) => {
        if (request instanceof IDBRequest) {
          request.onsuccess = () => resolve(request.result as T);
          request.onerror = () => reject(request.error);
        } else {
          resolve(request);
        }
      })
      .catch(reject);
  });
};

const dbTransaction = async <T>(
  storeNames: string[],
  mode: IDBTransactionMode,
  operation: (transaction: IDBTransaction) => Promise<T>
): Promise<T> => {
  const database = await initDB();
  
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeNames, mode);
    
    transaction.onerror = () => reject(transaction.error);
    transaction.oncomplete = () => resolve(undefined as unknown as T);

    Promise.resolve(operation(transaction))
      .then(resolve)
      .catch(reject);
  });
};

// 消息处理
self.onmessage = async (event: MessageEvent) => {
  const { type, payload, id } = event.data;

  try {
    let result: any;

    switch (type) {
      case 'GET_ALL_TASKS': {
        result = await dbOperation<Task[]>('tasks', 'readonly', (store) => {
          return new Promise((resolve, reject) => {
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
          });
        });
        break;
      }

      case 'GET_ALL_EVENTS': {
        result = await dbOperation<CalendarEvent[]>('calendarEvents', 'readonly', (store) => {
          return new Promise((resolve, reject) => {
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
          });
        });
        break;
      }

      case 'BULK_ADD_TASKS': {
        const tasks: Task[] = payload;
        result = await dbOperation<IDBValidKey[]>('tasks', 'readwrite', (store) => {
          return store.bulkAdd(tasks);
        });
        break;
      }

      case 'BULK_UPDATE_TASKS': {
        const updates: Array<{ id: number; changes: Partial<Task> }> = payload;
        await dbTransaction(['tasks'], 'readwrite', async (transaction) => {
          for (const update of updates) {
            const store = transaction.objectStore('tasks');
            const request = store.get(update.id);
            await new Promise<void>((resolve, reject) => {
              request.onsuccess = () => {
                const data = request.result;
                if (data) {
                  const updated = { ...data, ...update.changes };
                  store.put(updated);
                }
                resolve();
              };
              request.onerror = () => reject(request.error);
            });
          }
        });
        result = updates.length;
        break;
      }

      case 'BULK_DELETE_TASKS': {
        const ids: number[] = payload;
        result = await dbOperation<undefined>('tasks', 'readwrite', (store) => {
          return store.bulkDelete(ids);
        });
        break;
      }

      case 'BULK_ADD_EVENTS': {
        const events: CalendarEvent[] = payload;
        result = await dbOperation<IDBValidKey[]>('calendarEvents', 'readwrite', (store) => {
          return store.bulkAdd(events);
        });
        break;
      }

      case 'CLEAR_ALL': {
        await dbTransaction(
          ['tasks', 'calendarEvents', 'pomodoroSessions', 'pomodoroSettings',
           'courses', 'attendances', 'extraHours', 'teachingPlans', 'classProgresses',
           'emotionRecords', 'habits', 'habitLogs', 'financialAccounts', 'financialTransactions',
           'assets', 'socialContacts', 'socialGroups', 'gifts', 'journalEntries',
           'readingItems', 'creativeInspirations', 'lifeMapNodes', 'wishlistItems',
           'settingItems', 'aiConversations', 'aiModels', 'fitnessProfiles', 'users',
           'weightRecords', 'workoutPlans', 'workoutLogs', 'mealLogs', 'syncHistory',
           'learningTasks', 'learningResources', 'happyActivities', 'inboxItems',
           'creativeIdeas', 'futureLetters', 'recipes', 'habitDefinitions', 'dailyHabits',
           'habitGoals', 'healthRecords', 'creativeProjects', 'historicalPeople',
           'historicalEvents', 'historicalDocuments'],
          'readwrite',
          async (transaction) => {
            const storeNames = transaction.objectStoreNames;
            for (let i = 0; i < storeNames.length; i++) {
              const store = transaction.objectStore(storeNames[i]);
              store.clear();
            }
          }
        );
        result = true;
        break;
      }

      case 'PING': {
        result = 'pong';
        break;
      }

      default:
        throw new Error(`Unknown message type: ${type}`);
    }

    self.postMessage({ id, success: true, result });

  } catch (error: any) {
    self.postMessage({ id, success: false, error: error?.message || String(error) });
  }
};

export {};
