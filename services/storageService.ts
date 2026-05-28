// 本地存储服务 — API 后端 + localStorage 缓存

// 导入DataManager
import { dataManager } from '../core/data/DataManager';
import { apiSet, apiGet, apiRemove } from './apiDataService';

// 是否启用 API 后端（写入时同时写 API）
const USE_API_BACKEND = true;

// 生成UUID的辅助函数，兼容旧浏览器
const generateUUID = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 10);
};

// 获取当前用户ID
const getCurrentUserId = (): string | null => {
  try {
    const sessionStr = localStorage.getItem('sop-session');
    if (sessionStr) {
      const session = JSON.parse(sessionStr);
      return session?.userId || null;
    }
  } catch (error) {
    console.error('获取用户ID失败:', error);
  }
  return null;
};

// 生成稳定的键名
const generateUserKey = (key: string): string => {
  // 避免循环依赖，直接读取session数据
  const userId = getCurrentUserId();
  
  const userKey = userId ? `user-${userId}-${key}` : key;
  console.debug(`generateUserKey: key=${key}, userId=${userId}, userKey=${userKey}`);
  return userKey;
};

export const getData = async <T>(key: string, defaultValue: T): Promise<T> => {
  try {
    // 先检查是否需要数据迁移
    migrateData(); // 迁移函数已改为同步
    
    let userKey = generateUserKey(key);
    let data = localStorage.getItem(userKey);
    
    console.debug(`getData: key=${key}, userKey=${userKey}, dataExists=${data !== null}`);
    
    // 当用户登录后，只从带用户ID前缀的键名获取数据
    // 不再尝试从原始键名获取，避免数据混淆
    if (data === null) {
      return defaultValue;
    }
    
    const parsedData = JSON.parse(data) as T;
    console.debug(`getData: key=${key}, parsedData=${Array.isArray(parsedData) ? `Array(${parsedData.length})` : typeof parsedData}`);
    return parsedData;
  } catch (error) {
    console.error(`获取数据失败 (${key}):`, error);
    // 提供更详细的错误信息
    if (error instanceof SyntaxError) {
      console.error(`数据解析错误 (${key}): 数据格式无效`);
    }
    return defaultValue;
  }
};

export const saveData = async (key: string, data: any): Promise<void> => {
  try {
    const userKey = generateUserKey(key);
    console.debug(`saveData: key=${key}, userKey=${userKey}, dataType=${typeof data}, dataLength=${Array.isArray(data) ? data.length : 'N/A'}`);
    
    // 确保数据每次修改都更新updatedAt时间戳
    const now = new Date().toISOString();
    let processedData = data;
    
    // 处理对象类型数据
    if (typeof data === 'object' && data !== null) {
      if (Array.isArray(data)) {
        // 处理数组，更新每个对象元素的updatedAt
        processedData = data.map(item => {
          if (typeof item === 'object' && item !== null) {
            return {
              ...item,
              updatedAt: now
            };
          }
          return item;
        });
      } else {
        // 处理单个对象，添加或更新updatedAt
        processedData = {
          ...data,
          updatedAt: now
        };
      }
    }
    
    // 验证数据是否可序列化
    const serializedData = JSON.stringify(processedData);
    
    localStorage.setItem(userKey, serializedData);
    
    // 验证保存是否成功
    const savedData = localStorage.getItem(userKey);
    if (savedData !== serializedData) {
      throw new Error('数据保存验证失败');
    }
    
    console.debug(`saveData: 保存成功 (${key})`);
  } catch (error) {
    console.error(`保存数据失败 (${key}):`, error);
    // 提供更详细的错误信息
    if (error instanceof TypeError) {
      console.error(`数据序列化错误 (${key}): 数据包含不可序列化的内容`);
    }
    throw error;
  }
};

export const removeData = async (key: string): Promise<void> => {
  try {
    const userKey = generateUserKey(key);
    localStorage.removeItem(userKey);
    
    // 触发数据变更事件
    dataManager.emit('dataChanged', {
      type: 'storage',
      operation: 'delete',
      data: { key },
      timestamp: Date.now(),
      deletedItem: { key },
      storageKey: key
    });
    
    // 触发数据删除事件
    dataManager.emit('dataDeleted', {
      type: 'storage',
      id: key,
      timestamp: Date.now(),
      storageKey: key
    });
  } catch (error) {
    console.error(`删除数据失败 (${key}):`, error);
    throw error;
  }
};

