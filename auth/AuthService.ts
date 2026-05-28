import { User, LoginRequest, RegisterRequest, AuthResponse } from './types';
import { sessionManager } from './SessionManager';
import { saveData, getData } from '../services/storageService';
import { loggerService, OperationType } from '../services/LoggerService';

// API基础URL
const API_BASE_URL = '/lifeos/api';

// 与服务器通信
const fetchAPI = async <T>(endpoint: string, options: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `请求失败: ${response.status}`);
  }

  return await response.json();
};

// AuthService类 — 全部走服务器，不再本地哈希密码或生成 JWT
export class AuthService {
  private readonly USERS_KEY = 'sop-users';

  // 获取所有本地缓存用户
  async getUsers(): Promise<User[]> {
    return await getData<User[]>(this.USERS_KEY, []);
  }

  // 注册新用户
  async register(registerRequest: RegisterRequest): Promise<AuthResponse> {
    const response = await fetchAPI<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(registerRequest),
    });

    // 缓存用户到本地
    const users = await this.getUsers();
    users.push(response.user);
    await saveData(this.USERS_KEY, users);

    // 用服务器返回的 token 创建本地会话
    sessionManager.createSessionFromToken(response.token, response.user.id);

    await loggerService.info(
      OperationType.REGISTER,
      `用户注册成功: ${registerRequest.username}`,
      'success',
      { userId: response.user.id, username: response.user.username }
    );

    return response;
  }

  // 用户登录
  async login(loginRequest: LoginRequest): Promise<AuthResponse> {
    const response = await fetchAPI<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(loginRequest),
    });

    // 用服务器返回的 token 创建本地会话
    sessionManager.createSessionFromToken(response.token, response.user.id);

    await loggerService.info(
      OperationType.LOGIN,
      `用户登录成功: ${loginRequest.username}`,
      'success',
      { userId: response.user.id, username: response.user.username }
    );

    return response;
  }

  // 用户登出
  logout(): void {
    const session = sessionManager.getSession();
    if (session) {
      loggerService.info(
        OperationType.LOGOUT,
        `用户登出成功: ${session.userId}`,
        'success',
        { userId: session.userId }
      );
    }
    sessionManager.clearSession();
  }

  // 获取当前用户信息
  async getCurrentUser(): Promise<User | null> {
    const session = sessionManager.getSession();
    if (!session) return null;

    try {
      const response = await fetchAPI<{ user: User }>('/auth/me', {
        headers: { Authorization: `Bearer ${session.token}` },
      });

      // 更新本地缓存
      const users = await this.getUsers();
      const userIndex = users.findIndex(u => u.id === response.user.id);
      if (userIndex >= 0) {
        users[userIndex] = response.user;
      } else {
        users.push(response.user);
      }
      await saveData(this.USERS_KEY, users);

      return response.user;
    } catch {
      // 服务器不可用时从本地缓存获取
      const localUsers = await this.getUsers();
      return localUsers.find(u => u.id === session.userId) || null;
    }
  }

  // 检查用户是否已登录
  async isAuthenticated(): Promise<boolean> {
    return sessionManager.validateSession();
  }
}

export const authService = new AuthService();
