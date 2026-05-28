/**
 * MemorySummarizer — 记忆摘要/抽象/矛盾检测接口
 *
 * 解耦 LingxiMemoryProvider 与 AIModelManager。
 * 所有方法 catch 错误返回安全 fallback，不抛异常。
 */

export type MemoryLayer = 'observation' | 'experience' | 'pattern' | 'model';

export interface ContradictionResult {
  isContradiction: boolean;
  mergedContent?: string; // 合并后的内容，保留时间线
}

export interface MemorySummarizer {
  /** 对话摘要：用 1-2 句话概括对话要点 */
  summarizeTurn(userMsg: string, response: string): Promise<string>;

  /** 升层抽象：根据目标层级生成更概括的内容 */
  abstractForPromotion(
    content: string,
    fromLayer: MemoryLayer,
    toLayer: MemoryLayer,
  ): Promise<string>;

  /** 矛盾检测：判断新旧记忆是否矛盾，矛盾则返回合并内容 */
  detectContradiction(
    existingContent: string,
    newContent: string,
  ): Promise<ContradictionResult>;

  /** 检测用户是否要求永久记住（关键词匹配，不需要 LLM） */
  detectPinIntent(userMessage: string): boolean;
}