export const clearAllData = async (): Promise<void> => {
  try {
    const userId = getCurrentUserId();
    if (userId) {
      // 只清除当前用户的数据
      const prefix = `user-${userId}-`;
      const keysToRemove: string[] = [];
      
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix)) {
          keysToRemove.push(key);
        }
      }
      
      for (const key of keysToRemove) {
        localStorage.removeItem(key);
      }
    } else {
      // 未登录时清除所有数据
      localStorage.clear();
    }
  } catch (error) {
    console.error('清除所有数据失败:', error);
    throw error;
  }
};

// 导出DataManager，以便其他服务可以访问
export { dataManager };

// 导出通用的localStorage访问方法，确保所有访问都使用带用户ID前缀的键名
export const getLocalStorageItem = <T>(key: string, defaultValue: T): T => {
  // 特殊处理会话数据，避免循环依赖
  const isSessionKey = key === 'sop-session';
  const storageKey = isSessionKey ? key : generateUserKey(key);
  const data = localStorage.getItem(storageKey);
  if (data === null) {
    return defaultValue;
  }
  try {
    return JSON.parse(data) as T;
  } catch (error) {
    console.error(`解析localStorage数据失败 (${key}):`, error);
    return defaultValue;
  }
};

export const setLocalStorageItem = <T>(key: string, value: T): void => {
  const isSessionKey = key === 'sop-session';
  const storageKey = isSessionKey ? key : generateUserKey(key);
  localStorage.setItem(storageKey, JSON.stringify(value));
  // 同步到 API 后端（非系统键）
  if (USE_API_BACKEND && !isSessionKey) {
    apiSet(key, value);
  }
};

export const removeLocalStorageItem = (key: string): void => {
  const isSessionKey = key === 'sop-session';
  const storageKey = isSessionKey ? key : generateUserKey(key);
  localStorage.removeItem(storageKey);
  // 同步到 API 后端（非系统键）
  if (USE_API_BACKEND && !isSessionKey) {
    apiRemove(key);
  }
};

export const clearLocalStorage = (): void => {
  // 避免循环依赖，直接读取session数据
  let userId: string | null = null;
  try {
    const sessionStr = localStorage.getItem('sop-session');
    if (sessionStr) {
      const session = JSON.parse(sessionStr);
      userId = session?.userId || null;
    }
  } catch (error) {
    console.error('获取用户ID失败:', error);
  }
  
  if (userId) {
    // 只清除当前用户的数据
    const prefix = `user-${userId}-`;
    const keysToRemove: string[] = [];
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        keysToRemove.push(key);
      }
    }
    
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } else {
    // 未登录时清除所有数据
    localStorage.clear();
  }
};

// 导出所有数据
export const exportAllData = async (): Promise<any> => {
  try {
    // 相关存储键列表
    const relevantKeys = [
      'sop-tasks',
      'sop-emotion-records',
      'sop-pomodoro-sessions',
      'sop-pomodoro-settings',
      'sop-pomodoro-stats',
      'pomodoro_detailed_analytics',
      'ai_conversation_history',
      'sop-journal',
      'sop-socialnetwork',
      'sop-creativeinspiration',
      'sop-readingmanagement',
      'sop-lifemap',
      'socialContacts',
      'socialGroups',
      'gifts',
      'settingItems',
      'wishlistItems',
      'financialAccounts',
      'financialTransactions',
      'assets',
      // 添加健身中心相关键
      'fitnessProfile',
      'weightRecords',
      'workoutPlans',
      'workoutLogs',
      'mealLogs',
      'recipes'
    ];

    const data: Record<string, any> = {};
    
    // 收集所有相关数据
    for (const key of relevantKeys) {
      const userKey = generateUserKey(key);
      const value = localStorage.getItem(userKey);
      if (value !== null) {
        data[key] = JSON.parse(value);
      }
    }

    // 返回格式化的导出数据
    return {
      version: '1.0',
      exportTime: new Date().toISOString(),
      data
    };
  } catch (error) {
    console.error('导出数据失败:', error);
    throw error;
  }
};

/**
 * 获取所有相关数据
 * @returns 包含所有相关数据的对象
 */
