/**
 * 基于算法的提醒生成器 - 在AI不可用时根据用户数据生成智能提醒
 */

import { PageType, AIReminder } from './PageAIIntegrationService';

/**
 * 算法提醒生成器类
 */
export class AlgorithmBasedReminderGenerator {
  /**
   * 生成提醒
   */
  public generateReminders(pageType: PageType, data: any): AIReminder[] {
    switch (pageType) {
      case 'tasks':
        return this.generateTaskReminders(data);
      case 'emotions':
        return this.generateEmotionReminders(data);
      case 'social':
        return this.generateSocialReminders(data);
      case 'lifeMap':
        return this.generateLifeMapReminders(data);
      case 'pomodoro':
        return this.generatePomodoroReminders(data);
      case 'dashboard':
        return this.generateDashboardReminders(data);
      case 'learningPartner':
        return this.generateLearningPartnerReminders(data);
      default:
        return this.generateDefaultReminders(pageType, data);
    }
  }

  /**
   * 生成任务提醒
   */
  private generateTaskReminders(data: any): AIReminder[] {
    const { tasks, stats } = data || {};
    const allTasks = Array.isArray(tasks) ? tasks : [];
    const now = new Date();
    const reminders: AIReminder[] = [];

    // 检查逾期任务
    const overdueTasks = allTasks.filter(task => {
      if (!task.dueDate) return false;
      const taskDate = new Date(task.dueDate);
      return taskDate < now && task.status !== 'completed';
    });

    if (overdueTasks.length > 0) {
      reminders.push({
        id: `reminder-tasks-${Date.now()}-overdue`,
        type: 'warning',
        title: `你有 ${overdueTasks.length} 个任务已逾期！`,
        content: `请尽快处理这些逾期任务，避免影响你的计划进度。`,
        priority: 'high',
        actionable: true,
        actions: ['查看逾期任务', '调整任务截止日期'],
        timestamp: new Date().toISOString(),
        pageType: 'tasks'
      });
    }

    // 检查高优先级任务
    const highPriorityTasks = allTasks.filter(task => task.priority === 3 && task.status !== 'completed');
    if (highPriorityTasks.length > 0) {
      reminders.push({
        id: `reminder-tasks-${Date.now()}-high-priority`,
        type: 'suggestion',
        title: `你有 ${highPriorityTasks.length} 个高优先级任务待处理`,
        content: `建议你优先处理这些高优先级任务，它们对你的目标实现非常重要。`,
        priority: 'medium',
        actionable: true,
        actions: ['查看高优先级任务', '开始处理'],
        timestamp: new Date().toISOString(),
        pageType: 'tasks'
      });
    }

    // 检查任务完成率
    const completionRate = stats?.completionRate || 0;
    if (completionRate < 50 && allTasks.length > 0) {
      reminders.push({
        id: `reminder-tasks-${Date.now()}-low-completion`,
        type: 'encouragement',
        title: `你的任务完成率为 ${completionRate}%`,
        content: `不要灰心，继续努力！建议你分解大任务，从小目标开始逐步完成。`,
        priority: 'low',
        actionable: true,
        actions: ['查看任务分析', '调整计划'],
        timestamp: new Date().toISOString(),
        pageType: 'tasks'
      });
    }

    // 检查今日任务
    const today = new Date();
    const todayTasks = allTasks.filter(task => {
      if (!task.dueDate) return false;
      const taskDate = new Date(task.dueDate);
      return taskDate.toDateString() === today.toDateString() && task.status !== 'completed';
    });

    if (todayTasks.length > 0) {
      reminders.push({
        id: `reminder-tasks-${Date.now()}-today`,
        type: 'insight',
        title: `今天你有 ${todayTasks.length} 个任务要完成`,
        content: `合理安排时间，祝你今天一切顺利！`,
        priority: 'medium',
        actionable: true,
        actions: ['查看今日任务', '开始工作'],
        timestamp: new Date().toISOString(),
        pageType: 'tasks'
      });
    }

    return reminders.length > 0 ? reminders : [this.generateDefaultTaskReminder()];
  }

