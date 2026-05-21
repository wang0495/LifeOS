// 增强版API日志中间件，记录详细请求数据

import fs from 'fs';
import path from 'path';

// 日志存储路径
const LOGS_FILE = path.join('./data', 'logs.json');

// 配置
const CONFIG = {
  MAX_BODY_SIZE: 1024 * 5, // 最大请求体大小：5KB
  MAX_RESPONSE_SIZE: 1024 * 5, // 最大响应体大小：5KB
  SENSITIVE_FIELDS: ['password', 'token', 'authorization', 'secret', 'key', 'credentials'],
  BODY_TRUNCATED: '[TRUNCATED]',
  RESPONSE_TRUNCATED: '[TRUNCATED]'
};

// 确保数据目录存在
const ensureDataDir = () => {
  try {
    const dataDir = path.dirname(LOGS_FILE);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
      console.log(`创建数据目录: ${dataDir}`);
    }
  } catch (error) {
    console.error('创建数据目录失败:', error);
  }
};

// 生成唯一ID
const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
};

// 过滤敏感信息
const filterSensitiveData = (data) => {
  if (!data || typeof data !== 'object') {
    return data;
  }
  
  // 创建深拷贝，避免修改原始数据
  const result = JSON.parse(JSON.stringify(data));
  
  // 递归过滤敏感字段
  const filterRecursive = (obj) => {
    if (!obj || typeof obj !== 'object') {
      return;
    }
    
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        const lowerKey = key.toLowerCase();
        
        // 检查是否是敏感字段
        if (CONFIG.SENSITIVE_FIELDS.some(field => lowerKey.includes(field))) {
          obj[key] = '***';
        } else if (typeof obj[key] === 'object' && obj[key] !== null) {
          // 递归处理嵌套对象
          filterRecursive(obj[key]);
        }
      }
    }
  };
  
  filterRecursive(result);
  return result;
};

// 智能截断JSON对象，确保截断后仍为有效的JSON
const smartTruncate = (obj, maxSize, truncatedMark) => {
  // 先尝试直接返回完整对象
  let fullStr = JSON.stringify(obj);
  if (fullStr.length <= maxSize) {
    return obj;
  }

  // 如果是数组，尝试截断数组元素
  if (Array.isArray(obj)) {
    let truncatedArray = [...obj];
    while (truncatedArray.length > 0) {
      const truncatedObj = {
        ...obj,
        [truncatedMark]: true,
        truncatedCount: obj.length - truncatedArray.length,
        originalLength: obj.length
      };
      const truncatedStr = JSON.stringify(truncatedObj);
      if (truncatedStr.length <= maxSize) {
        return truncatedObj;
      }
      truncatedArray.pop();
    }
    // 如果数组元素全删完还是太大，返回空数组加截断标记
    return {
      [truncatedMark]: true,
      truncatedCount: obj.length,
      originalLength: obj.length
    };
  }

  // 如果是对象，尝试移除属性
  if (typeof obj === 'object' && obj !== null) {
    const keys = Object.keys(obj);
    let truncatedObj = { ...obj };
    
    for (const key of keys) {
      // 尝试截断当前属性值
      if (typeof truncatedObj[key] === 'object' && truncatedObj[key] !== null) {
        const truncatedValue = smartTruncate(truncatedObj[key], maxSize, truncatedMark);
        const tempObj = {
          ...truncatedObj,
          [key]: truncatedValue
        };
        const tempStr = JSON.stringify(tempObj);
        if (tempStr.length <= maxSize) {
          return tempObj;
        }
      }
      
      // 如果截断属性值不行，尝试移除该属性
      delete truncatedObj[key];
      truncatedObj[truncatedMark] = true;
      truncatedObj.truncatedKeys = [...(truncatedObj.truncatedKeys || []), key];
      
      const truncatedStr = JSON.stringify(truncatedObj);
      if (truncatedStr.length <= maxSize) {
        return truncatedObj;
      }
    }
  }

  // 如果以上方法都不行，返回简化的截断对象
  return {
    [truncatedMark]: true,
    originalType: typeof obj,
    originalLength: Array.isArray(obj) ? obj.length : (typeof obj === 'string' ? obj.length : undefined)
  };
};

// 截断大请求体
const truncateBody = (body) => {
  try {
    return smartTruncate(body, CONFIG.MAX_BODY_SIZE, CONFIG.BODY_TRUNCATED);
  } catch (error) {
    console.error('截断请求体失败:', error);
    return body;
  }
};

// 截断大响应体
const truncateResponse = (response) => {
  try {
    return smartTruncate(response, CONFIG.MAX_RESPONSE_SIZE, CONFIG.RESPONSE_TRUNCATED);
  } catch (error) {
    console.error('截断响应体失败:', error);
    return response;
  }
};

