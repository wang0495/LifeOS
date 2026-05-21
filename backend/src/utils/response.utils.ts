import { v4 as uuidv4 } from 'uuid';

/**
 * 生成请求ID
 */
const generateRequestId = (): string => {
  return uuidv4();
};

/**
 * 成功响应格式
 * @param data 响应数据
 * @param message 响应消息
 */
export const successResponse = (data: any, message: string = '操作成功') => {
  return {
    success: true,
    data,
    message,
    timestamp: Date.now(),
    requestId: generateRequestId(),
  };
};

/**
 * 列表响应格式
 * @param data 响应数据列表
 * @param total 总记录数
 * @param page 当前页码
 * @param limit 每页记录数
 * @param message 响应消息
 */
export const listResponse = (data: any[], total: number, page: number, limit: number, message: string = '操作成功') => {
  return {
    success: true,
    data,
    metadata: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
    message,
    timestamp: Date.now(),
    requestId: generateRequestId(),
  };
};

/**
 * 错误响应格式
 * @param code 错误代码
 * @param message 错误消息
 * @param details 错误详情
 */
export const errorResponse = (code: string, message: string, details?: any) => {
  return {
    success: false,
    error: {
      code,
      message,
      details,
    },
    timestamp: Date.now(),
    requestId: generateRequestId(),
  };
};

/**
 * 分页响应格式（兼容旧版本）
 * @param data 响应数据列表
 * @param total 总记录数
 * @param page 当前页码
 * @param limit 每页记录数
 * @param message 响应消息
 */
export const paginatedResponse = (
  data: any[],
  total: number,
  page: number,
  limit: number,
  message: string = '操作成功'
) => {
  return listResponse(data, total, page, limit, message);
};

/**
 * 空响应格式
 * @param message 响应消息
 */
export const emptyResponse = (message: string = '操作成功') => {
  return successResponse(null, message);
};

/**
 * 资源创建成功响应
 * @param data 资源数据
 * @param message 响应消息
 */
export const createdResponse = (data: any, message: string = '资源创建成功') => {
  return successResponse(data, message);
};

/**
 * 资源更新成功响应
 * @param data 资源数据
 * @param message 响应消息
 */
export const updatedResponse = (data: any, message: string = '资源更新成功') => {
  return successResponse(data, message);
};

/**
 * 资源删除成功响应
 * @param message 响应消息
 */
export const deletedResponse = (message: string = '资源删除成功') => {
  return emptyResponse(message);
};

/**
 * 未授权响应
 * @param message 响应消息
 */
export const unauthorizedResponse = (message: string = '未授权访问') => {
  return errorResponse('UNAUTHORIZED', message);
};

/**
 * 禁止访问响应
 * @param message 响应消息
 */
export const forbiddenResponse = (message: string = '禁止访问') => {
  return errorResponse('FORBIDDEN', message);
};

/**
 * 资源不存在响应
 * @param message 响应消息
 */
export const notFoundResponse = (message: string = '资源不存在') => {
  return errorResponse('NOT_FOUND', message);
};

/**
 * 请求参数错误响应
 * @param details 错误详情
 * @param message 响应消息
 */
export const badRequestResponse = (details?: any, message: string = '请求参数错误') => {
  return errorResponse('BAD_REQUEST', message, details);
};

/**
 * 服务器内部错误响应
 * @param error 错误对象
 * @param message 响应消息
 */
export const internalErrorResponse = (error?: Error, message: string = '服务器内部错误') => {
  const details =
    error && process.env.NODE_ENV === 'development'
      ? {
          stack: error.stack,
          name: error.name,
        }
      : undefined;

  return errorResponse('INTERNAL_ERROR', message, details);
};

/**
 * 方法不允许响应
 * @param message 响应消息
 */
export const methodNotAllowedResponse = (message: string = 'HTTP方法不允许') => {
  return errorResponse('METHOD_NOT_ALLOWED', message);
};

/**
 * 请求过于频繁响应
 * @param message 响应消息
 */
export const tooManyRequestsResponse = (message: string = '请求过于频繁') => {
  return errorResponse('TOO_MANY_REQUESTS', message);
};