  /**
   * 生成情绪提醒
   */
  private generateEmotionReminders(data: any): AIReminder[] {
    const { moodEntries, recentMoods, moodTrend } = data || {};
    const allMoods = Array.isArray(moodEntries) ? moodEntries : Array.isArray(recentMoods) ? recentMoods : [];
    const reminders: AIReminder[] = [];

    // 检查是否很久没有记录情绪
    if (allMoods.length === 0) {
      reminders.push({
        id: `reminder-emotions-${Date.now()}-no-entries`,
        type: 'suggestion',
        title: `你还没有记录过情绪`,
        content: `记录情绪有助于你更好地了解自己，建议你开始记录。`,
        priority: 'medium',
        actionable: true,
        actions: ['记录当前情绪', '查看情绪趋势'],
        timestamp: new Date().toISOString(),
        pageType: 'emotions'
      });
    } else {
      // 检查最近情绪
      const latestMood = allMoods[allMoods.length - 1];
      if (latestMood) {
        if (['angry', 'sad', 'anxious'].includes(latestMood.mood)) {
          reminders.push({
            id: `reminder-emotions-${Date.now()}-negative`,
            type: 'encouragement',
            title: `看起来你最近情绪不太好`,
            content: `情绪是暂时的，建议你做些让自己开心的事情，或者找朋友聊聊天。`,
            priority: 'high',
            actionable: true,
            actions: ['记录当前情绪', '查看情绪调节建议'],
            timestamp: new Date().toISOString(),
            pageType: 'emotions'
          });
        } else if (['happy', 'excited', 'grateful'].includes(latestMood.mood)) {
          reminders.push({
            id: `reminder-emotions-${Date.now()}-positive`,
            type: 'insight',
            title: `看到你心情不错，真替你开心！`,
            content: `保持这种积极的状态，继续享受美好的一天吧！`,
            priority: 'low',
            actionable: true,
            actions: ['记录当前情绪', '分享快乐'],
            timestamp: new Date().toISOString(),
            pageType: 'emotions'
          });
        }
      }
    }

    // 检查情绪趋势
    if (moodTrend && moodTrend.trend === 'declining') {
      reminders.push({
        id: `reminder-emotions-${Date.now()}-declining`,
        type: 'warning',
        title: `你的情绪有下降趋势`,
        content: `注意关注自己的情绪变化，必要时寻求帮助。`,
        priority: 'medium',
        actionable: true,
        actions: ['查看情绪趋势', '寻求支持'],
        timestamp: new Date().toISOString(),
        pageType: 'emotions'
      });
    }

    return reminders.length > 0 ? reminders : [this.generateDefaultEmotionReminder()];
  }

  /**
   * 生成社交提醒
   */
  private generateSocialReminders(data: any): AIReminder[] {
    const { contacts, socialStats } = data || {};
    const allContacts = Array.isArray(contacts) ? contacts : [];
    const reminders: AIReminder[] = [];

    // 检查联系人数量
    if (allContacts.length === 0) {
      reminders.push({
        id: `reminder-social-${Date.now()}-no-contacts`,
        type: 'suggestion',
        title: `你还没有添加任何联系人`,
        content: `建立良好的人际关系对身心健康很重要，建议你开始添加联系人。`,
        priority: 'medium',
        actionable: true,
        actions: ['添加联系人', '导入联系人'],
        timestamp: new Date().toISOString(),
        pageType: 'social'
      });
    } else {
      // 检查互动频率
      const interactionCount = socialStats?.totalInteractions || 0;
      const contactCount = allContacts.length;
      const interactionRate = contactCount > 0 ? interactionCount / contactCount : 0;

      if (interactionRate < 0.5) {
        reminders.push({
          id: `reminder-social-${Date.now()}-low-interaction`,
          type: 'insight',
          title: `你最近社交互动较少`,
          content: `保持与朋友和家人的联系有助于保持良好的心理状态，建议你主动联系他们。`,
          priority: 'low',
          actionable: true,
          actions: ['查看联系人', '发送消息'],
          timestamp: new Date().toISOString(),
          pageType: 'social'
        });
      }
    }

    return reminders.length > 0 ? reminders : [this.generateDefaultSocialReminder()];
  }