// 增强版API日志中间件
const apiLogger = (req, res, next) => {
  console.log('API日志中间件开始执行');
  
  // 记录请求开始时间
  const startTime = Date.now();
  
  // 生成日志ID
  const logId = generateId();
  
  // 记录基本请求信息（不包括请求体，因为此时可能还没有被完全解析）
  const requestInfo = {
    method: req.method,
    path: req.path,
    headers: {
      'content-type': req.headers['content-type'],
      'user-agent': req.headers['user-agent'],
      'accept': req.headers['accept']
    },
    query: req.query, // 完整记录GET查询参数
    body: null, // 初始化请求体，将在响应结束时填充
    size: 0
  };
  
  // 识别同步方向
  let syncDirection = null;
  if (req.method === 'GET') {
    syncDirection = '从服务器同步';
  } else if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    syncDirection = '同步到服务器';
  }
  
  // 识别模块
  let module = '其他';
  if (req.path.startsWith('/api/data')) {
    module = '数据模块';
  } else if (req.path.startsWith('/api/auth')) {
    module = '认证模块';
  } else if (req.path === '/health') {
    module = '健康检查';
  } else if (req.path.startsWith('/api')) {
    module = 'API模块';
  }
  
  // 初始化数据列
  let columns = [];
  
  // 构建初始日志条目
  const logEntry = {
    id: logId,
    userId: req.userId || req.user?.userId || null,
    username: req.username || req.user?.username || null,
    level: 'INFO',
    operation: req.method,
    description: `${req.method} ${req.path}`,
    timestamp: startTime,
    ip: req.ip || req.connection.remoteAddress || '127.0.0.1',
    userAgent: req.headers['user-agent'],
    result: 'success',
    request: requestInfo,
    sessionId: req.session?.id || null,
    correlationId: logId, // 使用日志ID作为关联ID
    userIdSource: req.userId ? 'req.userId' : (req.user?.userId ? 'req.user.userId' : 'none'),
    duration: 0,
    syncDirection: syncDirection,
    module: module,
    columns: columns
  };
  
  // 保存日志到文件的函数
  const saveLog = (finalLogEntry) => {
    try {
      ensureDataDir();
      
      // 读取现有日志
      let logs = [];
      if (fs.existsSync(LOGS_FILE)) {
        const logsData = fs.readFileSync(LOGS_FILE, 'utf-8');
        logs = JSON.parse(logsData);
        console.log(`读取现有日志: ${logs.length} 条`);
      }
      
      // 添加新日志到开头
      logs.unshift(finalLogEntry);
      
      // 限制日志数量（最多10000条）
      if (logs.length > 10000) {
        logs = logs.slice(0, 10000);
        console.log('日志数量超过10000，截断日志');
      }
      
      // 保存日志
      fs.writeFileSync(LOGS_FILE, JSON.stringify(logs, null, 2), 'utf-8');
      console.log(`日志保存成功: ${finalLogEntry.id}`);
    } catch (error) {
      console.error('保存API日志失败:', error);
    }
  };
  
  // 收集响应数据
  let responseData = [];
  
  // 重写res.write方法，收集响应数据
  const originalWrite = res.write;
  res.write = function(chunk, encoding) {
    if (chunk) {
      responseData.push(chunk instanceof Buffer ? chunk : Buffer.from(chunk, encoding));
    }
    return originalWrite.call(this, chunk, encoding);
  };
  
  // 监听响应结束事件
  const originalEnd = res.end;
  res.end = function(chunk, encoding) {
    try {
      console.log(`响应结束: ${req.method} ${req.path}`);
      
      // 记录响应结束时间和持续时间
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // 如果有最后一块数据，添加到响应数据中
      if (chunk) {
        responseData.push(chunk instanceof Buffer ? chunk : Buffer.from(chunk, encoding));
      }
      
      // 处理响应数据
      let responseContent = null;
      let responseBody = null;
      
      // 此时请求体已经被完全解析，处理请求体
      if (req.method === 'GET') {
        // GET请求，从query参数和path参数提取列信息
        if (req.query && typeof req.query === 'object') {
          columns = [...new Set([...columns, ...Object.keys(req.query)])];
        }
        // 从路径参数提取列信息，特别是对于/api/data/get/:key等请求
        if (req.params && typeof req.params === 'object' && Object.keys(req.params).length > 0) {
          columns = [...new Set([...columns, ...Object.keys(req.params)])];
        }
      } else if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
        // 确保req.body存在
        const requestBody = req.body || {};
        
        // 提取数据列信息
        if (requestBody.data) {
          // 遍历数据，提取列名
          const data = requestBody.data;
          if (Array.isArray(data)) {
            // 如果是数组，提取第一个元素的键作为列名
            if (data.length > 0 && typeof data[0] === 'object') {
              columns = Object.keys(data[0]);
            }
          } else if (typeof data === 'object') {
            // 如果是对象，提取所有键作为列名
            columns = Object.keys(data);
          } else if (typeof data === 'string') {
            // 如果是字符串，尝试解析为JSON
            try {
              const parsedData = JSON.parse(data);
              if (typeof parsedData === 'object') {
                columns = Object.keys(parsedData);
              }
            } catch (e) {
              // 解析失败，忽略
            }
          }
        } else if (requestBody.dataList) {
          // 处理dataList格式
          const dataList = requestBody.dataList;
          if (Array.isArray(dataList) && dataList.length > 0) {
            columns = Object.keys(dataList[0]);
          }
        } else if (typeof requestBody === 'object') {
          // 直接从请求体提取列名
          columns = Object.keys(requestBody);
        }
        
        // 记录POST/PUT/PATCH请求体
        requestInfo.body = filterSensitiveData(requestBody);
        requestInfo.body = truncateBody(requestInfo.body);
        
        // 计算请求体大小，处理undefined情况
        try {
          const bodyStr = JSON.stringify(requestBody);
          requestInfo.size = Buffer.byteLength(bodyStr, 'utf8');
        } catch (error) {
          console.error('计算请求体大小失败:', error);
          requestInfo.size = 0;
        }
      }
      
      if (responseData.length > 0) {
        // 合并响应数据
        const fullResponse = Buffer.concat(responseData);
        responseContent = fullResponse.toString('utf8');
        
        // 尝试解析JSON响应
        try {
          responseBody = JSON.parse(responseContent);
          
          // 对于所有请求，从响应数据中提取列信息
          if (responseBody && typeof responseBody === 'object') {
            columns = [...new Set([...columns, ...Object.keys(responseBody)])];
            
            // 处理responseBody.data是对象的情况，提取其键作为列信息
            if (responseBody.data && typeof responseBody.data === 'object') {
              if (Array.isArray(responseBody.data)) {
                if (responseBody.data.length > 0 && typeof responseBody.data[0] === 'object') {
                  columns = [...new Set([...columns, ...Object.keys(responseBody.data[0])])];
                }
              } else {
                columns = [...new Set([...columns, ...Object.keys(responseBody.data)])];
              }
            }
            
            // 处理deletedKeys等其他响应字段
            if (responseBody.deletedKeys && Array.isArray(responseBody.deletedKeys)) {
              columns.push('deletedKeys');
            }
          }
        } catch (error) {
          // 非JSON响应，忽略
        }
      }
      
      // 更新日志条目
      logEntry.response = {
        statusCode: res.statusCode,
        size: chunk ? Buffer.byteLength(chunk, encoding) : 0,
        headers: {
          'content-type': res.getHeader('content-type') || ''
        }
      };
      
      // 如果是成功的JSON响应，记录响应数据
      if (responseBody && res.statusCode >= 200 && res.statusCode < 300) {
        // 应用敏感信息过滤
        const filteredResponse = filterSensitiveData(responseBody);
        // 截断大响应体
        logEntry.response.data = truncateResponse(filteredResponse);
      }
      
      logEntry.duration = duration;
      logEntry.processingTime = duration;
      
      // 更新同步方向、模块和数据列
      logEntry.syncDirection = syncDirection;
      logEntry.module = module;
      logEntry.columns = columns;
      
      // 根据状态码设置日志级别和结果
      if (res.statusCode >= 500) {
        logEntry.level = 'ERROR';
        logEntry.result = 'failure';
        logEntry.errorMessage = `HTTP ${res.statusCode}`;
      } else if (res.statusCode >= 400) {
        logEntry.level = 'WARN';
        logEntry.result = 'failure';
        logEntry.errorMessage = `HTTP ${res.statusCode}`;
      } else {
        logEntry.level = 'INFO';
        logEntry.result = 'success';
      }
      
      // 添加更详细的请求信息
      requestInfo.headers['x-forwarded-for'] = req.headers['x-forwarded-for'];
      requestInfo.headers['referer'] = req.headers['referer'];
      requestInfo.headers['accept-language'] = req.headers['accept-language'];
      
      // 保存日志
      saveLog(logEntry);
      
      // 调用原始的end方法
      originalEnd.call(this, chunk, encoding);
      console.log(`日志中间件执行完成: ${req.method} ${req.path}`);
    } catch (error) {
      console.error('日志中间件执行失败:', error);
      originalEnd.call(this, chunk, encoding);
    }
  };
  
  next();
};

export default apiLogger;