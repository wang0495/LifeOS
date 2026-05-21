// 数据验证器实现
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
  value?: any;
  expected?: any;
}

export interface ValidatorOptions {
  allowNull?: boolean;
  allowUndefined?: boolean;
  strict?: boolean;
  coerceTypes?: boolean;
}

export class Validator {
  private options: ValidatorOptions = {
    allowNull: false,
    allowUndefined: false,
    strict: false,
    coerceTypes: false
  };
  
  constructor(options?: ValidatorOptions) {
    this.options = { ...this.options, ...options };
  }
  
  /**
   * 验证数据是否符合schema
   * @param schema JSON Schema
   * @param data 要验证的数据
   * @returns 验证结果
   */
  validate(schema: any, data: any): ValidationResult {
    const errors: ValidationError[] = [];
    
    // 如果schema为空，默认通过验证
    if (!schema) {
      return { valid: true, errors };
    }
    
    try {
      this.validateValue(schema, data, '', errors);
    } catch (error: any) {
      errors.push({
        field: '',
        message: `Validation error: ${error.message}`,
        code: 'VALIDATION_EXCEPTION'
      });
    }
    
    return { valid: errors.length === 0, errors };
  }
  
  /**
   * 验证单个值
   * @param schema 字段schema
   * @param value 要验证的值
   * @param path 字段路径
   * @param errors 错误列表
   */
  private validateValue(schema: any, value: any, path: string, errors: ValidationError[]): void {
    // 处理空值
    if (value === null || value === undefined) {
      if (schema.required) {
        errors.push({
          field: path,
          message: `Field is required`,
          code: 'REQUIRED_FIELD'
        });
      } else if (value === null && !this.options.allowNull) {
        errors.push({
          field: path,
          message: `Null values are not allowed`,
          code: 'NULL_NOT_ALLOWED'
        });
      } else if (value === undefined && !this.options.allowUndefined) {
        errors.push({
          field: path,
          message: `Undefined values are not allowed`,
          code: 'UNDEFINED_NOT_ALLOWED'
        });
      }
      return;
    }
    
    // 处理类型验证
    if (schema.type) {
      const expectedType = schema.type;
      const actualType = typeof value;
      
      // 类型强制转换
      if (this.options.coerceTypes) {
        value = this.coerceType(value, expectedType);
      }
      
      // 类型检查
      if (actualType !== expectedType) {
        // 特殊处理数组类型
        if (expectedType === 'array' && Array.isArray(value)) {
          // 数组类型通过，继续验证数组内容
        } else {
          errors.push({
            field: path,
            message: `Expected type '${expectedType}', got '${actualType}'`,
            code: 'TYPE_MISMATCH',
            value,
            expected: expectedType
          });
          return;
        }
      }
      
      // 根据类型进行特定验证
      switch (expectedType) {
        case 'string':
          this.validateString(schema, value, path, errors);
          break;
        case 'number':
          this.validateNumber(schema, value, path, errors);
          break;
        case 'boolean':
          this.validateBoolean(schema, value, path, errors);
          break;
        case 'array':
          this.validateArray(schema, value, path, errors);
          break;
        case 'object':
          this.validateObject(schema, value, path, errors);
          break;
      }
    }
    
    // 处理枚举验证
    if (schema.enum && Array.isArray(schema.enum)) {
      if (!schema.enum.includes(value)) {
        errors.push({
          field: path,
          message: `Value must be one of [${schema.enum.join(', ')}]`,
          code: 'INVALID_ENUM_VALUE',
          value,
          expected: schema.enum
        });
      }
    }
    
    // 处理自定义验证器
    if (schema.validator && typeof schema.validator === 'function') {
      const result = schema.validator(value);
      if (result !== true) {
        errors.push({
          field: path,
          message: typeof result === 'string' ? result : 'Custom validation failed',
          code: 'CUSTOM_VALIDATION_FAILED',
          value
        });
      }
    }
  }
  
