import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth';

// 认证守卫组件
interface AuthGuardProps {
  // 可选的重定向路径，默认为登录页
  redirectPath?: string;
}

export const AuthGuard: React.FC<AuthGuardProps> = ({ redirectPath = '/login' }) => {
  const { state } = useAuth();
  const location = useLocation();

  // 如果正在加载状态，显示加载文本
  if (state.isLoading) {
    return <div className="flex justify-center items-center h-screen">加载中...</div>;
  }

  // 如果已认证，渲染子组件
  if (state.isAuthenticated) {
    return <Outlet />;
  }

  // 未认证，重定向到登录页
  return <Navigate to={redirectPath} replace state={{ from: location }} />;
};