  /**
   * 生成人生地图提醒
   */
  private generateLifeMapReminders(data: any): AIReminder[] {
    const { milestones, goals, lifeMapStats } = data || {};
    const allMilestones = Array.isArray(milestones) ? milestones : [];
    const allGoals = Array.isArray(goals) ? goals : [];
    const reminders: AIReminder[] = [];

    // 检查目标进度
    const activeGoals = allGoals.filter(goal => goal.status === 'active');
    if (activeGoals.length > 0) {
      const lowProgressGoals = activeGoals.filter(goal => (goal.progress || 0) < 30);
      if (lowProgressGoals.length > 0) {
        reminders.push({
          id: `reminder-lifeMap-${Date.now()}-low-progress`,
          type: 'suggestion',
          title: `你有 ${lowProgressGoals.length} 个目标进度较低`,
          content: `建议你关注这些目标，制定具体的行动计划来推进它们。`,
          priority: 'medium',
          actionable: true,
          actions: ['查看目标', '制定计划'],
          timestamp: new Date().toISOString(),
          pageType: 'lifeMap'
        });
      }
    }

    // 检查里程碑
    const upcomingMilestones = allMilestones.filter(milestone => {
      if (!milestone.date || milestone.completed) return false;
      const milestoneDate = new Date(milestone.date);
      const now = new Date();
      const diffTime = milestoneDate.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays <= 30;
    });

    if (upcomingMilestones.length > 0) {
      reminders.push({
        id: `reminder-lifeMap-${Date.now()}-upcoming-milestone`,
        type: 'warning',
        title: `你有 ${upcomingMilestones.length} 个里程碑即将到来`,
        content: `准备好迎接这些重要时刻了吗？建议你提前规划。`,
        priority: 'high',
        actionable: true,
        actions: ['查看里程碑', '准备庆祝'],
        timestamp: new Date().toISOString(),
        pageType: 'lifeMap'
      });
    }

    return reminders.length > 0 ? reminders : [this.generateDefaultLifeMapReminder()];
  }

  /**
   * 生成番茄钟提醒
   */
  private generatePomodoroReminders(data: any): AIReminder[] {
    const { pomodoroStats, todaySessions, currentSession } = data || {};
    const reminders: AIReminder[] = [];

    // 检查今日专注时长
    const totalFocusTime = pomodoroStats?.totalFocusTime || 0;
    if (totalFocusTime < 30) {
      reminders.push({
        id: `reminder-pomodoro-${Date.now()}-low-focus`,
        type: 'suggestion',
        title: `你今日的专注时间较少`,
        content: `建议你使用番茄工作法来提高工作效率，25分钟专注工作，5分钟休息。`,
        priority: 'medium',
        actionable: true,
        actions: ['开始番茄钟', '查看专注统计'],
        timestamp: new Date().toISOString(),
        pageType: 'pomodoro'
      });
    } else if (totalFocusTime > 240) {
      reminders.push({
        id: `reminder-pomodoro-${Date.now()}-high-focus`,
        type: 'encouragement',
        title: `你今日已经专注了 ${totalFocusTime} 分钟，太棒了！`,
        content: `记得适当休息，保持良好的工作生活平衡。`,
        priority: 'low',
        actionable: true,
        actions: ['查看专注统计', '休息一下'],
        timestamp: new Date().toISOString(),
        pageType: 'pomodoro'
      });
    }

    // 检查当前会话
    if (currentSession && currentSession.isActive) {
      reminders.push({
        id: `reminder-pomodoro-${Date.now()}-active-session`,
        type: 'insight',
        title: `你正在进行专注会话`,
        content: `保持专注，你已经工作了 ${currentSession.elapsedTime || 0} 分钟。`,
        priority: 'medium',
        actionable: true,
        actions: ['继续专注', '结束会话'],
        timestamp: new Date().toISOString(),
        pageType: 'pomodoro'
      });
    }

    return reminders.length > 0 ? reminders : [this.generateDefaultPomodoroReminder()];
  }

