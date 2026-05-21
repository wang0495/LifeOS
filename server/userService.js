// 用户服务模块 (ES Module)
import fs from 'fs';
import path from 'path';

// 数据目录
const dataDir = './data';
const usersFile = path.join(dataDir, 'users.json');

// 确保数据文件存在
if (!fs.existsSync(usersFile)) {
  fs.writeFileSync(usersFile, JSON.stringify([], null, 2));
}

// 生成UUID的辅助函数
const generateUUID = () => {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 10);
};

// 简单的密码哈希函数
const hashPassword = (password) => {
  // 使用简单的哈希算法（实际应用中应使用bcrypt等安全算法）
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    const char = password.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(32, '0');
};

// 用户服务类
export class UserService {
  // 获取所有用户
  getAllUsers() {
    const usersData = fs.readFileSync(usersFile, 'utf8');
    return JSON.parse(usersData);
  }

  // 根据用户名查找用户
  findUserByUsername(username) {
    const users = this.getAllUsers();
    return users.find(user => user.username === username) || null;
  }

  // 根据ID查找用户
  findUserById(id) {
    const users = this.getAllUsers();
    return users.find(user => user.id === id) || null;
  }

  // 创建新用户
  createUser(userData) {
    const users = this.getAllUsers();
    
    // 检查用户名是否已存在
    if (this.findUserByUsername(userData.username)) {
      throw new Error('用户名已存在');
    }
    
    // 创建新用户
    const newUser = {
      id: generateUUID(),
      username: userData.username,
      email: userData.email,
      passwordHash: hashPassword(userData.password),
      roles: ['user'],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    
    // 保存到文件
    users.push(newUser);
    fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));
    
    return newUser;
  }

  // 验证用户密码
  verifyPassword(username, password) {
    const user = this.findUserByUsername(username);
    if (!user) {
      return null;
    }
    
    const hashedPassword = hashPassword(password);
    if (user.passwordHash === hashedPassword) {
      return user;
    }
    
    return null;
  }

  // 更新用户信息
  updateUser(id, updateData) {
    const users = this.getAllUsers();
    const userIndex = users.findIndex(user => user.id === id);
    
    if (userIndex === -1) {
      throw new Error('用户不存在');
    }
    
    // 更新用户信息
    users[userIndex] = {
      ...users[userIndex],
      ...updateData,
      updatedAt: Date.now()
    };
    
    // 保存到文件
    fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));
    
    return users[userIndex];
  }
}

// 导出单例实例
export const userService = new UserService();
