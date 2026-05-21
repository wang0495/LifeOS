import React, { useState, useRef } from 'react';
import { FileFormat } from './ImportExportButton';
import { FileProcessor } from '../../core/data/FileProcessor';

// 导入模式类型
export type ImportMode = 'overwrite' | 'merge' | 'upsert';

// 组件属性接口
interface ImportModalProps {
  // 是否显示模态框
  isOpen: boolean;
  // 关闭模态框回调
  onClose: () => void;
  // 文件格式
  format: FileFormat;
  // 导入完成回调
  onImportComplete: (result: any) => void;
  // 导入处理函数
  onImport: (fileContent: string | ArrayBuffer, format: FileFormat, options: {
    mode: ImportMode;
    validate: boolean;
    skipExisting: boolean;
    progressCallback: (progress: number, message?: string) => void;
  }) => Promise<any>;
  // 数据类型（用于特定页面的数据处理）
  dataType?: string;
}

const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  format,
  onImportComplete,
  onImport,
  dataType
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [validateData, setValidateData] = useState<boolean>(true);
  const [skipExisting, setSkipExisting] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importProgress, setImportProgress] = useState<number>(0);
  const [importMessage, setImportMessage] = useState<string>('');
  const [importResult, setImportResult] = useState<any>(null);
  const [error, setError] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 处理文件选择
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    // 验证文件格式
    const fileFormat = FileProcessor.validateFileFormat(selectedFile);
    if (fileFormat !== format) {
      setError(`请选择${format.toUpperCase()}格式的文件`);
      return;
    }

    setFile(selectedFile);
    setError('');
    setPreviewData([]);

    // 预览文件内容
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
          const content = event.target?.result;
          if (content) {
            const previewResult = await FileProcessor.importData(content, {
              format,
              validate: true,
              encoding: 'utf-8'
            });

            if (previewResult.success && previewResult.data) {
              const data = previewResult.data;
              if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
                // 对于对象类型数据（包含多个数据类型），显示第一个数据类型的前10条数据
                const firstDataType = Object.keys(data)[0];
                if (firstDataType && Array.isArray(data[firstDataType])) {
                  setPreviewData(data[firstDataType].slice(0, 10)); // 只预览第一个数据类型的前10条数据
                }
              } else if (Array.isArray(data)) {
                setPreviewData(data.slice(0, 10)); // 直接预览数组数据的前10条
              }
            }
          }
        };
      reader.readAsText(selectedFile);
    } catch (err: any) {
      setError(`文件预览失败: ${err.message}`);
    }
  };

  // 处理导入开始
  const handleImportStart = async () => {
    if (!file) {
      setError('请先选择文件');
      return;
    }

    setIsImporting(true);
    setImportProgress(0);
    setImportMessage('正在准备导入...');
    setImportResult(null);
    setError('');

    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
          const content = event.target?.result;
          if (content) {
            try {
              const result = await onImport(content, format, {
                mode: importMode,
                validate: validateData,
                skipExisting,
                progressCallback: (progress, message) => {
                  setImportProgress(progress);
                  setImportMessage(message || `导入进度: ${progress}%`);
                }
              });

              setImportResult(result);
              setImportMessage('导入完成');
              setImportProgress(100);
              setIsImporting(false); // 修复：导入成功后设置为false
              onImportComplete(result);
            } catch (err: any) {
              setError(`导入失败: ${err.message}`);
              setIsImporting(false);
            }
          } else {
            setError('文件内容为空');
            setIsImporting(false); // 修复：文件内容为空时设置为false
          }
        };

      if (format === 'excel') {
        reader.readAsArrayBuffer(file);
      } else {
        reader.readAsText(file);
      }
    } catch (err: any) {
      setError(`文件读取失败: ${err.message}`);
      setIsImporting(false);
    }
  };

  // 处理取消
  const handleCancel = () => {
    setFile(null);
    setPreviewData([]);
    setImportMode('merge');
    setValidateData(true);
    setSkipExisting(false);
    setIsImporting(false);
    setImportProgress(0);
    setImportMessage('');
    setImportResult(null);
    setError('');
    onClose();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // 渲染导入结果
  const renderImportResult = () => {
    if (!importResult) return null;

    const { success, data, error: resultError } = importResult;

    if (!success) {
      return (
        <div className="mt-4 p-3 bg-red-100 text-red-700 rounded-lg">
          <h4 className="font-medium mb-2">导入失败</h4>
          <p>{resultError?.message || '未知错误'}</p>
        </div>
      );
    }

    return (
      <div className="mt-4 p-3 bg-green-100 text-green-700 rounded-lg">
        <h4 className="font-medium mb-2">导入成功</h4>
        <div className="grid grid-cols-3 gap-4 mb-2">
          <div>
            <span className="text-sm text-gray-600">成功导入:</span>
            <p className="font-bold">{data.imported}</p>
          </div>
          <div>
            <span className="text-sm text-gray-600">跳过:</span>
            <p className="font-bold">{data.skipped}</p>
          </div>
          <div>
            <span className="text-sm text-gray-600">失败:</span>
            <p className="font-bold">{data.failed}</p>
          </div>
        </div>
        {data.details && Object.keys(data.details).length > 0 && (
          <div className="mt-3">
            <h5 className="font-medium text-sm mb-2">详细信息:</h5>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="px-2 py-1 text-left">数据类型</th>
                    <th className="px-2 py-1 text-left">成功</th>
                    <th className="px-2 py-1 text-left">跳过</th>
                    <th className="px-2 py-1 text-left">失败</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(data.details).map(([type, stats]: [string, { imported: number; skipped: number; failed: number; errors?: any[] }]) => (
                    <tr key={type} className="border-b">
                      <td className="px-2 py-1">{type}</td>
                      <td className="px-2 py-1">{stats.imported}</td>
                      <td className="px-2 py-1">{stats.skipped}</td>
                      <td className="px-2 py-1">{stats.failed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* 模态框头部 */}
        <div className="p-4 border-b">
          <h3 className="text-xl font-semibold">导入{format.toUpperCase()}数据</h3>
        </div>

        {/* 模态框内容 */}
        <div className="p-4">
          {/* 文件选择 */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              选择{format.toUpperCase()}文件
            </label>
            <div className="flex items-center space-x-4">
              <input
                ref={fileInputRef}
                type="file"
                accept={format === 'excel' ? '.xlsx,.xls' : `.${format}`}
                onChange={handleFileChange}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {file && (
                <span className="text-sm text-gray-600">
                  {file.name} ({(file.size / 1024).toFixed(2)} KB)
                </span>
              )}
            </div>
          </div>

          {/* 错误信息 */}
          {error && (
            <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg">
              {error}
            </div>
          )}

          {/* 数据预览 */}
          {previewData.length > 0 && (
            <div className="mb-4">
              <h4 className="text-sm font-medium text-gray-700 mb-2">数据预览 (前10条):</h4>
              <div className="overflow-x-auto max-h-60 border border-gray-200 rounded-lg">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      {Object.keys(previewData[0]).map((key) => (
                        <th key={key} className="px-2 py-1 text-left text-gray-600">
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewData.map((item, index) => (
                      <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        {Object.values(item).map((value, colIndex) => (
                          <td key={colIndex} className="px-2 py-1 border-t">
                            {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 导入选项 */}
          <div className="mb-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 导入模式 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                导入模式
              </label>
              <select
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as ImportMode)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="overwrite">覆盖现有数据</option>
                <option value="merge">合并数据（更新现有，添加新数据）</option>
                <option value="upsert">插入新数据（跳过已存在数据）</option>
              </select>
            </div>

            {/* 验证选项 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                数据验证
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="validate"
                  checked={validateData}
                  onChange={(e) => setValidateData(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="validate" className="text-sm text-gray-700">
                  启用数据验证
                </label>
              </div>
            </div>

            {/* 跳过现有数据 */}
            <div className="md:col-span-2">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="skipExisting"
                  checked={skipExisting}
                  onChange={(e) => setSkipExisting(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="skipExisting" className="text-sm text-gray-700">
                  跳过已存在的数据（仅在Upsert模式下有效）
                </label>
              </div>
            </div>
          </div>

          {/* 导入进度 */}
          {isImporting && (
            <div className="mb-4">
              <div className="text-sm font-medium text-gray-700 mb-1">
                {importMessage}
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2.5">
                <div
                  className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                  style={{ width: `${importProgress}%` }}
                ></div>
              </div>
              <div className="text-right text-sm text-gray-600 mt-1">
                {importProgress}%
              </div>
            </div>
          )}

          {/* 导入结果 */}
          {importResult && renderImportResult()}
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
            onClick={handleImportStart}
            disabled={!file || isImporting}
            className={`px-4 py-2 rounded-lg transition-colors ${
              isImporting || !file
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isImporting ? '导入中...' : '开始导入'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImportModal;
