/**
 * 响应工具函数
 * 统一后端 API 响应格式
 */

export function successResponse<T>(data: T, message?: string) {
  return {
    success: true,
    data,
    ...(message ? { message } : {}),
  };
}

export function errorResponse(error: string, code?: string) {
  return {
    success: false,
    error,
    ...(code ? { code } : {}),
  };
}
