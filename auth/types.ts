// 用户模型
export interface User {
  id: string;
  username: string;
  passwordHash: string;
  salt?: string; // 密码盐值，用于安全的密码哈希
  email?: string;
  createdAt: number;
  updatedAt: number;
  roles: string[];
}

// 认证状态
export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

// 登录请求
export interface LoginRequest {
  username: string;
  password: string;
}

// 注册请求
export interface RegisterRequest {
  username: string;
  password: string;
  email?: string;
}

// 认证响应
export interface AuthResponse {
  user: User;
  token: string;
}

// JWT令牌负载
export interface JwtPayload {
  userId: string;
  username: string;
  roles: string[];
  exp: number;
}

// 会话信息
export interface Session {
  token: string;
  refreshToken: string;
  expiresAt: number;
  userId: string;
}
