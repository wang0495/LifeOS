/**
 * DataStoreCenter 访问函数
 * 提供对DataStoreCenter实例的访问
 */

import { dataStoreCenter } from './DataStoreCenter.js';

/**
 * 获取DataStoreCenter实例
 * @returns {DataStoreCenter} DataStoreCenter实例
 */
export function getDataStoreCenter() {
  return dataStoreCenter;
}

/**
 * 获取已初始化的DataStoreCenter实例
 * @returns {Promise<DataStoreCenter>} 已初始化的DataStoreCenter实例
 */
export async function getInitializedDataStoreCenter() {
  await dataStoreCenter.waitForInitialization();
  return dataStoreCenter;
}

/**
 * 快速保存数据
 * @param {string} moduleName - 模块名称
 * @param {string} key - 数据键
 * @param {*} data - 数据
 * @returns {Promise<boolean>} 是否成功
 */
export async function saveData(moduleName, key, data) {
  try {
    console.log(`[DataStoreAccess] 开始保存数据 [${moduleName}.${key}]`, data);
    await getInitializedDataStoreCenter();
    const result = await dataStoreCenter.saveData(moduleName, key, data);
    console.log(`[DataStoreAccess] 数据保存成功 [${moduleName}.${key}]`);
    return result;
  } catch (error) {
    console.error(`保存数据失败 [${moduleName}.${key}]:`, error);
    return false;
  }
}

/**
 * 快速获取数据
 * @param {string} moduleName - 模块名称
 * @param {string} key - 数据键
 * @param {*} defaultValue - 默认值
 * @returns {Promise<*>} 数据或默认值
 */
export async function getData(moduleName, key = null, defaultValue = null) {
  try {
    console.log(`[DataStoreAccess] 开始获取数据 [${moduleName}.${key}]`);
    await getInitializedDataStoreCenter();
    const result = dataStoreCenter.getData(moduleName, key, defaultValue);
    console.log(`[DataStoreAccess] 获取数据成功 [${moduleName}.${key}]`, result);
    return result;
  } catch (error) {
    console.error(`获取数据失败 [${moduleName}.${key}]:`, error);
    return defaultValue;
  }
}

/**
 * 快速删除数据
 * @param {string} moduleName - 模块名称
 * @param {string} key - 数据键
 * @returns {Promise<boolean>} 是否成功
 */
export async function deleteData(moduleName, key = null) {
  try {
    await getInitializedDataStoreCenter();
    await dataStoreCenter.deleteData(moduleName, key);
    return true;
  } catch (error) {
    console.error(`删除数据失败 [${moduleName}.${key}]:`, error);
    return false;
  }
}

/**
 * 导出所有数据
 * @returns {Promise<Object>} 所有数据
 */
export async function exportAllData() {
  try {
    await getInitializedDataStoreCenter();
    return dataStoreCenter.exportAllData();
  } catch (error) {
    console.error('导出数据失败:', error);
    return { timestamp: new Date(), version: '1.0', data: {} };
  }
}

/**
 * 导入数据
 * @param {Object} importData - 要导入的数据
 * @returns {Promise<Array>} 导入结果
 */
export async function importData(importData) {
  try {
    await getInitializedDataStoreCenter();
    return await dataStoreCenter.importData(importData);
  } catch (error) {
    console.error('导入数据失败:', error);
    return [];
  }
}