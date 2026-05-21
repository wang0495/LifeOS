import Papa from 'papaparse';
import * as XLSX from 'xlsx';

// 文件格式类型
export type FileFormat = 'json' | 'csv' | 'excel' | 'yaml';

// 导出选项接口
export interface ExportOptions {
  format: FileFormat;
  includeHeaders?: boolean;
  compress?: boolean;
  encoding?: string;
}

// 导入选项接口
export interface ImportOptions {
  format: FileFormat;
  validate?: boolean;
  encoding?: string;
  skipFirstRow?: boolean;
}

// 文件处理结果接口
export interface FileProcessResult<T> {
  success: boolean;
  data: T | null;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

// 进度回调类型
export type ProgressCallback = (progress: number, message?: string) => void;

export class FileProcessor {
  /**
   * 将数据导出为指定格式的文件内容
   */
  static async exportData(
    data: any, 
    options: ExportOptions, 
    progressCallback?: ProgressCallback
  ): Promise<FileProcessResult<string | ArrayBuffer>> {
    try {
      progressCallback?.(10, '开始准备数据...');
      
      console.log(`开始导出数据，格式: ${options.format}`);
      console.log(`导出数据结构: ${typeof data}${Array.isArray(data) ? ' (array)' : ' (object)'}`);
      if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
        console.log(`导出数据包含的类型: ${Object.keys(data).join(', ')}`);
      }
      
      let result: string | ArrayBuffer;
      
      switch (options.format) {
        case 'json':
          result = this.exportToJSON(data, options);
          progressCallback?.(100, 'JSON导出完成');
          break;
          
        case 'csv':
          result = this.exportToCSV(data, options);
          progressCallback?.(100, 'CSV导出完成');
          break;
          
        case 'excel':
          result = this.exportToExcel(data, options);
          progressCallback?.(100, 'Excel导出完成');
          break;
          
        case 'yaml':
          result = this.exportToYAML(data, options);
          progressCallback?.(100, 'YAML导出完成');
          break;
          
        default:
          throw new Error(`不支持的导出格式: ${options.format}`);
      }
      
      console.log(`导出成功，格式: ${options.format}`);
      
      return {
        success: true,
        data: result
      };
      
    } catch (error: any) {
      console.error(`导出失败，格式: ${options.format}`, error);
      return {
        success: false,
        data: null,
        error: {
          code: 'EXPORT_FAILED',
          message: error.message || '导出失败',
          details: error
        }
      };
    }
  }
  
  /**
   * 从文件内容导入数据
   */
  static async importData(
    fileContent: string | ArrayBuffer, 
    options: ImportOptions, 
    progressCallback?: ProgressCallback
  ): Promise<FileProcessResult<any>> {
    try {
      progressCallback?.(10, '开始解析文件...');
      
      console.log(`开始导入数据，格式: ${options.format}`);
      console.log(`文件内容类型: ${typeof fileContent}${fileContent instanceof ArrayBuffer ? ' (ArrayBuffer)' : ''}`);
      
      let result: any;
      
      switch (options.format) {
        case 'json':
          result = this.importFromJSON(fileContent as string, options);
          progressCallback?.(100, 'JSON导入完成');
          break;
          
        case 'csv':
          result = this.importFromCSV(fileContent as string, options);
          progressCallback?.(100, 'CSV导入完成');
          break;
          
        case 'excel':
          if (!(fileContent instanceof ArrayBuffer)) {
            throw new Error('Excel file must be an ArrayBuffer');
          }
          result = this.importFromExcel(fileContent, options);
          progressCallback?.(100, 'Excel导入完成');
          break;
          
        case 'yaml':
          result = this.importFromYAML(fileContent as string, options);
          progressCallback?.(100, 'YAML导入完成');
          break;
          
        default:
          throw new Error(`不支持的导入格式: ${options.format}`);
      }
      
      console.log(`导入解析成功，格式: ${options.format}`);
      console.log(`解析结果类型: ${typeof result}${Array.isArray(result) ? ' (array)' : ' (object)'}`);
      if (typeof result === 'object' && result !== null && !Array.isArray(result)) {
        console.log(`解析结果包含的类型: ${Object.keys(result).join(', ')}`);
      } else if (Array.isArray(result)) {
        console.log(`解析结果包含 ${result.length} 条数据`);
      }
      
      return {
        success: true,
        data: result
      };
      
    } catch (error: any) {
      console.error(`导入解析失败，格式: ${options.format}`, error);
      return {
        success: false,
        data: null,
        error: {
          code: 'IMPORT_FAILED',
          message: error.message || '导入失败',
          details: error
        }
      };
    }
  }
  
