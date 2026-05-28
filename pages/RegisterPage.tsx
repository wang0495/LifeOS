import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { colors } from '../canvas/theme/colors';
import { typography } from '../canvas/theme/typography';
import { RegisterRequest } from '../auth/types';

const RegisterPage: React.FC = () => {
  const { register, state } = useAuth();
  const navigate = useNavigate();

  const [userData, setUserData] = useState<RegisterRequest>({ username: '', password: '', email: '' });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (userData.password !== confirmPassword) { setError('两次输入的密码不一致'); return; }
    if (userData.password.length < 6) { setError('密码长度不能少于6个字符'); return; }
    try {
      await register(userData);
      navigate('/lifeos', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : '注册失败，请稍后重试');
    }
  };

  const inputStyle = (hasValue: boolean): React.CSSProperties => ({
    width: '100%', padding: '12px 16px', borderRadius: 12,
    border: `1px solid ${colors.inputBorder}`, outline: 'none',
    background: colors.inputBg, backdropFilter: 'blur(8px)',
    fontSize: 15, fontFamily: typography.fontFamily,
    color: colors.textPrimary, transition: 'border-color 0.2s',
    boxShadow: hasValue ? 'none' : `0 1px 3px ${colors.shadowSm}`,
  });

  return (
    <div style={{
      width: '100%', height: '100vh',
      background: `linear-gradient(135deg, ${colors.gradientStart} 0%, ${colors.gradientMid} 50%, ${colors.gradientEnd} 100%)`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: typography.fontFamily,
    }}>
      <div style={{
        width: 380, padding: '40px 36px', borderRadius: 24,
        background: colors.glassBg, backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: `1px solid ${colors.glassBorder}`,
        boxShadow: `0 8px 32px ${colors.shadowLg}`,
      }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>✨</div>
          <h1 style={{ fontSize: 22, fontWeight: 600, color: colors.textPrimary, margin: 0 }}>
            LifeOS
          </h1>
          <p style={{ fontSize: 13, color: colors.textSecondary, marginTop: 8 }}>
            创建新账户，开始智能生活
          </p>
        </div>

        {error && (
          <div style={{
            padding: '10px 14px', borderRadius: 10, marginBottom: 16,
            background: 'rgba(239, 68, 68, 0.1)', color: '#dc2626',
            fontSize: 13, fontFamily: typography.fontFamily,
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <input
            type="text" name="username" placeholder="用户名" required
            disabled={state.isLoading}
            value={userData.username}
            onChange={e => setUserData(prev => ({ ...prev, username: e.target.value }))}
            onFocus={e => e.currentTarget.style.borderColor = colors.accent}
            onBlur={e => e.currentTarget.style.borderColor = colors.inputBorder}
            style={inputStyle(!!userData.username)}
          />
          <input
            type="email" name="email" placeholder="邮箱（可选）"
            disabled={state.isLoading}
            value={userData.email}
            onChange={e => setUserData(prev => ({ ...prev, email: e.target.value }))}
            onFocus={e => e.currentTarget.style.borderColor = colors.accent}
            onBlur={e => e.currentTarget.style.borderColor = colors.inputBorder}
            style={inputStyle(!!userData.email)}
          />
          <input
            type="password" name="password" placeholder="密码（不少于6位）" required
            disabled={state.isLoading}
            value={userData.password}
            onChange={e => setUserData(prev => ({ ...prev, password: e.target.value }))}
            onFocus={e => e.currentTarget.style.borderColor = colors.accent}
            onBlur={e => e.currentTarget.style.borderColor = colors.inputBorder}
            style={inputStyle(!!userData.password)}
          />
          <input
            type="password" name="confirmPassword" placeholder="确认密码" required
            disabled={state.isLoading}
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            onFocus={e => e.currentTarget.style.borderColor = colors.accent}
            onBlur={e => e.currentTarget.style.borderColor = colors.inputBorder}
            style={inputStyle(!!confirmPassword)}
          />
          <button type="submit" disabled={state.isLoading} style={{
            width: '100%', padding: '12px 0', borderRadius: 12, border: 'none',
            background: state.isLoading
              ? colors.textMuted
              : 'linear-gradient(135deg, #a78bfa, #7c5cbf)',
            color: '#fff', fontSize: 15, fontWeight: 500,
            fontFamily: typography.fontFamily, cursor: state.isLoading ? 'not-allowed' : 'pointer',
            boxShadow: state.isLoading ? 'none' : '0 2px 8px rgba(124,92,191,0.3)',
            transition: 'all 0.25s',
          }}>
            {state.isLoading ? '注册中...' : '注册'}
          </button>
        </form>

        <div style={{ marginTop: 24, textAlign: 'center', fontSize: 13, color: colors.textSecondary }}>
          已有账号？
          <Link to="/login" style={{ color: colors.accent, marginLeft: 4, textDecoration: 'none', fontWeight: 500 }}>
            立即登录
          </Link>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
