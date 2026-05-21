import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { RegisterForm } from '../components/auth/RegisterForm';

const RegisterPage: React.FC = () => {
  const { register, state } = useAuth();
  const navigate = useNavigate();

  // 注册成功后重定向到首页
  const handleRegister = async (userData: any) => {
    await register(userData);
    navigate('/home', { replace: true });
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-lg shadow-md">
        <div>
          <h1 className="text-center text-3xl font-extrabold text-gray-900">
            SOP 智能交互系统
          </h1>
          <p className="text-center text-sm text-gray-600 mt-2">
            创建新账户，开始智能交互体验
          </p>
        </div>
        
        <RegisterForm onRegister={handleRegister} isLoading={state.isLoading} />
      </div>
    </div>
  );
};

export default RegisterPage;
