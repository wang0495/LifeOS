import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react';

interface NavItem {
  id: string;
  label: string;
  icon: string;
  path: string;
  badge?: string;
}

interface NavGroup {
  id: string;
  label: string;
  icon: string;
  items: NavItem[];
  isCollapsible?: boolean;
  defaultCollapsed?: boolean;
}

interface SidebarProps {
  isCollapsed?: boolean;
  onToggle?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isCollapsed = false, onToggle }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({
    'advanced-features': true,
    'personal-growth': true,
    'creative-inspiration': true,
    'social-relationships': true,
    'life-records': true,
    'financial-management': true,
    'health-management': true,
    'education-management': true,
    'work-management': true,
    'other-features': true,
  });
  const [activePath, setActivePath] = useState(location.pathname);

  // 监听当前路径变化
  useEffect(() => {
    setActivePath(location.pathname);
  }, [location.pathname]);

  // 切换分组折叠状态
  const toggleGroup = (groupId: string) => {
    setCollapsedGroups(prev => ({
      ...prev,
      [groupId]: !prev[groupId]
    }));
  };

  // 导航菜单项分组
  const navGroups: NavGroup[] = [
    {
      id: 'core-features',
      label: '核心功能',
      icon: '💎',
      isCollapsible: false,
      items: [
        { id: 'home', label: '首页', icon: '🏠', path: '/home' },

        { id: 'calendar', label: '日历', icon: '📅', path: '/calendar' },
        { id: 'tasks', label: '任务管理', icon: '🎯', path: '/tasks' },
      ]
    },
    {
      id: 'productivity-tools',
      label: '效率工具',
      icon: '⚡',
      isCollapsible: false,
      items: [
        { id: 'pomodoro', label: '番茄钟', icon: '⏰', path: '/pomodoro' },
        { id: 'emotions', label: '情绪监测', icon: '🧠', path: '/emotions' },
      ]
    },
    {
      id: 'ai-intelligence',
      label: 'AI智能',
      icon: '🤖',
      isCollapsible: false,
      items: [
        { id: 'ai-chat', label: 'AI助手', icon: '💬', path: '/ai-assistant' },
      ]
    },
    {
      id: 'personal-growth',
      label: '个人成长',
      icon: '🌱',
      isCollapsible: true,
      defaultCollapsed: true,
      items: [
        { id: 'letter-future', label: '给未来的一封信', icon: '📧', path: '/future-letter' },
        { id: 'life-map', label: '人生地图', icon: '🗺️', path: '/life-map' },
        { id: 'reading', label: '阅读管理', icon: '📚', path: '/reading' },
        { id: 'habit-management', label: '习惯管理', icon: '📈', path: '/habit-management' },
      ]
    },
    {
      id: 'creative-inspiration',
      label: '创意灵感',
      icon: '💡',
      isCollapsible: true,
      defaultCollapsed: true,
      items: [
        { id: 'creative-ideas', label: '创意灵感', icon: '💡', path: '/creative-ideas' },
        { id: 'creative-projects', label: '创意验证日志', icon: '🔬', path: '/creative-projects' },
      ]
    },
    {
      id: 'social-relationships',
      label: '社交关系',
      icon: '👥',
      isCollapsible: true,
      defaultCollapsed: true,
      items: [
        { id: 'social', label: '社交关系管理', icon: '👥', path: '/social-network' },
      ]
    },
    {
      id: 'life-records',
      label: '生活记录',
      icon: '📖',
      isCollapsible: true,
      defaultCollapsed: true,
      items: [
        { id: 'diary', label: '多年日记', icon: '📖', path: '/diary' },
        { id: 'happy-things', label: '能量小事', icon: '✨', path: '/happy-things' },
      ]
    },
    {
      id: 'financial-management',
      label: '财务管理',
      icon: '💰',
      isCollapsible: true,
      defaultCollapsed: true,
      items: [
        { id: 'finance-hub', label: '财务中心', icon: '💼', path: '/finance-hub' },
      ]
    },
    {
      id: 'health-management',
      label: '健康管理',
      icon: '💪',
      isCollapsible: true,
      defaultCollapsed: true,
      items: [
        { id: 'fitness-center', label: '健身中心', icon: '💪', path: '/fitness-center' },
      ]
    },
    {
      id: 'education-management',
      label: '教育管理',
      icon: '🎓',
      isCollapsible: true,
      defaultCollapsed: true,
      items: [
        { id: 'unified-course-management', label: '统一课程管理', icon: '🎓', path: '/unified-course-management' },
      ]
    },
    {
      id: 'work-management',
      label: '工作管理',
      icon: '💼',
      isCollapsible: true,
      defaultCollapsed: true,
      items: [
        { id: 'workers-task-list', label: '工作清单', icon: '📋', path: '/workers-task-list' },
        { id: 'inbox-free', label: '灵感速记', icon: '📝', path: '/inbox-free' },
        { id: 'today-task', label: '今天页任务', icon: '📅', path: '/today-task' },
      ]
    },
    {
      id: 'other-features',
      label: '其他功能',
      icon: '🔧',
      isCollapsible: true,
      defaultCollapsed: true,
      items: [
        { id: 'setting-planner', label: '设置规划器', icon: '🪑', path: '/setting-planner' },

        { id: 'yo-recipe', label: 'YO食谱', icon: '🍳', path: '/yo-recipe' },
        { id: 'learning-partner', label: '学习伴侣', icon: '🤝', path: '/learning-partner' },
        { id: 'wishlist', label: '商品愿望清单', icon: '🎁', path: '/wishlist' },
      ]
    }
  ];

  const handleNavigation = (path: string) => {
    navigate(path);
  };

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  return (
    <div className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <div className="sidebar-title">
          <span className="sidebar-icon">⚡</span>
          {!isCollapsed && (
            <div>
              <h1 className="sidebar-main-title">SOP 智能交互界面</h1>
              <small className="sidebar-subtitle">v2.0.0 - AI驱动</small>
            </div>
          )}
        </div>
        <button 
          className="sidebar-toggle" 
          onClick={onToggle}
          aria-label={isCollapsed ? '展开侧边栏' : '折叠侧边栏'}
        >
          <ChevronRight 
            size={20} 
            className={`transition-transform duration-300 ${isCollapsed ? 'rotate-180' : ''}`} 
          />
        </button>
      </div>
      
      <div className="sidebar-content">
        {navGroups.map((group) => (
          <div key={group.id} className="nav-section">
            {!isCollapsed && (
              <div 
                className="nav-group-header cursor-pointer hover:bg-[var(--background-hover)] rounded-[var(--radius-md)] transition-colors [var(--transition-default)] p-2"
                onClick={() => group.isCollapsible && toggleGroup(group.id)}
                aria-expanded={group.isCollapsible ? !collapsedGroups[group.id] : undefined}
                aria-label={`${group.label} ${group.isCollapsible ? (collapsedGroups[group.id] ? '展开' : '折叠') : ''}`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center space-x-2">
                    <span className="nav-group-icon text-lg">{group.icon}</span>
                    <h3 className="nav-group-label text-[var(--text-primary)] font-medium">{group.label}</h3>
                  </div>
                  {group.isCollapsible && (
                    <button className="group-toggle p-1 rounded-full hover:bg-[var(--background-active)] transition-colors [var(--transition-default)]">
                      <ChevronDown 
                        size={16} 
                        className={`transition-transform [var(--transition-default)] text-[var(--text-secondary)] ${collapsedGroups[group.id] ? 'rotate-90' : ''}`} 
                      />
                    </button>
                  )}
                </div>
              </div>
            )}
            
            <div 
              className={`nav-group-items transition-all duration-300 ease-in-out overflow-hidden ${group.isCollapsible ? (collapsedGroups[group.id] ? 'max-h-0 opacity-0' : 'max-h-96 opacity-100') : 'max-h-96 opacity-100'}`}
            >
              {group.items.map((item) => (
                <button
                  key={item.id}
                  className={`nav-item transition-all [var(--transition-default)] flex items-center justify-start p-3 rounded-[var(--radius-md)] w-full text-left ${isActive(item.path) ? 'bg-[var(--color-primary)] text-white' : 'hover:bg-[var(--background-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                  onClick={() => handleNavigation(item.path)}
                  title={isCollapsed ? item.label : undefined}
                  aria-current={isActive(item.path) ? 'page' : undefined}
                >
                  <span className="nav-item-icon text-lg flex-shrink-0">{item.icon}</span>
                  {!isCollapsed && <span className="nav-item-label ml-2">{item.label}</span>}
                  {!isCollapsed && item.badge && (
                    <span className="nav-badge ml-auto bg-[var(--color-accent)] text-white text-xs font-bold px-2 py-0.5 rounded-full">{item.badge}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Sidebar;