  /**
   * 生成仪表板提醒
   */
  private generateDashboardReminders(data: any): AIReminder[] {
    const { overview, stats } = data || {};
    const reminders: AIReminder[] = [];

    // 检查任务完成率
    if (stats && stats.completionRate < 50) {
      reminders.push({
        id: `reminder-dashboard-${Date.now()}-low-completion`,
        type: 'warning',
        title: `你的任务完成率较低`,
        content: `建议你调整工作方式，提高任务完成率。`,
        priority: 'medium',
        actionable: true,
        actions: ['查看任务分析', '调整计划'],
        timestamp: new Date().toISOString(),
        pageType: 'dashboard'
      });
    }

    // 检查活跃度
    if (overview && overview.activity === 'low') {
      reminders.push({
        id: `reminder-dashboard-${Date.now()}-low-activity`,
        type: 'suggestion',
        title: `你的活跃度较低`,
        content: `建议你增加使用频率，充分利用系统的各项功能。`,
        priority: 'low',
        actionable: true,
        actions: ['探索新功能', '查看使用指南'],
        timestamp: new Date().toISOString(),
        pageType: 'dashboard'
      });
    }

    return reminders.length > 0 ? reminders : [this.generateDefaultDashboardReminder()];
  }

  /**
   * 生成学习伴侣提醒
   */
  private generateLearningPartnerReminders(data: any): AIReminder[] {
    const { tasks, taskStats } = data || {};
    const allTasks = Array.isArray(tasks) ? tasks : [];
    const reminders: AIReminder[] = [];

    // 检查学习任务
    const overdueTasks = allTasks.filter(task => {
      if (!task.deadline) return false;
      const taskDate = new Date(task.deadline);
      return taskDate < new Date() && task.status !== 'completed';
    });

    if (overdueTasks.length > 0) {
      reminders.push({
        id: `reminder-learning-${Date.now()}-overdue`,
        type: 'warning',
        title: `你有 ${overdueTasks.length} 个学习任务已逾期`,
        content: `请尽快完成这些学习任务，保持学习进度。`,
        priority: 'high',
        actionable: true,
        actions: ['查看逾期任务', '调整学习计划'],
        timestamp: new Date().toISOString(),
        pageType: 'learningPartner'
      });
    }

    // 检查完成率
    const completionRate = taskStats?.completionRate || 0;
    if (completionRate > 80) {
      reminders.push({
        id: `reminder-learning-${Date.now()}-high-completion`,
        type: 'encouragement',
        title: `你的学习完成率很高，继续保持！`,
        content: `你的努力正在得到回报，继续加油！`,
        priority: 'low',
        actionable: true,
        actions: ['查看学习统计', '设置新目标'],
        timestamp: new Date().toISOString(),
        pageType: 'learningPartner'
      });
    }

    return reminders.length > 0 ? reminders : [this.generateDefaultLearningPartnerReminder()];
  }

  /**
   * 生成默认提醒
   */
  private generateDefaultReminders(pageType: PageType, data: any): AIReminder[] {
    const pageTypeName = this.getPageTypeName(pageType);
    return [{
      id: `reminder-${pageType}-${Date.now()}-default`,
      type: 'insight',
      title: `${pageTypeName}智能提醒`,
      content: `这是基于你在${pageTypeName}页面的数据生成的智能提醒。`,
      priority: 'medium',
      actionable: false,
      timestamp: new Date().toISOString(),
      pageType
    }];
  }

  /**
   * 生成默认任务提醒
   */
  private generateDefaultTaskReminder(): AIReminder {
    return {
      id: `reminder-tasks-${Date.now()}-default`,
      type: 'suggestion',
      title: '开始规划你的任务吧！',
      content: '任务管理有助于提高工作效率，建议你开始添加任务。',
      priority: 'medium',
      actionable: true,
      actions: ['添加任务', '查看任务指南'],
      timestamp: new Date().toISOString(),
      pageType: 'tasks'
    };
  }