  /**
   * 将数据导出为JSON格式
   */
  private static exportToJSON(data: any, options: ExportOptions): string {
    return JSON.stringify(data, null, 2);
  }
  
  /**
   * 将数据导出为CSV格式
   */
  private static exportToCSV(data: any, options: ExportOptions): string {
    if (Array.isArray(data)) {
      // 单个数据类型（数组）
      if (data.length === 0) {
        return '';
      }
      
      return Papa.unparse(data, {
        header: options.includeHeaders !== false,
        encoding: options.encoding || 'utf-8'
      });
    } else if (typeof data === 'object' && data !== null) {
      // 多个数据类型（对象）
      const csvContents: string[] = [];
      
      // 为每个数据类型生成CSV内容
      for (const [type, items] of Object.entries(data)) {
        if (Array.isArray(items) && items.length > 0) {
          // 添加类型标题
          csvContents.push(`=== ${type} ===`);
          csvContents.push('');
          
          // 生成该类型的CSV内容
          const csv = Papa.unparse(items, {
            header: options.includeHeaders !== false,
            encoding: options.encoding || 'utf-8'
          });
          csvContents.push(csv);
          csvContents.push('');
          csvContents.push('');
        }
      }
      
      return csvContents.join('\n');
    }
    
    return '';
  }
  
  /**
   * 将数据导出为Excel格式
   */
  private static exportToExcel(data: any, options: ExportOptions): ArrayBuffer {
    // 创建工作簿
    const wb = XLSX.utils.book_new();
    
    // 处理数据
    if (Array.isArray(data)) {
      // 单个工作表
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    } else if (typeof data === 'object' && data !== null) {
      // 多个工作表（按对象属性）
      for (const [sheetName, sheetData] of Object.entries(data)) {
        if (Array.isArray(sheetData)) {
          const ws = XLSX.utils.json_to_sheet(sheetData);
          XLSX.utils.book_append_sheet(wb, ws, sheetName);
        }
      }
    }
    
    // 生成Excel文件
    return XLSX.write(wb, {
      bookType: 'xlsx',
      type: 'array',
      cellDates: true,
      cellStyles: true
    });
  }
  
