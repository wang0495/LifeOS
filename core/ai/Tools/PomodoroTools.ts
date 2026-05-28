/**
 * PomodoroTools.ts — 番茄钟工具
 * 让灵犀能查看/记录番茄钟数据
 */

import { z } from 'zod';
import { Tool, ToolCategory, ToolResult } from '../Tool';
import { UnifiedDataService } from '../../unified/UnifiedDataService';

// ─── 获取番茄钟统计 ────────────────────────────────────

export const getPomodoroStatsTool: Tool = {
  name: 'get_pomodoro_stats',
  description: '获取番茄钟统计数据（今日/本周专注时长、番茄数、连续天数）',
  inputSchema: z.object({
    range: z.enum(['today', 'week', 'month']).optional().default('today').describe('统计范围'),
  }),
  category: ToolCategory.Knowledge,
  security: { isReadOnly: true, isDestructive: false, isConcurrencySafe: true },
  execute: async ({ range }): Promise<ToolResult<string>> => {
    try {
      const dataService = UnifiedDataService.getInstance();
      const sessions = dataService.getPomodoroSessions();
      const now = new Date();
      let since: number;

      if (range === 'today') {
        const d = new Date(now); d.setHours(0, 0, 0, 0);
        since = d.getTime();
      } else if (range === 'week') {
        const d = new Date(now); d.setDate(d.getDate() - 7); d.setHours(0, 0, 0, 0);
        since = d.getTime();
      } else {
        const d = new Date(now); d.setDate(d.getDate() - 30); d.setHours(0, 0, 0, 0);
        since = d.getTime();
      }

      const filtered = sessions.filter(s => s.startTime >= since && s.completed);
      const count = filtered.length;
      const totalMin = Math.round(filtered.reduce((sum, s) => sum + s.duration, 0) / 60);

      // 连续天数
      let streak = 0;
      const dayMs = 24 * 3600 * 1000;
      for (let i = 0; i < 365; i++) {
        const dayStart = new Date(now); dayStart.setDate(dayStart.getDate() - i); dayStart.setHours(0, 0, 0, 0);
        const dayEnd = dayStart.getTime() + dayMs;
        const hasSession = sessions.some(s => s.startTime >= dayStart.getTime() && s.startTime < dayEnd && s.completed);
        if (hasSession) streak++;
        else if (i > 0) break;
      }

      const rangeLabel = range === 'today' ? '今日' : range === 'week' ? '本周' : '本月';
      return {
        success: true,
        data: `${rangeLabel}统计：完成 ${count} 个番茄，专注 ${totalMin} 分钟，连续 ${streak} 天有记录`,
      };
    } catch {
      return { success: false, data: '获取番茄钟数据失败' };
    }
  },
};

// ─── 记录番茄钟 ────────────────────────────────────────

export const recordPomodoroTool: Tool = {
  name: 'record_pomodoro',
  description: '记录一个已完成的番茄钟（灵犀帮用户记录专注成果）',
  inputSchema: z.object({
    duration: z.number().min(1).max(120).describe('专注时长（分钟）'),
    task: z.string().optional().describe('关联的任务描述'),
    notes: z.string().optional().describe('备注'),
  }),
  category: ToolCategory.Task,
  security: { isReadOnly: false, isDestructive: false, isConcurrencySafe: true },
  execute: async ({ duration, task, notes }): Promise<ToolResult<string>> => {
    try {
      const dataService = UnifiedDataService.getInstance();
      const now = Date.now();
      dataService.createPomodoroSession({
        startTime: now - duration * 60 * 1000,
        endTime: now,
        duration: duration * 60,
        mode: 'work' as any,
        taskId: null,
        completed: true,
        notes: notes || task || undefined,
      });
      return { success: true, data: `已记录一个 ${duration} 分钟的番茄钟${task ? `（${task}）` : ''}` };
    } catch {
      return { success: false, data: '记录番茄钟失败' };
    }
  },
};

export const POMODORO_TOOLS: Tool[] = [getPomodoroStatsTool, recordPomodoroTool];