export const getAllData = async (): Promise<Record<string, any>> => {
  try {
    // 先检查是否需要数据迁移
    migrateData();
    
    // 获取所有键
    const data: Record<string, any> = {};
    
    // 避免循环依赖，直接读取session数据
    let userId: string | null = null;
    try {
      const sessionStr = localStorage.getItem('sop-session');
      if (sessionStr) {
        const session = JSON.parse(sessionStr);
        userId = session?.userId || null;
      }
    } catch (error) {
      console.error('获取用户ID失败:', error);
    }
    
    const prefix = userId ? `user-${userId}-` : '';
    
    // 收集所有数据
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        if (userId) {
          // 只返回当前用户的数据键，去掉前缀
          if (key.startsWith(prefix)) {
            const originalKey = key.substring(prefix.length);
            const value = localStorage.getItem(key);
            if (value !== null) {
              try {
                data[originalKey] = JSON.parse(value);
              } catch (error) {
                console.error(`解析数据失败 (${originalKey}):`, error);
                data[originalKey] = null;
              }
            }
          }
        } else {
          // 未登录时返回所有键
          const value = localStorage.getItem(key);
          if (value !== null) {
            try {
              data[key] = JSON.parse(value);
            } catch (error) {
              console.error(`解析数据失败 (${key}):`, error);
              data[key] = null;
            }
          }
        }
      }
    }
    
    return data;
  } catch (error) {
    console.error('获取所有数据失败:', error);
    return {};
  }
};

/**
 * 智能更新或插入项目
 * @param key 存储键
 * @param items 要更新或插入的项目列表
 * @param idField 用于标识项目的字段名，默认为'id'
 * @returns 更新后的项目列表
 */
export const upsertItems = async <T extends Record<string, any>>(key: string, items: T[], idField: string = 'id'): Promise<T[]> => {
  try {
    // 先获取现有数据
    const existingData = await getData<T[]>(key, []);
    
    // 创建现有项目的映射
    const existingMap = new Map(existingData.map(item => [item[idField], item]));
    
    // 使用ISO格式的时间戳，与其他系统保持一致
    const now = new Date().toISOString();
    
    // 更新或插入项目
    for (const item of items) {
      if (item[idField]) {
        // 如果项目已存在，更新它
        existingMap.set(item[idField], {
          ...existingMap.get(item[idField]),
          ...item,
          updatedAt: now
        });
      } else {
        // 如果项目不存在，添加它并生成ID
        const newItem = {
          ...item,
          [idField]: generateUUID(),
          createdAt: now,
          updatedAt: now
        };
        existingMap.set(newItem[idField], newItem as T);
      }
    }
    
    // 转换回数组并保存
    const updatedData = Array.from(existingMap.values());
    await saveData(key, updatedData);
    
    return updatedData;
  } catch (error) {
    console.error('智能更新或插入项目失败:', error);
    throw error;
  }
};

// 导入数据
export const importData = async (importedData: any, mode: 'overwrite' | 'merge' | 'upsert' = 'overwrite'): Promise<{ success: boolean; message: string; importedKeys: string[] }> => {
  try {
    let dataToImport: Record<string, any>;
    
    // 处理不同的数据格式
    if (importedData && importedData.data) {
      // 格式：{ data: { key1: value1, key2: value2 } }
      dataToImport = importedData.data;
    } else if (importedData && typeof importedData === 'object') {
      // 格式：{ key1: value1, key2: value2 }
      dataToImport = importedData;
    } else {
      return { success: false, message: '无效的导入数据格式', importedKeys: [] };
    }

    const importedKeys: string[] = [];
    
    // 处理每个数据项
    for (const [key, value] of Object.entries(dataToImport)) {
      const userKey = generateUserKey(key);
      
      if (mode === 'overwrite') {
        // 覆盖模式：直接设置新值
        localStorage.setItem(userKey, JSON.stringify(value));
        importedKeys.push(key);
      } else {
        // 合并或更新模式
        const existingValueStr = localStorage.getItem(userKey);
        
        if (!existingValueStr) {
          // 目标不存在，直接设置
          localStorage.setItem(userKey, JSON.stringify(value));
          importedKeys.push(key);
        } else {
          // 目标存在，进行合并或更新
          const existingValue = JSON.parse(existingValueStr);
          
          if (Array.isArray(existingValue) && Array.isArray(value)) {
            // 数组合并
            let merged: any[];
            
            if (mode === 'upsert') {
              // upsert模式：基于id去重，更新现有项，添加新项
              const existingMap = new Map();
              
              // 先添加现有项
              existingValue.forEach(item => {
                if (item && item.id) {
                  existingMap.set(item.id, item);
                }
              });
              
              // 再添加或更新导入项
              value.forEach(item => {
                if (item && item.id) {
                  // 更新现有项或添加新项
                  existingMap.set(item.id, { ...existingMap.get(item.id), ...item, updatedAt: Date.now() });
                } else {
                  // 没有id的项直接添加
                  existingMap.set(Date.now().toString() + Math.random().toString(36).substr(2), {
                    ...item,
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                  });
                }
              });
              
              merged = Array.from(existingMap.values());
            } else {
              // merge模式：简单合并，保留重复项
              merged = [...existingValue, ...value];
            }
            
            localStorage.setItem(userKey, JSON.stringify(merged));
            importedKeys.push(key);
          } else if (typeof existingValue === 'object' && typeof value === 'object' && existingValue !== null && value !== null) {
            // 对象合并
            const merged = { ...existingValue, ...value };
            localStorage.setItem(userKey, JSON.stringify(merged));
            importedKeys.push(key);
          } else {
            // 类型不匹配，使用新值覆盖
            localStorage.setItem(userKey, JSON.stringify(value));
            importedKeys.push(key);
          }
        }
      }
    }

    return { 
      success: true, 
      message: `成功导入 ${importedKeys.length} 个数据项`, 
      importedKeys 
    };
  } catch (error: any) {
    console.error('导入数据失败:', error);
    return { 
      success: false, 
      message: `导入失败: ${error.message}`, 
      importedKeys: [] 
    };
  }
};

