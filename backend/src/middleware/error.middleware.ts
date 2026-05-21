import { Request, Response, NextFunction } from 'express';
import {
  errorResponse,
  badRequestResponse,
  internalErrorResponse,
  methodNotAllowedResponse,
  notFoundResponse,
  unauthorizedResponse,
  forbiddenResponse,
} from '../utils/response.utils';

/**
 * 404错误处理中间件
 */
export const notFoundMiddleware = (req: Request, res: Response, next: NextFunction) => {
  res.status(404).json(notFoundResponse(`资源 ${req.originalUrl} 不存在`));
};

/**
 * 错误处理中间件
 * @param err 错误对象
 * @param req 请求对象
 * @param res 响应对象
 * @param next 中间件函数
 */
export const errorMiddleware = (err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('API错误:', err);

  // 设置默认状态码和错误信息
  let statusCode = 500;
  let response = internalErrorResponse(err, '服务器内部错误');

  // 根据错误类型设置不同的状态码和错误信息
  switch (err.name) {
    case 'UnauthorizedError':
      // JWT认证错误
      statusCode = 401;
      response = unauthorizedResponse('未授权访问');
      break;

    case 'ForbiddenError':
      // 权限错误
      statusCode = 403;
      response = forbiddenResponse('禁止访问');
      break;

    case 'NotFoundError':
      // 资源不存在错误
      statusCode = 404;
      response = notFoundResponse(err.message || '资源不存在');
      break;

    case 'BadRequestError':
      // 请求参数错误
      statusCode = 400;
      response = badRequestResponse(err.details, err.message || '请求参数错误');
      break;

    case 'ValidationError':
      // 验证错误
      statusCode = 400;
      response = badRequestResponse(err.details || { errors: err.errors }, err.message || '验证错误');
      break;

    case 'MethodNotAllowedError':
      // 方法不允许错误
      statusCode = 405;
      response = methodNotAllowedResponse(err.message || 'HTTP方法不允许');
      break;

    case 'MongoError':
      // MongoDB错误
      if (err.code === 11000) {
        statusCode = 400;
        response = badRequestResponse(
          {
            field: Object.keys(err.keyPattern)[0],
            reason: '该字段的值已存在',
          },
          '资源冲突'
        );
      }
      break;

    case 'TypeError':
      // 类型错误
      statusCode = 400;
      response = badRequestResponse(
        {
          stack: err.stack,
        },
        err.message || '类型错误'
      );
      break;

    case 'SyntaxError':
      // JSON语法错误
      statusCode = 400;
      response = badRequestResponse(
        {
          stack: err.stack,
        },
        '请求体JSON语法错误'
      );
      break;

    default:
      // 默认错误
      if (err.statusCode) {
        statusCode = err.statusCode;
      }

      if (err.status) {
        statusCode = err.status;
      }

      if (err.code === 'ENOENT') {
        statusCode = 404;
        response = notFoundResponse('文件或资源不存在');
      }
      break;
  }

  // 返回错误响应
  res.status(statusCode).json(response);
};

/**
 * 方法不允许中间件
 * @param req 请求对象
 * @param res 响应对象
 * @param next 中间件函数
 */
export const methodNotAllowedMiddleware = (req: Request, res: Response, next: NextFunction) => {
  res.status(405).json(methodNotAllowedResponse(`HTTP方法 ${req.method} 不允许`));
};
