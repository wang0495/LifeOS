import React, { useState } from 'react';
import { toast } from 'sonner';

interface ResetButtonProps {
  onReset: () => void | Promise<void>;
  children?: React.ReactNode;
  className?: string;
  confirmMessage?: string;
  successMessage?: string;
  errorMessage?: string;
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'small' | 'medium' | 'large';
}

const ResetButton: React.FC<ResetButtonProps> = ({
  onReset,
  children = '重置数据',
  className = '',
  confirmMessage = '确定要重置所有数据吗？此操作不可撤销。',
  successMessage = '数据重置成功',
  errorMessage = '数据重置失败',
  variant = 'secondary',
  size = 'medium'
}) => {
  const [isLoading, setIsLoading] = useState(false);

  const handleReset = async () => {
    try {
      // 显示确认提示
      const confirmed = window.confirm(confirmMessage);
      if (!confirmed) return;

      setIsLoading(true);

      // 执行重置操作
      await onReset();

      // 显示成功提示
      toast.success(successMessage);
    } catch (error) {
      console.error('Reset failed:', error);
      // 显示错误提示
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const sizeClasses = {
    small: 'px-2 py-1 text-sm',
    medium: 'px-4 py-2',
    large: 'px-6 py-3 text-lg'
  };

  const variantClasses = {
    primary: 'bg-blue-500 hover:bg-blue-600 text-white',
    secondary: 'bg-gray-200 hover:bg-gray-300 text-gray-800',
    danger: 'bg-red-500 hover:bg-red-600 text-white'
  };

  return (
    <button
      onClick={handleReset}
      disabled={isLoading}
      className={`
        reset-button transition-colors duration-200 rounded-md font-medium
        ${variantClasses[variant]}
        ${sizeClasses[size]}
        ${isLoading ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}
        ${className}
      `}
    >
      {isLoading ? '重置中...' : children}
    </button>
  );
};

export default ResetButton;