// 数据迁移功能
const migrateData = (): void => {
  // 检查是否已经迁移过
  const hasMigrated = localStorage.getItem('dataMigrated');
  if (hasMigrated === 'true') {
    return;
  }

  try {
    console.log('开始数据迁移...');
    
    // 1. 获取所有旧数据，添加更安全的JSON解析
    const getParsedData = (key: string, defaultValue: any = []) => {
      try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : defaultValue;
      } catch (error) {
        console.error(`解析数据失败 (${key}):`, error);
        return defaultValue;
      }
    };
    
    // 只处理相关数据，不影响健身中心数据
    const oldContacts = getParsedData('contacts', []);
    const oldInteractions = getParsedData('interactions', []);
    const oldGifts = getParsedData('gifts', []);
    const socialContacts = getParsedData('socialContacts', []);
    const socialGroups = getParsedData('socialGroups', []);
    
    // 2. 合并联系人数据
    const mergedContacts: any[] = [];
    const contactIdMap: Record<string, string> = {};
    
    // 处理社交网络联系人，添加数据验证
    socialContacts.forEach((contact: any) => {
      if (contact && contact.name && contact.id) {
        mergedContacts.push(contact);
        contactIdMap[contact.name] = contact.id;
      }
    });
    
    // 处理人际关系管理联系人，添加数据验证
    oldContacts.forEach((contact: any) => {
      if (!contact || !contact.name) return;
      
      // 检查是否已存在
      const existingContact = mergedContacts.find(c => c.name === contact.name);
      if (existingContact) {
        // 合并字段，确保类型安全
        existingContact.profile = contact.profile || existingContact.profile || '';
        existingContact.company = contact.company || existingContact.company || '';
        existingContact.position = contact.position || existingContact.position || '';
        existingContact.location = contact.location || existingContact.location || '';
        existingContact.relationshipStatus = contact.relationshipStatus || existingContact.relationshipStatus || '';
        existingContact.relationshipType = contact.relationshipType || existingContact.relationship || '';
        existingContact.relationship = existingContact.relationship || contact.relationshipType || '';
        existingContact.createdAt = existingContact.createdAt || contact.createdAt || Date.now();
        existingContact.updatedAt = existingContact.updatedAt || contact.updatedAt || Date.now();
        
        contactIdMap[contact.name] = existingContact.id;
      } else {
        // 创建新联系人，使用安全的UUID生成
        const newContact = {
          id: contact.id || generateUUID(),
          name: contact.name,
          avatar: contact.avatar || '👤',
          relationship: contact.relationshipType || '',
          relationshipStatus: contact.relationshipStatus || '',
          relationshipType: contact.relationshipType || '',
          closeness: contact.closeness || 3,
          lastContact: contact.lastContact || Date.now(),
          contactFrequency: contact.contactFrequency || 'monthly',
          notes: contact.notes || '',
          tags: contact.tags || [],
          profile: contact.profile || '',
          company: contact.company || '',
          position: contact.position || '',
          location: contact.location || '',
          socialMedia: contact.socialMedia || {},
          importantDates: contact.importantDates || {},
          interactions: [],
          createdAt: contact.createdAt || Date.now(),
          updatedAt: contact.updatedAt || Date.now()
        };
        mergedContacts.push(newContact);
        contactIdMap[contact.name] = newContact.id;
      }
    });
    
    // 3. 合并互动记录，简化逻辑
    oldInteractions.forEach((interaction: any) => {
      if (!interaction || !interaction.contact) return;
      
      // 查找对应的联系人
      const contact = mergedContacts.find(c => c.name === interaction.contact);
      if (contact) {
        const newInteraction = {
          id: interaction.id || generateUUID(),
          type: interaction.type || 'meeting',
          date: interaction.date || Date.now(),
          note: interaction.details || interaction.note || '',
          details: interaction.details || interaction.note || '',
          contact: interaction.contact,
          occasion: interaction.occasion || '',
          tags: interaction.tags || [],
          sentiment: interaction.sentiment || 'neutral',
          createdAt: interaction.createdAt || Date.now(),
          updatedAt: interaction.updatedAt || Date.now()
        };
        
        // 添加到联系人的互动记录中
        if (!contact.interactions) {
          contact.interactions = [];
        }
        contact.interactions.push(newInteraction);
      }
    });
    
    // 4. 保存礼尚往来数据，确保数据完整性
    const gifts = oldGifts.map((gift: any) => ({
      ...gift,
      id: gift.id || generateUUID(),
      createdAt: gift.createdAt || Date.now(),
      updatedAt: gift.updatedAt || Date.now()
    }));
    
    // 5. 保存合并后的数据（同步操作，避免影响其他功能）
    localStorage.setItem('socialContacts', JSON.stringify(mergedContacts));
    localStorage.setItem('socialGroups', JSON.stringify(socialGroups));
    localStorage.setItem('gifts', JSON.stringify(gifts));
    
    // 6. 标记迁移完成（仅在成功时标记）
    localStorage.setItem('dataMigrated', 'true');
    
    console.log('数据迁移完成!');
    
  } catch (error) {
    console.error('数据迁移失败:', error);
    // 迁移失败时不标记完成，允许后续尝试
    // 避免影响其他功能的数据存取
  }
};

