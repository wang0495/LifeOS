// 用户模型

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  email?: string;
  createdAt: number;
  updatedAt: number;
  roles: string[];
}

// 从数据库结果创建用户实例
export function createUserFromDb(data: any): User {
  return {
    id: data.id,
    username: data.username,
    passwordHash: data.passwordHash,
    email: data.email,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    roles: Array.isArray(data.roles) ? data.roles : data.roles.split(','),
  };
}