  /**
   * 验证字符串类型
   * @param schema 字段schema
   * @param value 要验证的值
   * @param path 字段路径
   * @param errors 错误列表
   */
  private validateString(schema: any, value: string, path: string, errors: ValidationError[]): void {
    // 长度验证
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push({
        field: path,
        message: `String must be at least ${schema.minLength} characters long`,
        code: 'STRING_TOO_SHORT',
        value,
        expected: { minLength: schema.minLength }
      });
    }
    
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      errors.push({
        field: path,
        message: `String must be at most ${schema.maxLength} characters long`,
        code: 'STRING_TOO_LONG',
        value,
        expected: { maxLength: schema.maxLength }
      });
    }
    
    // 格式验证
    if (schema.format) {
      switch (schema.format) {
        case 'email':
          if (!this.isValidEmail(value)) {
            errors.push({
              field: path,
              message: `Invalid email format`,
              code: 'INVALID_EMAIL',
              value
            });
          }
          break;
        case 'url':
          if (!this.isValidUrl(value)) {
            errors.push({
              field: path,
              message: `Invalid URL format`,
              code: 'INVALID_URL',
              value
            });
          }
          break;
        case 'date-time':
          if (!this.isValidDateTime(value)) {
            errors.push({
              field: path,
              message: `Invalid date-time format`,
              code: 'INVALID_DATE_TIME',
              value
            });
          }
          break;
      }
    }
    
    // 正则表达式验证
    if (schema.pattern) {
      const pattern = new RegExp(schema.pattern);
      if (!pattern.test(value)) {
        errors.push({
          field: path,
          message: `String does not match pattern '${schema.pattern}'`,
          code: 'PATTERN_MISMATCH',
          value,
          expected: { pattern: schema.pattern }
        });
      }
    }
  }
  
  /**
   * 验证数字类型
   * @param schema 字段schema
   * @param value 要验证的值
   * @param path 字段路径
   * @param errors 错误列表
   */
  private validateNumber(schema: any, value: number, path: string, errors: ValidationError[]): void {
    // 最小值验证
    if (schema.min !== undefined && value < schema.min) {
      errors.push({
        field: path,
        message: `Number must be greater than or equal to ${schema.min}`,
        code: 'NUMBER_TOO_SMALL',
        value,
        expected: { min: schema.min }
      });
    }
    
    // 最大值验证
    if (schema.max !== undefined && value > schema.max) {
      errors.push({
        field: path,
        message: `Number must be less than or equal to ${schema.max}`,
        code: 'NUMBER_TOO_LARGE',
        value,
        expected: { max: schema.max }
      });
    }
    
    // 整数验证
    if (schema.integer && !Number.isInteger(value)) {
      errors.push({
        field: path,
        message: `Number must be an integer`,
        code: 'NOT_INTEGER',
        value,
        expected: { integer: true }
      });
    }
    
    // 正数验证
    if (schema.positive && value <= 0) {
      errors.push({
        field: path,
        message: `Number must be positive`,
        code: 'NOT_POSITIVE',
        value,
        expected: { positive: true }
      });
    }
    
    // 负数验证
    if (schema.negative && value >= 0) {
      errors.push({
        field: path,
        message: `Number must be negative`,
        code: 'NOT_NEGATIVE',
        value,
        expected: { negative: true }
      });
    }
  }
  
  /**
   * 验证布尔类型
   * @param schema 字段schema
   * @param value 要验证的值
   * @param path 字段路径
   * @param errors 错误列表
   */
  private validateBoolean(schema: any, value: boolean, path: string, errors: ValidationError[]): void {
    // 布尔类型没有特殊验证，类型检查已经通过
  }
  
  /**
   * 验证数组类型
   * @param schema 字段schema
   * @param value 要验证的值
   * @param path 字段路径
   * @param errors 错误列表
   */
  private validateArray(schema: any, value: any[], path: string, errors: ValidationError[]): void {
    // 数组长度验证
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push({
        field: path,
        message: `Array must have at least ${schema.minItems} items`,
        code: 'ARRAY_TOO_SHORT',
        value,
        expected: { minItems: schema.minItems }
      });
    }
    
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push({
        field: path,
        message: `Array must have at most ${schema.maxItems} items`,
        code: 'ARRAY_TOO_LONG',
        value,
        expected: { maxItems: schema.maxItems }
      });
    }
    
    // 数组项验证
    if (schema.items) {
      value.forEach((item, index) => {
        this.validateValue(schema.items, item, `${path}[${index}]`, errors);
      });
    }
    
    // 唯一性验证
    if (schema.uniqueItems && !this.isUniqueArray(value)) {
      errors.push({
        field: path,
        message: `Array items must be unique`,
        code: 'DUPLICATE_ITEMS',
        value,
        expected: { uniqueItems: true }
      });
    }
  }
  
  /**
   * 验证对象类型
   * @param schema 字段schema
   * @param value 要验证的值
   * @param path 字段路径
   * @param errors 错误列表
   */
  private validateObject(schema: any, value: any, path: string, errors: ValidationError[]): void {
    // 属性验证
    if (schema.properties) {
      for (const [fieldName, fieldSchema] of Object.entries(schema.properties)) {
        const fieldPath = path ? `${path}.${fieldName}` : fieldName;
        this.validateValue(fieldSchema, value[fieldName], fieldPath, errors);
      }
    }
    
    // 必填属性验证
    if (schema.required && Array.isArray(schema.required)) {
      for (const requiredField of schema.required) {
        if (value[requiredField] === undefined) {
          const fieldPath = path ? `${path}.${requiredField}` : requiredField;
          errors.push({
            field: fieldPath,
            message: `Field is required`,
            code: 'REQUIRED_FIELD'
          });
        }
      }
    }
    
    // 额外属性验证
    if (schema.additionalProperties === false && schema.properties) {
      const allowedFields = Object.keys(schema.properties);
      for (const fieldName of Object.keys(value)) {
        if (!allowedFields.includes(fieldName)) {
          const fieldPath = path ? `${path}.${fieldName}` : fieldName;
          errors.push({
            field: fieldPath,
            message: `Additional property '${fieldName}' is not allowed`,
            code: 'UNEXPECTED_PROPERTY',
            value: value[fieldName],
            expected: allowedFields
          });
        }
      }
    }
    
    // 依赖属性验证
    if (schema.dependencies) {
      for (const [dependentField, dependency] of Object.entries(schema.dependencies)) {
        if (value[dependentField] !== undefined) {
          if (Array.isArray(dependency)) {
            // 属性依赖：如果dependentField存在，则dependency中的属性必须存在
            for (const depField of dependency) {
              if (value[depField] === undefined) {
                const fieldPath = path ? `${path}.${depField}` : depField;
                errors.push({
                  field: fieldPath,
                  message: `Field '${depField}' is required when '${dependentField}' is present`,
                  code: 'DEPENDENT_FIELD_MISSING',
                  expected: { dependsOn: dependentField }
                });
              }
            }
          } else if (typeof dependency === 'object') {
            // 模式依赖：如果dependentField存在，则必须符合指定的schema
            this.validateValue(dependency, value, path, errors);
          }
        }
      }
    }
  }
  
  /**
   * 检查数组项是否唯一
   * @param arr 要检查的数组
   * @returns 是否唯一
   */
  private isUniqueArray(arr: any[]): boolean {
    const seen = new Set();
    for (const item of arr) {
      const serialized = JSON.stringify(item);
      if (seen.has(serialized)) {
        return false;
      }
      seen.add(serialized);
    }
    return true;
  }
  
  /**
   * 类型强制转换
   * @param value 要转换的值
   * @param type 目标类型
   * @returns 转换后的值
   */
  private coerceType(value: any, type: string): any {
    switch (type) {
      case 'string':
        return String(value);
      case 'number':
        return Number(value);
      case 'boolean':
        return Boolean(value);
      case 'array':
        if (Array.isArray(value)) return value;
        return [value];
      default:
        return value;
    }
  }
  
  /**
   * 验证邮箱格式
   * @param email 邮箱地址
   * @returns 是否有效
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
  
  /**
   * 验证URL格式
   * @param url URL地址
   * @returns 是否有效
   */
  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }
  
  /**
   * 验证日期时间格式
   * @param dateTime 日期时间字符串
   * @returns 是否有效
   */
  private isValidDateTime(dateTime: string): boolean {
    return !isNaN(Date.parse(dateTime));
  }
  
  /**
   * 获取验证错误的友好消息
   * @param result 验证结果
   * @returns 友好的错误消息
   */
  getFriendlyErrorMessage(result: ValidationResult): string {
    if (result.valid) {
      return 'Validation passed';
    }
    
    return result.errors.map(err => {
      if (err.field) {
        return `${err.field}: ${err.message}`;
      }
      return err.message;
    }).join(', ');
  }
  
  /**
   * 检查schema是否有效
   * @param schema 要检查的schema
   * @returns 是否有效
   */
  isValidSchema(schema: any): boolean {
    if (typeof schema !== 'object' || schema === null) {
      return false;
    }
    
    // 检查基本结构
    if (schema.type && typeof schema.type !== 'string') {
      return false;
    }
    
    if (schema.properties && typeof schema.properties !== 'object') {
      return false;
    }
    
    if (schema.required && !Array.isArray(schema.required)) {
      return false;
    }
    
    return true;
  }
}