  /**
   * 将数据导出为YAML格式
   */
  private static exportToYAML(data: any, options: ExportOptions): string {
    // 改进的YAML转换实现，支持更复杂的数据结构
    const yamlLines: string[] = [];
    
    const processValue = (value: any, indent: number = 0, isArrayItem: boolean = false): void => {
      const indentStr = '  '.repeat(indent);
      const prefix = isArrayItem ? '- ' : '';
      
      if (value === null || value === undefined) {
        yamlLines.push(`${indentStr}${prefix}null`);
      } else if (typeof value === 'string') {
        // 处理特殊字符
        const needsQuotes = /[\n\r\t:\s"'{}[\],&*#?|<>=!%@`]/.test(value);
        if (needsQuotes) {
          yamlLines.push(`${indentStr}${prefix}"${value.replace(/"/g, '\\"')}"`);
        } else {
          yamlLines.push(`${indentStr}${prefix}${value}`);
        }
      } else if (typeof value === 'number' || typeof value === 'boolean') {
        yamlLines.push(`${indentStr}${prefix}${value}`);
      } else if (Array.isArray(value)) {
        if (value.length === 0) {
          yamlLines.push(`${indentStr}${prefix}[]`);
        } else if (value.every(item => typeof item !== 'object' || item === null)) {
          // 简单数组，单行表示
          yamlLines.push(`${indentStr}${prefix}[${value.join(', ')}]`);
        } else {
          // 复杂数组，多行表示
          if (!isArrayItem) {
            yamlLines.push(`${indentStr}${prefix}`);
          }
          value.forEach((item: any) => {
            processValue(item, isArrayItem ? indent : indent + 1, true);
          });
        }
      } else if (typeof value === 'object') {
        if (Object.keys(value).length === 0) {
          yamlLines.push(`${indentStr}${prefix}{}`);
        } else {
          if (isArrayItem) {
            yamlLines.push(`${indentStr}${prefix}`);
          }
          for (const [key, val] of Object.entries(value)) {
            yamlLines.push(`${indentStr}${isArrayItem ? '  ' : ''}${key}:`);
            processValue(val, indent + (isArrayItem ? 2 : 1));
          }
        }
      }
    };
    
    processValue(data);
    return yamlLines.join('\n');
  }
  
  /**
   * 从JSON格式导入数据
   */
  private static importFromJSON(jsonContent: string, options: ImportOptions): any {
    return JSON.parse(jsonContent);
  }
  
  /**
   * 从CSV格式导入数据
   */
  private static importFromCSV(csvContent: string, options: ImportOptions): any {
    const lines = csvContent.split('\n');
    const typeSections: Record<string, string[]> = {};
    let currentType = 'default';
    
    // 解析CSV内容，按类型分组
    lines.forEach(line => {
      const trimmedLine = line.trim();
      
      // 检查是否是类型分隔符
      const typeMatch = trimmedLine.match(/^===\s*(\w+)\s*===/);
      if (typeMatch) {
        currentType = typeMatch[1];
        if (!typeSections[currentType]) {
          typeSections[currentType] = [];
        }
      } else if (trimmedLine) {
        // 普通数据行，添加到当前类型
        if (!typeSections[currentType]) {
          typeSections[currentType] = [];
        }
        typeSections[currentType].push(line);
      }
    });
    
    // 如果只有一个类型，直接返回数组
    if (Object.keys(typeSections).length === 1 && currentType === 'default') {
      const defaultLines = typeSections.default.join('\n');
      const result = Papa.parse(defaultLines, {
        header: options.skipFirstRow !== true,
        skipEmptyLines: true,
        encoding: options.encoding || 'utf-8'
      });
      
      if (result.errors.length > 0) {
        throw new Error(`CSV解析错误: ${result.errors[0].message}`);
      }
      
      return result.data;
    }
    
    // 多个类型，返回对象
    const importedData: Record<string, any[]> = {};
    
    for (const [type, sectionLines] of Object.entries(typeSections)) {
      const sectionContent = sectionLines.join('\n');
      
      if (sectionContent.trim()) {
        const result = Papa.parse(sectionContent, {
          header: options.skipFirstRow !== true,
          skipEmptyLines: true,
          encoding: options.encoding || 'utf-8'
        });
        
        if (result.errors.length > 0) {
          throw new Error(`CSV解析错误 (${type}): ${result.errors[0].message}`);
        }
        
        importedData[type] = result.data;
      }
    }
    
    return importedData;
  }
  
  /**
   * 从Excel格式导入数据
   */
  private static importFromExcel(fileContent: ArrayBuffer, options: ImportOptions): any {
    // 读取工作簿
    const wb = XLSX.read(fileContent, {
      type: 'array',
      cellDates: true
    });
    
    const result: any = {};
    
    // 处理每个工作表
    wb.SheetNames.forEach(sheetName => {
      const ws = wb.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(ws);
      result[sheetName] = data;
    });
    
    // 如果只有一个工作表，直接返回数据数组
    if (wb.SheetNames.length === 1) {
      return result[wb.SheetNames[0]];
    }
    
    return result;
  }
  
  /**
   * 从YAML格式导入数据
   */
  private static importFromYAML(yamlContent: string, options: ImportOptions): any {
    // 改进的YAML解析实现（实际项目中建议使用专门的YAML库如js-yaml）
    const lines = yamlContent.split('\n').filter(line => line.trim() !== '');
    const result: any = {};
    
    const currentIndent = 0;
    const stack: any[] = [result];
    
    lines.forEach(line => {
      const trimmedLine = line.trim();
      if (trimmedLine.startsWith('#')) return; // 跳过注释
      
      // 计算缩进
      const indent = (line.length - trimmedLine.length) / 2;
      
      // 调整栈
      while (stack.length > indent + 1) {
        stack.pop();
      }
      
      const currentObj = stack[stack.length - 1];
      
      // 解析数组项
      if (trimmedLine.startsWith('-')) {
        const itemContent = trimmedLine.slice(1).trim();
        
        if (itemContent.includes(':')) {
          // 数组项是对象
          const nestedObj: any = {};
          
          // 处理内联对象
          if (itemContent.includes('{') && itemContent.includes('}')) {
            // 简单的内联对象处理
            const objStr = itemContent.replace(/^\s*{|}\s*$/g, '');
            const pairs = objStr.split(',');
            pairs.forEach(pair => {
              const [key, value] = pair.split(':', 2);
              if (key && value) {
                const trimmedKey = key.trim();
                const trimmedValue = value.trim();
                nestedObj[trimmedKey] = parseYamlValue(trimmedValue);
              }
            });
          } else {
            // 多行对象
            const [firstKey, firstValue] = itemContent.split(':', 2);
            const keyTrimmed = firstKey.trim();
            const valueTrimmed = firstValue?.trim() || '';
            
            if (valueTrimmed === '') {
              // 嵌套对象
              currentObj.push(nestedObj);
              stack.push(nestedObj);
            } else {
              // 直接值
              nestedObj[keyTrimmed] = parseYamlValue(valueTrimmed);
              currentObj.push(nestedObj);
            }
          }
        } else if (itemContent === '') {
          // 空数组项，后续行是内容
          const nestedObj: any = {};
          currentObj.push(nestedObj);
          stack.push(nestedObj);
        } else if (itemContent.startsWith('[') && itemContent.endsWith(']')) {
          // 内联数组
          const arrayStr = itemContent.slice(1, -1);
          const arrayItems = arrayStr.split(',').map(item => parseYamlValue(item.trim()));
          currentObj.push(arrayItems);
        } else if (itemContent.startsWith('{') && itemContent.endsWith('}')) {
          // 内联对象
          const objStr = itemContent.slice(1, -1);
          const nestedObj: any = {};
          const pairs = objStr.split(',');
          pairs.forEach(pair => {
            const [key, value] = pair.split(':', 2);
            if (key && value) {
              const trimmedKey = key.trim();
              const trimmedValue = value.trim();
              nestedObj[trimmedKey] = parseYamlValue(trimmedValue);
            }
          });
          currentObj.push(nestedObj);
        } else {
          // 简单值
          currentObj.push(parseYamlValue(itemContent));
        }
      } 
      // 解析键值对
      else if (trimmedLine.includes(':')) {
        const [key, valueStr] = trimmedLine.split(':', 2);
        const keyTrimmed = key.trim();
        const valueTrimmed = valueStr?.trim() || '';
        
        if (valueTrimmed === '') {
          // 嵌套对象
          const nestedObj: any = {};
          currentObj[keyTrimmed] = nestedObj;
          stack.push(nestedObj);
        } else if (valueTrimmed.startsWith('[') && valueTrimmed.endsWith(']')) {
          // 内联数组
          const arrayStr = valueTrimmed.slice(1, -1);
          const arrayItems = arrayStr.split(',').map(item => parseYamlValue(item.trim()));
          currentObj[keyTrimmed] = arrayItems;
        } else if (valueTrimmed.startsWith('{') && valueTrimmed.endsWith('}')) {
          // 内联对象
          const objStr = valueTrimmed.slice(1, -1);
          const nestedObj: any = {};
          const pairs = objStr.split(',');
          pairs.forEach(pair => {
            const [subKey, subValue] = pair.split(':', 2);
            if (subKey && subValue) {
              const trimmedSubKey = subKey.trim();
              const trimmedSubValue = subValue.trim();
              nestedObj[trimmedSubKey] = parseYamlValue(trimmedSubValue);
            }
          });
          currentObj[keyTrimmed] = nestedObj;
        } else {
          // 直接值
          currentObj[keyTrimmed] = parseYamlValue(valueTrimmed);
        }
      }
    });
    
    // YAML值解析辅助函数
    function parseYamlValue(valueStr: string): any {
      if (valueStr === 'true') return true;
      if (valueStr === 'false') return false;
      if (valueStr === 'null' || valueStr === '~') return null;
      if (!isNaN(Number(valueStr))) return Number(valueStr);
      if (valueStr.startsWith('"') && valueStr.endsWith('"')) {
        return valueStr.slice(1, -1).replace(/\\"/g, '"');
      }
      if (valueStr.startsWith("'") && valueStr.endsWith("'")) {
        return valueStr.slice(1, -1);
      }
      return valueStr;
    }
    
    return result;
  }
  
  /**
   * 验证文件格式
   */
  static validateFileFormat(file: File): FileFormat | null {
    const extension = file.name.split('.').pop()?.toLowerCase();
    const mimeType = file.type;
    
    switch (extension) {
      case 'json':
        return 'json';
      case 'csv':
        return 'csv';
      case 'xlsx':
      case 'xls':
        return 'excel';
      case 'yaml':
      case 'yml':
        return 'yaml';
      default:
        // 根据MIME类型判断
        switch (mimeType) {
          case 'application/json':
            return 'json';
          case 'text/csv':
            return 'csv';
          case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
          case 'application/vnd.ms-excel':
            return 'excel';
          case 'text/yaml':
          case 'application/x-yaml':
            return 'yaml';
          default:
            return null;
        }
    }
  }
  
  /**
   * 获取文件扩展名
   */
  static getFileExtension(format: FileFormat): string {
    switch (format) {
      case 'json':
        return '.json';
      case 'csv':
        return '.csv';
      case 'excel':
        return '.xlsx';
      case 'yaml':
        return '.yaml';
      default:
        return '.json';
    }
  }
}
