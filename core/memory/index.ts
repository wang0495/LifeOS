/**
 * Memory 模块导出
 *
 * SOP 项目记忆系统统一导出入口。
 *
 * 模块结构：
 * - MemoryManager.ts        - 记忆管理中枢 + MemoryProvider 接口
 * - BuiltinMemoryProvider.ts - 内置记忆提供者实现
 * - MemoryContext.ts        - 记忆上下文注入工具
 * - VectorIndex.ts          - 向量索引与语义搜索
 *
 * 使用示例：
 *   import { MemoryManager, BuiltinMemoryProvider, VectorIndex } from 'core/memory';
 *
 *   const manager = new MemoryManager();
 *   manager.addProvider(new BuiltinMemoryProvider());
 *   manager.initializeAll(sessionId);
 *
 *   const context = manager.prefetchAll(userMessage);
 *   const memoryBlock = buildMemoryContextBlock(context);
 *
 *   // ... 使用 memoryBlock 构建系统提示词 ...
 *
 *   manager.syncAll(userContent, assistantContent, sessionId);
 */

// MemoryManager 和 MemoryProvider 接口
export {
  MemoryManager,
  MemoryProvider,
  MemoryToolSchema,
  ToolCallArgs,
  ToolRouteInfo
} from './MemoryManager';

// BuiltinMemoryProvider 内置记忆提供者
export {
  BuiltinMemoryProvider,
  UserPreferences,
  EnvironmentConfig,
  HabitMemory,
  BuiltinMemoryData
} from './BuiltinMemoryProvider';

// MemoryContext 记忆上下文工具
export {
  sanitizeContext,
  buildMemoryContextBlock,
  buildMemoryContextWithSeparator,
  extractMemoryContext,
  hasMemoryContext,
  stripMemoryContext,
  validateMemoryContext,
  createMemoryContextBlock,
  MemoryContextOptions,
  MemoryValidationResult,
  CreateMemoryContextOptions
} from './MemoryContext';

// VectorIndex 向量索引与语义搜索
export {
  VectorIndex,
  cosineSimilarity,
  buildMemoryVectorIndex,
  createSemanticPrefetcher,
  VectorItem,
  VectorSearchResult,
  VectorIndexData,
  EmbeddingConfig
} from './VectorIndex';
