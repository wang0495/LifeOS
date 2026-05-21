/**
 * Skills System - 技能系统核心模块
 *
 * 提供技能的执行引擎、提示词处理和类型定义。
 */

export {
  SkillExecutionMode,
  SkillEffort,
  type SkillRequires,
  type SkillInstallSpec,
  type SkillHookConfig,
  type SkillMetadata,
  type Skill,
  type SkillContext,
  type SkillResult,
  type SkillInvokeRequest,
  type SkillDiscoveryResult
} from './types';

export { PromptPipeline, type PromptPipelineConfig } from './PromptPipeline';

export {
  SkillExecutor,
  type SkillExecutorConfig
} from './SkillExecutor';
