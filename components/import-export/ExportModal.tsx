import React, { useState } from 'react';
import { FileFormat } from './ImportExportButton';

// 导出范围类型
export type ExportScope = 'all' | 'selected' | 'filtered';

// 组件属性接口
interface ExportModalProps {
  // 是否显示模态框
  isOpen: boolean;
  // 关闭模态框回调
  onClose: () => void;
  // 默认文件格式
  defaultFormat: FileFormat;
  // 支持的数据类型列表
  dataTypes: string[];
  // 导出处理函数
  onExport: (options: {
    format: FileFormat;
    types: string[];
    scope: ExportScope;
    filters?: Record<string, any>;
    progressCallback: (progress: number, message?: string) => void;
  }) => Promise<any>;
  // 数据统计信息
  dataStats?: Record<string, number>;
  // 数据类型显示名称映射
  dataTypeLabels?: Record<string, string>;
}

const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  defaultFormat = 'json',
  dataTypes,
  onExport,
  dataStats = {},
  dataTypeLabels = {}
}) => {
  const [exportFormat, setExportFormat] = useState<FileFormat>(defaultFormat);
  const [selectedTypes, setSelectedTypes] = useState<string[]>(dataTypes);
  const [exportScope, setExportScope] = useState<ExportScope>('all');
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportMessage, setExportMessage] = useState<string>('');
  const [exportResult, setExportResult] = useState<any>(null);
  const [error, setError] = useState<string>('');

  // 处理数据类型选择
  const handleTypeToggle = (type: string) => {
    setSelectedTypes(prev => {
      if (prev.includes(type)) {
        return prev.filter(t => t !== type);
      } else {
        return [...prev, type];
      }
    });
  };

  // 处理全选/取消全选
  const handleSelectAllTypes = () => {
    if (selectedTypes.length === dataTypes.length) {
      setSelectedTypes([]);
    } else {
      setSelectedTypes([...dataTypes]);
    }
  };

  // 处理导出开始
  const handleExportStart = async () => {
    if (selectedTypes.length === 0) {
      setError('请至少选择一种数据类型');
      return;
    }

    setIsExporting(true);
    setExportProgress(0);
    setExportMessage('正在准备导出...');
    setExportResult(null);
    setError('');

    try {
      const result = await onExport({
        format: exportFormat,
        types: selectedTypes,
        scope: exportScope,
        filters: exportScope === 'filtered' ? filters : undefined,
        progressCallback: (progress, message) => {
          setExportProgress(progress);
          setExportMessage(message || `导出进度: ${progress}%`);
        }
      });

      setExportResult(result);
      setExportMessage('导出完成');
      setExportProgress(100);
      // 自动关闭模态框（如果需要）
      // onClose();
    } catch (err: any) {
      setError(`导出失败: ${err.message}`);
      setIsExporting(false);
    }
  };

  // 处理取消
  const handleCancel = () => {
    setExportFormat(defaultFormat);
    setSelectedTypes(dataTypes);
    setExportScope('all');
    setFilters({});
    setIsExporting(false);
    setExportProgress(0);
    setExportMessage('');
    setExportResult(null);
    setError('');
    onClose();
  };

  // 处理下载导出文件
  const handleDownload = () => {
    if (!exportResult || !exportResult.success || !exportResult.data) {
      return;
    }

    const { fileContent, metadata } = exportResult.data;
    const fileName = `export_${new Date().toISOString().slice(0, 10)}_${metadata.types.join('_')}.${exportFormat}`;

    // 创建下载链接
    const blob = typeof fileContent === 'string' 
      ? new Blob([fileContent], { type: getMimeType(exportFormat) })
      : new Blob([fileContent as ArrayBuffer], { type: getMimeType(exportFormat) });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 获取文件MIME类型
  const getMimeType = (format: FileFormat): string => {
    switch (format) {
      case 'json':
        return 'application/json';
      case 'csv':
        return 'text/csv';
      case 'excel':
        return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      case 'yaml':
        return 'text/yaml';
      default:
        return 'application/octet-stream';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* 模态框头部 */}
        <div className="p-4 border-b">
          <h3 className="text-xl font-semibold">导出数据</h3>
        </div>

        {/* 模态框内容 */}
        <div className="p-4">
          {/* 文件格式选择 */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              导出格式
            </label>
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as FileFormat)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="json">JSON (.json)</option>
              <option value="csv">CSV (.csv)</option>
              <option value="excel">Excel (.xlsx)</option>
              <option value="yaml">YAML (.yaml)</option>
            </select>
          </div>

          {/* 数据类型选择 */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">
                选择数据类型
              </label>
              <button
                onClick={handleSelectAllTypes}
                className="text-sm text-blue-600 hover:underline"
              >
                {selectedTypes.length === dataTypes.length ? '取消全选' : '全选'}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto p-2 border border-gray-200 rounded-lg">
              {dataTypes.map((type) => (
                <div key={type} className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id={`type-${type}`}
                    checked={selectedTypes.includes(type)}
                    onChange={() => handleTypeToggle(type)}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <label
                    htmlFor={`type-${type}`}
                    className="text-sm text-gray-700 cursor-pointer flex-1"
                  >
                    {dataTypeLabels[type] || type}
                  </label>
                  {dataStats[type] !== undefined && (
                    <span className="text-xs text-gray-500">
                      ({dataStats[type]} 条)
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 导出范围选择 */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              导出范围
            </label>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <input
                  type="radio"
                  id="scope-all"
                  name="export-scope"
                  value="all"
                  checked={exportScope === 'all'}
                  onChange={() => setExportScope('all')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="scope-all" className="text-sm text-gray-700">
                  全部数据
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="radio"
                  id="scope-selected"
                  name="export-scope"
                  value="selected"
                  checked={exportScope === 'selected'}
                  onChange={() => setExportScope('selected')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="scope-selected" className="text-sm text-gray-700">
                  已选择的数据（当前页面）
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="radio"
                  id="scope-filtered"
                  name="export-scope"
                  value="filtered"
                  checked={exportScope === 'filtered'}
                  onChange={() => setExportScope('filtered')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="scope-filtered" className="text-sm text-gray-700">
                  筛选后的数据
                </label>
              </div>
            </div>
          </div>

          {/* 筛选条件（可选，根据需要扩展） */}
          {exportScope === 'filtered' && (
            <div className="mb-4 p-3 bg-gray-50 border border-gray-200 rounded-lg">
              <h4 className="text-sm font-medium text-gray-700 mb-2">
                筛选条件
              </h4>
              <p className="text-xs text-gray-500">
                筛选功能正在开发中，当前将导出所有数据
              </p>
            </div>
          )}

          {/* 错误信息 */}
          {error && (
            <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg">
              {error}
            </div>
          )}

          {/* 导出进度 */}
          {isExporting && (
            <div className="mb-4">
              <div className="text-sm font-medium text-gray-700 mb-1">
                {exportMessage}
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2.5">
                <div
                  className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                  style={{ width: `${exportProgress}%` }}
                ></div>
              </div>
              <div className="text-right text-sm text-gray-600 mt-1">
                {exportProgress}%
              </div>
            </div>
          )}

          {/* 导出结果 */}
          {exportResult && (
            <div className="mb-4 p-3 bg-green-100 text-green-700 rounded-lg">
              <h4 className="font-medium mb-2">导出成功</h4>
              <div className="grid grid-cols-2 gap-4 mb-3">
                <div>
                  <span className="text-sm text-gray-600">文件格式:</span>
                  <p className="font-bold">{exportFormat.toUpperCase()}</p>
                </div>
                <div>
                  <span className="text-sm text-gray-600">数据类型:</span>
                  <p className="font-bold">{selectedTypes.length} 种</p>
                </div>
                {exportResult.data.metadata && (
                  <>
                    <div>
                      <span className="text-sm text-gray-600">总记录数:</span>
                      <p className="font-bold">{exportResult.data.metadata.totalItems}</p>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">导出时间:</span>
                      <p className="font-bold text-xs">
                        {new Date(exportResult.data.exportTime).toLocaleString()}
                      </p>
                    </div>
                  </>
                )}
              </div>
              <button
                onClick={handleDownload}
                className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
              >
                下载导出文件
              </button>
            </div>
          )}
        </div>

        {/* 模态框底部 */}
        <div className="p-4 border-t flex justify-end space-x-3">
          <button
            onClick={handleCancel}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleExportStart}
            disabled={selectedTypes.length === 0 || isExporting}
            className={`px-4 py-2 rounded-lg transition-colors ${
              selectedTypes.length === 0 || isExporting
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isExporting ? '导出中...' : '开始导出'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExportModal;
