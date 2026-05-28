import { Session } from './types';
import { setLocalStorageItem, getLocalStorageItem, removeLocalStorageItem } from '../services/storageService';

const SESSION_KEY = 'sop-session';
const JWT_EXPIRY = 30 * 24 * 60 * 60 * 1000; // 30天

// API基础URL
const API_BASE_URL = '/lifeos/api';

// SessionManager类 — 接受服务器签发的 token，不再本地生成 JWT
export class SessionManager {
  // 保存会话到localStorage
  saveSession(session: Session): void {
    setLocalStorageItem(SESSION_KEY, session);
  }

  // 获取会话
  getSession(): Session | null {
    try {
      const session = getLocalStorageItem<Session | null>(SESSION_KEY, null);
      if (!session) return null;
      // 检查会话是否过期
      if (session.expiresAt < Date.now()) {
        this.clearSession();
        return null;
      }
      return session;
    } catch {
      this.clearSession();
      return null;
    }
  }

  // 清除会话
  clearSession(): void {
    removeLocalStorageItem(SESSION_KEY);
  }

  // 保存服务器返回的 token 和用户信息
  createSessionFromToken(token: string, userId: string): Session {
    const expiresAt = Date.now() + JWT_EXPIRY;
    const session: Session = {
      token,
      refreshToken: '',
      expiresAt,
      userId
    };
    this.saveSession(session);
    return session;
  }

  // 通过服务器验证当前会话
  async validateSession(): Promise<boolean> {
    const session = this.getSession();
    if (!session) return false;

    try {
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${session.token}` },
      });

      if (!response.ok) {
        this.clearSession();
        return false;
      }
      return true;
    } catch {
      // 网络错误时，检查本地过期时间
      return session.expiresAt > Date.now();
    }
  }
}

export const sessionManager = new SessionManager();
