/**
 * 数据验证器
 * 负责验证应用程序中的各种数据格式和规则
 */
class Validator {
  private static instance: Validator;
  private isInitialized: boolean = false;
  private validationRules: Map<string, any> = new Map();

  private constructor() {
    // 私有构造函数，实现单例模式
    this.initializeValidationRules();
  }

  /**
   * 获取Validator的单例实例
   */
  public static getInstance(): Validator {
    if (!Validator.instance) {
      Validator.instance = new Validator();
    }
    return Validator.instance;
  }

  /**
   * 初始化验证规则
   */
  private initializeValidationRules(): void {
    // 初始化各种验证规则
    this.validationRules.set('required', (value: any) => value !== undefined && value !== null && value !== '');
    this.validationRules.set('number', (value: any) => typeof value === 'number' && !isNaN(value));
    this.validationRules.set('string', (value: any) => typeof value === 'string');
    this.validationRules.set('boolean', (value: any) => typeof value === 'boolean');
    this.validationRules.set('array', (value: any) => Array.isArray(value));
    this.validationRules.set('object', (value: any) => typeof value === 'object' && value !== null && !Array.isArray(value));
  }

  /**
   * 初始化数据验证器
   */
  public initialize(): void {
    if (this.isInitialized) {
      return;
    }

    try {
      // 初始化数据验证器
      console.log('[Validator] 初始化数据验证器...');
      this.isInitialized = true;
    } catch (error) {
      console.error('[Validator] 初始化失败:', error);
      throw new Error('Failed to initialize Validator');
    }
  }

  /**
   * 验证数据是否符合指定规则
   * @param data - 要验证的数据
   * @param rules - 验证规则
   * @returns 验证结果
   */
  public validate(data: any, rules: any): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    try {
      // 遍历规则并验证数据
      for (const [field, fieldRules] of Object.entries(rules)) {
        const value = data[field];

        for (const rule of fieldRules) {
          if (typeof rule === 'string') {
            // 简单规则
            if (!this.validationRules.get(rule)?.(value)) {
              errors.push(`Field '${field}' failed '${rule}' validation`);
            }
          } else if (typeof rule === 'object') {
            // 复杂规则
            const [ruleName, ruleOptions] = Object.entries(rule)[0];
            switch (ruleName) {
              case 'min':
                if (typeof value === 'number' && value < ruleOptions) {
                  errors.push(`Field '${field}' must be at least ${ruleOptions}`);
                } else if (typeof value === 'string' && value.length < ruleOptions) {
                  errors.push(`Field '${field}' must be at least ${ruleOptions} characters long`);
                }
                break;
              case 'max':
                if (typeof value === 'number' && value > ruleOptions) {
                  errors.push(`Field '${field}' must be at most ${ruleOptions}`);
                } else if (typeof value === 'string' && value.length > ruleOptions) {
                  errors.push(`Field '${field}' must be at most ${ruleOptions} characters long`);
                }
                break;
              case 'enum':
                if (!ruleOptions.includes(value)) {
                  errors.push(`Field '${field}' must be one of: ${ruleOptions.join(', ')}`);
                }
                break;
              default:
                break;
            }
          }
        }
      }

      return {
        isValid: errors.length === 0,
        errors
      };
    } catch (error) {
      console.error('[Validator] 验证数据失败:', error);
      return {
        isValid: false,
        errors: ['Validation error occurred']
      };
    }
  }

  /**
   * 检查数据验证器是否已初始化
   */
  public isReady(): boolean {
    return this.isInitialized;
  }

  /**
   * 清理资源
   */
  public cleanup(): void {
    console.log('[Validator] 清理资源...');
    this.isInitialized = false;
    this.validationRules.clear();
  }
}

// 导出Validator的单例实例
export const validator = Validator.getInstance();
export default validator;




