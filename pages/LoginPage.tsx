import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { colors } from '../canvas/theme/colors';
import { typography } from '../canvas/theme/typography';
import { LoginRequest } from '../auth/types';

const LoginPage: React.FC = () => {
  const { login, state } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from?.pathname || '/lifeos';

  const [credentials, setCredentials] = useState<LoginRequest>({ username: '', password: '' });
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login(credentials);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请检查用户名和密码');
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
            欢迎回来，登录你的账户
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
            value={credentials.username}
            onChange={e => setCredentials(prev => ({ ...prev, username: e.target.value }))}
            onFocus={e => e.currentTarget.style.borderColor = colors.accent}
            onBlur={e => e.currentTarget.style.borderColor = colors.inputBorder}
            style={inputStyle(!!credentials.username)}
          />
          <input
            type="password" name="password" placeholder="密码" required
            disabled={state.isLoading}
            value={credentials.password}
            onChange={e => setCredentials(prev => ({ ...prev, password: e.target.value }))}
            onFocus={e => e.currentTarget.style.borderColor = colors.accent}
            onBlur={e => e.currentTarget.style.borderColor = colors.inputBorder}
            style={inputStyle(!!credentials.password)}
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
            {state.isLoading ? '登录中...' : '登录'}
          </button>
        </form>

        <div style={{ marginTop: 24, textAlign: 'center', fontSize: 13, color: colors.textSecondary }}>
          还没有账号？
          <Link to="/register" style={{ color: colors.accent, marginLeft: 4, textDecoration: 'none', fontWeight: 500 }}>
            立即注册
          </Link>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
