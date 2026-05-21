import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { LoginForm } from '../components/auth/LoginForm';

const LoginPage: React.FC = () => {
  const { login, state } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  // 从location.state中获取重定向路径，如果没有则默认跳转到首页
  const from = (location.state as any)?.from?.pathname || '/home';

  // 登录成功后重定向到之前的页面或首页
  const handleLogin = async (credentials: any) => {
    await login(credentials);
    navigate(from, { replace: true });
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-lg shadow-md">
        <div>
          <h1 className="text-center text-3xl font-extrabold text-gray-900">
            SOP 智能交互系统
          </h1>
          <p className="text-center text-sm text-gray-600 mt-2">
            欢迎回来，请登录您的账户
          </p>
        </div>
        
        <LoginForm onLogin={handleLogin} isLoading={state.isLoading} />
      </div>
    </div>
  );
};

export default LoginPage;
