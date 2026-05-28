import React, { useState, useRef, useCallback } from 'react';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

// ─── 数据分类标签映射 ──────────────────────────────────────
const CATEGORY_LABELS: Record<string, string> = {
  'sop-tasks': '任务',
  'tasks': '任务(旧)',
  'sop-calendar-events': '日历事件',
  'calendar_events': '日历事件(旧)',
  'calendar_tasks': '日历任务(旧)',
  'sop-pomodoro-sessions': '番茄钟记录',
  'sop-pomodoro-settings': '番茄钟设置',
  'sop-pomodoro-stats': '番茄钟统计',
  'pomodoro_detailed_analytics': '番茄钟分析',
  'sessions': '番茄钟(旧)',
  'records': '情绪记录',
  'sop-emotion-records': '情绪记录(旧)',
  'diaryEntries': '日记',
  'sop-journal': '日记(旧)',
  'habits': '习惯',
  'dailyHabits': '每日习惯',
  'weeklyHabitOverviews': '周习惯概览',
  'monthlyHabitDashboards': '月习惯面板',
  'habitGoals': '习惯目标',
  'habitDefinitions': '习惯定义',
  'excuseSolutions': '借口对策',
  'rewards': '奖励',
  'financialAccounts': '财务账户',
  'financialTransactions': '财务交易',
  'assets': '资产',
  'fitnessProfile': '健身档案',
  'weightRecords': '体重记录',
  'workoutPlans': '训练计划',
  'workoutLogs': '训练日志',
  'mealLogs': '饮食记录',
  'recipes': '食谱',
  'mealPlans': '饮食计划',
  'readingBooks': '阅读书籍',
  'learningTasks': '学习任务',
  'learningResources': '学习资源',
  'workersTasks': '工作事项',
  'wishlistItems': '心愿单',
  'sop-wishlist-items': '心愿单(旧)',
  'happyActivities': '开心事',
  'settingItems': '设置项',
  'sop-setting-items': '设置项(旧)',
  'creativeIdeas': '创意想法',
  'creativeProjects': '创意项目',
  'sop-creativeinspiration': '创意灵感(旧)',
  'sop-readingmanagement': '阅读管理(旧)',
  'sop-lifemap': '人生地图(旧)',
  'sop-socialnetwork': '社交网络(旧)',
  'socialContacts': '社交联系人',
  'socialGroups': '社交分组',
  'socialMessages': '社交消息',
  'connections': '社交连接(旧)',
  'milestones': '里程碑',
  'letters': '未来信件',
  'inBoxItems': '收件箱',
  'historicalPeople': '历史人物',
  'historicalEvents': '历史事件',
  'historicalDocuments': '历史文献',
  'ai_conversation_history': 'AI对话历史',
  'sop-unified-data': '统一数据',
};

// 需要排除的系统/临时 key
const EXCLUDED_KEYS = new Set([
  'sop-session',
  'dataMigrated',
  'lifeos-canvas-layout',
  'lifeos-canvas-version',
]);

type Tab = 'export' | 'import';

const DataManagementPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [tab, setTab] = useState<Tab>('export');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [dataOverview, setDataOverview] = useState<Record<string, number> | null>(null);
  const [importResult, setImportResult] = useState<{ success: boolean; message: string; count: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // ─── 扫描当前数据 ─────────────────────────────────────
  const scanData = useCallback((): Record<string, number> => {
    const overview: Record<string, number> = {};
    const prefix = getUserPrefix();
    for (let i = 0; i < localStorage.length; i++) {
      const rawKey = localStorage.key(i);
      if (!rawKey) continue;
      if (prefix) {
        if (!rawKey.startsWith(prefix)) continue;
        const key = rawKey.substring(prefix.length);
        if (EXCLUDED_KEYS.has(key)) continue;
        try {
          const val = JSON.parse(localStorage.getItem(rawKey) || '');
          if (Array.isArray(val)) {
            if (val.length > 0) overview[key] = val.length;
          } else if (typeof val === 'object' && val !== null) {
            overview[key] = Object.keys(val).length;
          }
        } catch { /* skip */ }
      } else {
        if (EXCLUDED_KEYS.has(rawKey)) continue;
        try {
          const val = JSON.parse(localStorage.getItem(rawKey) || '');
          if (Array.isArray(val)) {
            if (val.length > 0) overview[rawKey] = val.length;
          } else if (typeof val === 'object' && val !== null) {
            overview[rawKey] = Object.keys(val).length;
          }
        } catch { /* skip */ }
      }
    }
    return overview;
  }, []);

  // ─── 获取用户前缀 ─────────────────────────────────────
  const getUserPrefix = (): string => {
    try {
      const s = localStorage.getItem('sop-session');
      if (s) {
        const uid = JSON.parse(s)?.userId;
        if (uid) return `user-${uid}-`;
      }
    } catch { /* ignore */ }
    return '';
  };

  // ─── 导出全部数据 ─────────────────────────────────────
  const handleExport = useCallback(async () => {
    setBusy(true);
    setProgress(0);
    setMessage('正在扫描数据...');
    setError('');

    try {
      const prefix = getUserPrefix();
      const allData: Record<string, any> = {};
      let total = 0;
      const keys: string[] = [];

      // 收集所有 key
      for (let i = 0; i < localStorage.length; i++) {
        const rawKey = localStorage.key(i);
        if (!rawKey) continue;
        if (prefix) {
          if (!rawKey.startsWith(prefix)) continue;
          const key = rawKey.substring(prefix.length);
          if (EXCLUDED_KEYS.has(key)) continue;
          keys.push(key);
        } else {
          if (EXCLUDED_KEYS.has(rawKey)) continue;
          keys.push(rawKey);
        }
      }

      // 逐步导出，模拟进度
      for (let idx = 0; idx < keys.length; idx++) {
        const key = keys[idx];
        const rawKey = prefix ? `${prefix}${key}` : key;
        try {
          const val = localStorage.getItem(rawKey);
          if (val !== null) {
            allData[key] = JSON.parse(val);
            total++;
          }
        } catch { /* skip broken entries */ }
        setProgress(Math.round(((idx + 1) / keys.length) * 90));
      }

      const exportPayload = {
        _meta: {
          version: '2.0',
          exportTime: new Date().toISOString(),
          source: 'LifeOS',
          totalKeys: total,
        },
        data: allData,
      };

      // 下载
      const json = JSON.stringify(exportPayload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LifeOS_全量备份_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setProgress(100);
      setMessage(`导出完成: ${total} 个数据项`);
    } catch (err: any) {
      setError(`导出失败: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }, []);

  // ─── 导入数据 ─────────────────────────────────────
  const handleImport = useCallback(async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) { setError('请先选择文件'); return; }

    setBusy(true);
    setProgress(0);
    setMessage('正在读取文件...');
    setError('');
    setImportResult(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      // 支持两种格式: { _meta, data } 或直接 { key: value }
      const dataToImport: Record<string, any> = parsed.data || parsed;
      const keys = Object.keys(dataToImport);
      const prefix = getUserPrefix();
      let imported = 0;

      for (let idx = 0; idx < keys.length; idx++) {
        const key = keys[idx];
        if (EXCLUDED_KEYS.has(key)) continue;
        const rawKey = prefix ? `${prefix}${key}` : key;
        try {
          localStorage.setItem(rawKey, JSON.stringify(dataToImport[key]));
          imported++;
        } catch (e) {
          console.warn(`导入 key 失败: ${key}`, e);
        }
        setProgress(Math.round(((idx + 1) / keys.length) * 90));
      }

      setProgress(100);
      setMessage('导入完成');
      setImportResult({ success: true, message: `成功导入 ${imported} 个数据项`, count: imported });
    } catch (err: any) {
      setError(`导入失败: ${err.message}`);
      setImportResult({ success: false, message: err.message, count: 0 });
    } finally {
      setBusy(false);
    }
  }, []);

  // ─── 扫描按钮 ─────────────────────────────────────
  const handleScan = useCallback(() => {
    const overview = scanData();
    setDataOverview(overview);
  }, [scanData]);

  const totalRecords = dataOverview ? Object.values(dataOverview).reduce((a, b) => a + b, 0) : 0;

  // ─── 样式辅助 ─────────────────────────────────────
  const overlay: React.CSSProperties = {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200,
  };
  const panel: React.CSSProperties = {
    background: '#fff', borderRadius: 16, width: 520, maxHeight: '80vh',
    overflow: 'auto', boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
    fontFamily: typography.fontFamily,
  };
  const btnBase: React.CSSProperties = {
    padding: '8px 20px', borderRadius: 10, border: 'none', cursor: 'pointer',
    fontSize: 14, fontWeight: 600, fontFamily: typography.fontFamily,
  };
  const btnPrimary: React.CSSProperties = {
    ...btnBase, background: colors.pillPurple, color: '#fff',
    opacity: busy ? 0.6 : 1, pointerEvents: busy ? 'none' : 'auto',
  };
  const btnGhost: React.CSSProperties = {
    ...btnBase, background: 'transparent', color: '#666', border: `1px solid #ddd`,
  };
  const tabStyle = (active: boolean): React.CSSProperties => ({
    flex: 1, padding: '10px 0', textAlign: 'center', cursor: 'pointer',
    fontWeight: active ? 700 : 500, fontSize: 14,
    color: active ? colors.pillPurple : '#999',
    borderBottom: active ? `2px solid ${colors.pillPurple}` : '2px solid transparent',
    fontFamily: typography.fontFamily, background: 'none', border: 'none',
  });

  return (
    <div style={overlay} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={panel}>
        {/* Header */}
        <div style={{ padding: '20px 24px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: 18, color: '#1a1a2e' }}>数据管理</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#999' }}>x</button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', margin: '16px 24px 0', borderBottom: '1px solid #eee' }}>
          <button style={tabStyle(tab === 'export')} onClick={() => setTab('export')}>导出数据</button>
          <button style={tabStyle(tab === 'import')} onClick={() => setTab('import')}>导入数据</button>
        </div>

        <div style={{ padding: '20px 24px' }}>
          {/* ─── 导出 Tab ─── */}
          {tab === 'export' && (
            <>
              <p style={{ color: '#666', fontSize: 13, margin: '0 0 16px' }}>
                导出所有数据为 JSON 文件，包含任务、日记、习惯、财务、健身等全部模块数据。
              </p>

              <button onClick={handleScan} style={{ ...btnGhost, marginBottom: 12, fontSize: 13 }}>
                {dataOverview ? '刷新数据概览' : '查看当前数据概览'}
              </button>

              {dataOverview && (
                <div style={{ marginBottom: 16, padding: 12, background: '#f7f5ff', borderRadius: 10, maxHeight: 200, overflow: 'auto' }}>
                  <div style={{ fontSize: 12, color: colors.pillPurple, fontWeight: 700, marginBottom: 8 }}>
                    共 {Object.keys(dataOverview).length} 类数据，{totalRecords} 条记录
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                    {Object.entries(dataOverview)
                      .sort((a, b) => b[1] - a[1])
                      .map(([key, count]) => (
                        <div key={key} style={{ fontSize: 12, color: '#555', display: 'flex', justifyContent: 'space-between' }}>
                          <span>{CATEGORY_LABELS[key] || key}</span>
                          <span style={{ color: '#999' }}>{count}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {error && <div style={{ padding: 10, background: '#fee', color: '#c33', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>{error}</div>}
              {message && !error && <div style={{ padding: 10, background: '#f0fdf4', color: '#166534', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>{message}</div>}

              {busy && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ height: 4, background: '#eee', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${progress}%`, background: colors.pillPurple, borderRadius: 2, transition: 'width 0.3s' }} />
                  </div>
                  <div style={{ textAlign: 'right', fontSize: 11, color: '#999', marginTop: 4 }}>{progress}%</div>
                </div>
              )}

              <button onClick={handleExport} style={btnPrimary}>
                {busy ? '导出中...' : '导出全部数据'}
              </button>
            </>
          )}

          {/* ─── 导入 Tab ─── */}
          {tab === 'import' && (
            <>
              <p style={{ color: '#666', fontSize: 13, margin: '0 0 16px' }}>
                从之前导出的 JSON 文件恢复数据。<strong style={{ color: '#c33' }}>注意：导入会覆盖同名的现有数据。</strong>
              </p>

              <div style={{ marginBottom: 16 }}>
                <label style={{
                  display: 'block', padding: '24px', border: '2px dashed #ddd', borderRadius: 12,
                  textAlign: 'center', cursor: 'pointer', color: '#999', fontSize: 14,
                  transition: 'border-color 0.2s',
                }}>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".json"
                    style={{ display: 'none' }}
                    onChange={() => { setError(''); setImportResult(null); }}
                  />
                  {fileRef.current?.files?.[0]
                    ? <span style={{ color: '#333' }}>{fileRef.current.files[0].name} ({(fileRef.current.files[0].size / 1024).toFixed(1)} KB)</span>
                    : '点击选择 JSON 备份文件'
                  }
                </label>
              </div>

              {error && <div style={{ padding: 10, background: '#fee', color: '#c33', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>{error}</div>}

              {importResult && (
                <div style={{
                  padding: 12, borderRadius: 8, fontSize: 13, marginBottom: 12,
                  background: importResult.success ? '#f0fdf4' : '#fee',
                  color: importResult.success ? '#166534' : '#c33',
                }}>
                  {importResult.message}
                </div>
              )}

              {busy && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ height: 4, background: '#eee', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${progress}%`, background: colors.pillPurple, borderRadius: 2, transition: 'width 0.3s' }} />
                  </div>
                  <div style={{ textAlign: 'right', fontSize: 11, color: '#999', marginTop: 4 }}>{progress}%</div>
                </div>
              )}

              <button onClick={handleImport} style={btnPrimary}>
                {busy ? '导入中...' : '开始导入'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default DataManagementPanel;
