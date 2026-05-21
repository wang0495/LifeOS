// 认证工具函数

// 生成UUID的辅助函数
const generateUUID = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 10);
};

// 哈希密码
const hashPassword = async (password: string): Promise<string> => {
  // 使用SubtleCrypto API进行密码哈希
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const salt = encoder.encode('your-salt-here'); // 实际应用中应使用随机盐
  
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    salt,
    { name: 'PBKDF2' },
    false,
    ['deriveBits', 'deriveKey']
  );
  
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'HMAC', hash: 'SHA-256', length: 256 },
    false,
    ['sign', 'verify']
  );
  
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    data
  );
  
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
};

// 验证密码
const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
  const hashedPassword = await hashPassword(password);
  return hashedPassword === hash;
};

// JWT配置
const JWT_CONFIG = {
  secret: 'your-secret-key-here',
  expiresIn: 30 * 24 * 60 * 60 * 1000, // 30天
};

// 生成JWT令牌
const generateToken = (userId: string, username: string, roles: string[]): string => {
  const payload = {
    userId,
    username,
    roles,
    exp: Math.floor((Date.now() + JWT_CONFIG.expiresIn) / 1000)
  };
  
  // 简单的JWT生成实现
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadStr = btoa(JSON.stringify(payload));
  
  // 使用简单的字符串哈希代替crypto.subtle.digestSync
  const toHash = `${header}.${payloadStr}.${JWT_CONFIG.secret}`;
  let hash = 0;
  for (let i = 0; i < toHash.length; i++) {
    const char = toHash.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  const signature = btoa(
    Math.abs(hash).toString(16).padStart(32, '0')
  );
  
  return `${header}.${payloadStr}.${signature}`;
};

// 验证JWT令牌
const verifyToken = (token: string): any | null => {
  try {
    const [header, payloadStr, signature] = token.split('.');
    const payload = JSON.parse(atob(payloadStr));
    
    // 检查令牌是否过期
    if (payload.exp * 1000 < Date.now()) {
      return null;
    }
    
    // 验证签名
    const toHash = `${header}.${payloadStr}.${JWT_CONFIG.secret}`;
    let hash = 0;
    for (let i = 0; i < toHash.length; i++) {
      const char = toHash.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    const expectedSignature = btoa(
      Math.abs(hash).toString(16).padStart(32, '0')
    );
    
    if (signature !== expectedSignature) {
      return null;
    }
    
    return payload;
  } catch (error) {
    console.error('令牌验证失败:', error);
    return null;
  }
};

export {
  generateUUID,
  hashPassword,
  verifyPassword,
  generateToken,
  verifyToken
};