/**
 * 用户数据迁移：将无前缀的旧 localStorage 数据迁移到带 user-{userId}- 前缀的新 key
 * 在用户首次登录后调用，确保旧数据不会丢失
 * 每个用户只迁移一次（用 `data-prefix-migrated-{userId}` 标记）
 */
export const migrateToUserPrefix = (userId: string): void => {
  if (!userId) return;

  const flag = `data-prefix-migrated-${userId}`;
  if (localStorage.getItem(flag) === 'true') return;

  // 所有可能的 SOP 数据 key（不含前缀）
  const knownKeys = [
    'sop-tasks', 'sop-emotion-records', 'sop-pomodoro-sessions',
    'sop-pomodoro-settings', 'sop-pomodoro-stats', 'pomodoro_detailed_analytics',
    'ai_conversation_history', 'sop-journal', 'sop-socialnetwork',
    'sop-creativeinspiration', 'sop-readingmanagement', 'sop-lifemap',
    'socialContacts', 'socialGroups', 'gifts', 'settingItems', 'wishlistItems',
    'financialAccounts', 'financialTransactions', 'assets',
    'fitnessProfile', 'weightRecords', 'workoutPlans', 'workoutLogs',
    'mealLogs', 'recipes',
    'diaryEntries', 'knowledgeEntries', 'habits', 'dailyHabits',
    'weeklyHabitOverviews', 'monthlyHabitDashboards', 'habitGoals',
    'habitDefinitions', 'excuseSolutions', 'rewards',
    'lifeos-chat-history', 'readingBooks', 'budgets',
  ];

  const prefix = `user-${userId}-`;
  let migrated = 0;

  for (const key of knownKeys) {
    const newKey = prefix + key;
    // 只在：旧 key 存在 + 新 key 不存在 时迁移
    const oldValue = localStorage.getItem(key);
    const newValue = localStorage.getItem(newKey);
    if (oldValue !== null && newValue === null) {
      localStorage.setItem(newKey, oldValue);
      migrated++;
    }
  }

  localStorage.setItem(flag, 'true');
  if (migrated > 0) {
    console.log(`[数据迁移] 已为用户 ${userId} 迁移 ${migrated} 条旧数据到新前缀`);
  }
};