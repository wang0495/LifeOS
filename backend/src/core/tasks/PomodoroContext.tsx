// 导入并重新导出拆分后的组件和hooks，保持向后兼容性
import { PomodoroProvider as PomodoroProviderImpl, usePomodoroContext as usePomodoroImpl } from './hooks/usePomodoro';
import { PomodoroState, PomodoroAction, PomodoroContextType } from './types/pomodoro';

// 重新导出类型，保持向后兼容性
export type { PomodoroState, PomodoroAction, PomodoroContextType };

// 重新导出hook，保持向后兼容性
export const usePomodoroContext = usePomodoroImpl;

export { PomodoroProviderImpl as PomodoroProvider };
