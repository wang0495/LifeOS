import React, { useState, useEffect } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Tag, Btn, Input, Select, Stat, Tabs, FormBox, Empty } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

const ff = { fontFamily: typography.fontFamily };

interface WorkoutLog { id: string; type: string; duration: number; calories: number; note: string; date: string; }
interface WeightRecord { id: string; weight: number; date: string; }

const TYPES = ['跑步', '游泳', '骑行', '力量', '瑜伽', '篮球', '足球', '跳绳', '其他'];
const emptyWorkout = { type: '跑步', duration: 30, calories: 200, note: '' };
const emptyWeight = { weight: 60 };

const loadLogs = () => getLocalStorageItem<WorkoutLog[]>('workoutLogs', []);
const loadWeights = () => getLocalStorageItem<WeightRecord[]>('weightRecords', []);
const saveLogsToStorage = (items: WorkoutLog[]) => setLocalStorageItem('workoutLogs', items);
const saveWeightsToStorage = (items: WeightRecord[]) => setLocalStorageItem('weightRecords', items);

const FitnessCenterPage: React.FC = () => {
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [weights, setWeights] = useState<WeightRecord[]>([]);
  const [tab, setTab] = useState<'log' | 'weight'>('log');
  const [showWorkoutForm, setShowWorkoutForm] = useState(false);
  const [showWeightForm, setShowWeightForm] = useState(false);
  const [workoutForm, setWorkoutForm] = useState(emptyWorkout);
  const [weightForm, setWeightForm] = useState(emptyWeight);

  useEffect(() => { setLogs(loadLogs()); setWeights(loadWeights()); }, []);

  const saveL = (u: WorkoutLog[]) => { setLogs(u); saveLogsToStorage(u); };
  const saveW = (u: WeightRecord[]) => { setWeights(u); saveWeightsToStorage(u); };

  const addWorkout = () => {
    saveL([{ ...workoutForm, id: Date.now().toString(), date: new Date().toISOString().slice(0, 10) }, ...logs]);
    setWorkoutForm(emptyWorkout); setShowWorkoutForm(false);
  };
  const addWeight = () => {
    saveW([{ ...weightForm, id: Date.now().toString(), date: new Date().toISOString().slice(0, 10) }, ...weights]);
    setWeightForm(emptyWeight); setShowWeightForm(false);
  };

  const totalCal = logs.reduce((s, l) => s + l.calories, 0);
  const totalMin = logs.reduce((s, l) => s + l.duration, 0);

  return (
    <PageShell subtitle={`${logs.length} 次训练 · ${totalMin} 分钟`}
      actions={<div style={{ display: 'flex', gap: 4 }}><Btn size="sm" variant="secondary" onClick={() => setShowWeightForm(!showWeightForm)}>{showWeightForm ? '取消' : '体重'}</Btn><Btn size="sm" onClick={() => setShowWorkoutForm(!showWorkoutForm)}>{showWorkoutForm ? '取消' : '+ 记录'}</Btn></div>}>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 32, padding: '8px 0 12px' }}>
        <Stat value={totalCal} label="千卡" color={colors.pillOrange} />
        <Stat value={totalMin} label="分钟" color={colors.pillBlue} />
        <Stat value={logs.length} label="次数" color={colors.accent} />
        {weights[0] && <Stat value={`${weights[0].weight}kg`} label="体重" color={colors.pillGreen} />}
      </div>
      <Tabs items={[{ key: 'log', label: '训练记录' }, { key: 'weight', label: '体重' }]} active={tab} onChange={k => setTab(k as 'log' | 'weight')} />
      {tab === 'log' && showWorkoutForm && (
        <FormBox>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <Select value={workoutForm.type} onChange={v => setWorkoutForm({ ...workoutForm, type: v })} options={TYPES.map(t => ({ value: t, label: t }))} />
            <Input type="number" value={workoutForm.duration} onChange={v => setWorkoutForm({ ...workoutForm, duration: Number(v) })} placeholder="分钟" style={{ width: 70 }} />
            <Input type="number" value={workoutForm.calories} onChange={v => setWorkoutForm({ ...workoutForm, calories: Number(v) })} placeholder="千卡" style={{ width: 70 }} />
            <Input value={workoutForm.note} onChange={v => setWorkoutForm({ ...workoutForm, note: v })} placeholder="备注" style={{ flex: 1 }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Btn size="sm" onClick={addWorkout}>添加</Btn></div>
        </FormBox>
      )}
      {tab === 'weight' && showWeightForm && (
        <FormBox>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Input type="number" value={weightForm.weight} onChange={v => setWeightForm({ weight: Number(v) })} placeholder="体重 (kg)" style={{ width: 100 }} />
            <Btn size="sm" onClick={addWeight}>保存</Btn>
          </div>
        </FormBox>
      )}
      {tab === 'log' && (logs.length === 0 ? <Empty text="还没有训练记录" /> : logs.slice(0, 30).map(log => (
        <Row key={log.id}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 500, color: colors.textPrimary, ...ff }}>{log.type}</span>
              <Tag label={`${log.duration}min`} color={colors.pillOrange} />
              <Tag label={`${log.calories}kcal`} color={colors.pillGreen} />
            </div>
            <span style={{ fontSize: 11, color: colors.textMuted, ...ff }}>{log.date}{log.note ? ` · ${log.note}` : ''}</span>
          </div>
          <Btn variant="danger" size="sm" onClick={() => saveL(logs.filter(l => l.id !== log.id))}>×</Btn>
        </Row>
      )))}
      {tab === 'weight' && (weights.length === 0 ? <Empty text="还没有体重记录" /> : weights.slice(0, 20).map(w => (
        <Row key={w.id}>
          <span style={{ fontSize: 14, fontWeight: 500, color: colors.textPrimary, ...ff }}>{w.weight} kg</span>
          <span style={{ fontSize: 12, color: colors.textMuted, ...ff, flex: 1, marginLeft: 12 }}>{w.date}</span>
          <Btn variant="danger" size="sm" onClick={() => saveW(weights.filter(x => x.id !== w.id))}>×</Btn>
        </Row>
      )))}
    </PageShell>
  );
};
export default FitnessCenterPage;