  /**
   * 生成默认情绪提醒
   */
  private generateDefaultEmotionReminder(): AIReminder {
    return {
      id: `reminder-emotions-${Date.now()}-default`,
      type: 'encouragement',
      title: '记录情绪，了解自己',
      content: '情绪记录是自我探索的重要工具，建议你每天记录一次。',
      priority: 'low',
      actionable: true,
      actions: ['记录当前情绪', '查看情绪趋势'],
      timestamp: new Date().toISOString(),
      pageType: 'emotions'
    };
  }

  /**
   * 生成默认社交提醒
   */
  private generateDefaultSocialReminder(): AIReminder {
    return {
      id: `reminder-social-${Date.now()}-default`,
      type: 'suggestion',
      title: '建立良好的人际关系',
      content: '社交关系是生活的重要组成部分，建议你保持与他人的联系。',
      priority: 'medium',
      actionable: true,
      actions: ['查看联系人', '发送消息'],
      timestamp: new Date().toISOString(),
      pageType: 'social'
    };
  }

  /**
   * 生成默认人生地图提醒
   */
  private generateDefaultLifeMapReminder(): AIReminder {
    return {
      id: `reminder-lifeMap-${Date.now()}-default`,
      type: 'insight',
      title: '规划你的人生地图',
      content: '人生地图帮助你清晰地看到自己的目标和里程碑，建议你开始规划。',
      priority: 'low',
      actionable: true,
      actions: ['添加目标', '添加里程碑'],
      timestamp: new Date().toISOString(),
      pageType: 'lifeMap'
    };
  }

  /**
   * 生成默认番茄钟提醒
   */
  private generateDefaultPomodoroReminder(): AIReminder {
    return {
      id: `reminder-pomodoro-${Date.now()}-default`,
      type: 'suggestion',
      title: '尝试番茄工作法',
      content: '番茄工作法有助于提高专注度和工作效率，建议你尝试一下。',
      priority: 'medium',
      actionable: true,
      actions: ['开始番茄钟', '查看使用指南'],
      timestamp: new Date().toISOString(),
      pageType: 'pomodoro'
    };
  }

  /**
   * 生成默认仪表板提醒
   */
  private generateDefaultDashboardReminder(): AIReminder {
    return {
      id: `reminder-dashboard-${Date.now()}-default`,
      type: 'insight',
      title: '欢迎使用仪表板',
      content: '仪表板显示你的整体数据概览，帮助你了解自己的情况。',
      priority: 'low',
      actionable: false,
      timestamp: new Date().toISOString(),
      pageType: 'dashboard'
    };
  }

  /**
   * 生成默认学习伴侣提醒
   */
  private generateDefaultLearningPartnerReminder(): AIReminder {
    return {
      id: `reminder-learning-${Date.now()}-default`,
      type: 'suggestion',
      title: '开始你的学习之旅',
      content: '学习伴侣帮助你管理学习任务，提高学习效率，建议你开始使用。',
      priority: 'medium',
      actionable: true,
      actions: ['添加学习任务', '查看学习指南'],
      timestamp: new Date().toISOString(),
      pageType: 'learningPartner'
    };
  }

  /**
   * 获取页面类型名称
   */
  private getPageTypeName(pageType: PageType): string {
    switch (pageType) {
      case 'tasks': return '任务管理';
      case 'dashboard': return '系统概览';
      case 'emotions': return '情绪监测';
      case 'pomodoro': return '番茄钟';
      case 'social': return '社交网络';
      case 'lifeMap': return '人生地图';
      case 'futureLetter': return '未来信件';
      case 'aiAssistant': return 'AI助手';
      case 'learningPartner': return '学习伴侣';
      default: return '未知页面';
    }
  }
}

// 导出单例实例
export const algorithmBasedReminderGenerator = new AlgorithmBasedReminderGenerator();
