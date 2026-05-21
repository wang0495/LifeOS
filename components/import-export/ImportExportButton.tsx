import React, { useState } from 'react';

// 导入导出操作类型
export type ImportExportOperation = 'import' | 'export';

// 文件格式类型
export type FileFormat = 'json' | 'csv' | 'excel' | 'yaml';

// 组件属性接口
interface ImportExportButtonProps {
  // 支持的操作类型
  operations?: ImportExportOperation[];
  // 支持的文件格式
  formats?: FileFormat[];
  // 数据类型（用于特定页面的数据处理）
  dataType?: string;
  // 导入回调
  onImport?: (format: FileFormat) => void;
  // 导出回调
  onExport?: (format: FileFormat) => void;
  // 按钮样式
  className?: string;
  // 显示文本
  buttonText?: string;
}

const ImportExportButton: React.FC<ImportExportButtonProps> = ({
  operations = ['import', 'export'],
  formats = ['json', 'csv', 'excel'],
  dataType,
  onImport,
  onExport,
  className = '',
  buttonText = '数据管理'
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeOperation, setActiveOperation] = useState<ImportExportOperation | null>(null);

  // 处理操作选择
  const handleOperationSelect = (operation: ImportExportOperation) => {
    setActiveOperation(operation);
  };

  // 处理格式选择
  const handleFormatSelect = (format: FileFormat) => {
    if (activeOperation === 'import' && onImport) {
      onImport(format);
    } else if (activeOperation === 'export' && onExport) {
      onExport(format);
    }
    setMenuOpen(false);
    setActiveOperation(null);
  };

  // 关闭菜单
  const handleCloseMenu = () => {
    setMenuOpen(false);
    setActiveOperation(null);
  };

  return (
    <div className={`relative inline-block ${className}`}>
      {/* 主按钮 */}
      <button
        className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <span>{buttonText}</span>
        <span className="ml-2">▼</span>
      </button>

      {/* 下拉菜单 */}
      {menuOpen && (
        <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-xl z-50 border border-gray-200">
          {/* 操作选择 */}
          <div className="py-1">
            {operations.includes('import') && (
              <button
                className={`w-full text-left px-4 py-2 text-sm ${activeOperation === 'import' ? 'bg-blue-100 text-blue-700' : 'text-gray-700 hover:bg-gray-100'}`}
                onClick={() => handleOperationSelect('import')}
              >
                导入数据
              </button>
            )}
            {operations.includes('export') && (
              <button
                className={`w-full text-left px-4 py-2 text-sm ${activeOperation === 'export' ? 'bg-blue-100 text-blue-700' : 'text-gray-700 hover:bg-gray-100'}`}
                onClick={() => handleOperationSelect('export')}
              >
                导出数据
              </button>
            )}
          </div>

          {/* 格式选择 */}
          {activeOperation && (
            <div className="border-t border-gray-200 py-1">
              <div className="px-4 py-2 text-xs text-gray-500 font-medium">
                选择{activeOperation === 'import' ? '导入' : '导出'}格式
              </div>
              {formats.map((format) => (
                <button
                  key={format}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                  onClick={() => handleFormatSelect(format)}
                >
                  {format.toUpperCase()}
                </button>
              ))}
            </div>
          )}

          {/* 取消按钮 */}
          <div className="border-t border-gray-200 py-1">
            <button
              className="w-full text-left px-4 py-2 text-sm text-gray-500 hover:bg-gray-100"
              onClick={handleCloseMenu}
            >
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ImportExportButton;
