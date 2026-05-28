import React, { useState, useEffect } from 'react';
import { PageShell } from '../components/PageShell';
import { Row, Tag, Btn, Input, Select, Stat, Tabs, FormBox, Empty } from '../components/Primitives';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { getLocalStorageItem, setLocalStorageItem } from '../../services/storageService';

const ff = { fontFamily: typography.fontFamily };

interface Account { id: string; name: string; type: string; balance: number; }
interface Transaction { id: string; type: 'income' | 'expense'; category: string; amount: number; description: string; date: string; }

const INCOME_CATS = ['工资', '兼职', '奖金', '投资', '红包', '其他'];
const EXPENSE_CATS = ['餐饮', '交通', '购物', '娱乐', '学习', '生活', '医疗', '社交', '其他'];

const loadAccounts = () => getLocalStorageItem<Account[]>('financialAccounts', []);
const loadTransactions = () => getLocalStorageItem<Transaction[]>('financialTransactions', []);
const saveAccountsToStorage = (items: Account[]) => setLocalStorageItem('financialAccounts', items);
const saveTransactionsToStorage = (items: Transaction[]) => setLocalStorageItem('financialTransactions', items);

const FinanceHubPage: React.FC = () => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [tab, setTab] = useState<'overview' | 'tx' | 'accounts'>('overview');
  const [showTxForm, setShowTxForm] = useState(false);
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txCat, setTxCat] = useState('餐饮');
  const [txAmount, setTxAmount] = useState('');
  const [txDesc, setTxDesc] = useState('');

  useEffect(() => { setAccounts(loadAccounts()); setTransactions(loadTransactions()); }, []);

  const saveAcc = (u: Account[]) => { setAccounts(u); saveAccountsToStorage(u); };
  const saveTx = (u: Transaction[]) => { setTransactions(u); saveTransactionsToStorage(u); };

  const addTx = () => {
    if (!txAmount) return;
    saveTx([{ id: Date.now().toString(), type: txType, category: txCat, amount: Number(txAmount), description: txDesc, date: new Date().toISOString().slice(0, 10) }, ...transactions]);
    setTxAmount(''); setTxDesc(''); setShowTxForm(false);
  };

  const totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);

  const expenseByCat: Record<string, number> = {};
  transactions.filter(t => t.type === 'expense').forEach(t => { expenseByCat[t.category] = (expenseByCat[t.category] || 0) + t.amount; });
  const topCats = Object.entries(expenseByCat).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxCat = topCats[0]?.[1] || 1;

  const subtitle = '资产 ' + totalBalance.toLocaleString() + ' · 收入 ' + totalIncome.toLocaleString() + ' · 支出 ' + totalExpense.toLocaleString();

  return (
    <PageShell subtitle={subtitle}
      actions={<Btn size="sm" onClick={() => setShowTxForm(!showTxForm)}>{showTxForm ? '取消' : '+ 记账'}</Btn>}>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 24, padding: '6px 0 10px' }}>
        <Stat value={'¥' + totalIncome.toLocaleString()} label="收入" color={colors.pillGreen} />
        <Stat value={'¥' + totalExpense.toLocaleString()} label="支出" color={colors.pillRed} />
        <Stat value={'¥' + totalBalance.toLocaleString()} label="净资产" color={colors.accent} />
      </div>

      <Tabs items={[{ key: 'overview', label: '概览' }, { key: 'tx', label: '明细' }, { key: 'accounts', label: '账户' }]} active={tab} onChange={k => setTab(k as any)} />

      {showTxForm && (
        <FormBox>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex' }}>
              <span onClick={() => { setTxType('expense'); setTxCat('餐饮'); }} style={{ padding: '4px 10px', borderRadius: '8px 0 0 8px', fontSize: 12, cursor: 'pointer', ...ff, background: txType === 'expense' ? colors.pillRed : colors.inputBg, color: txType === 'expense' ? '#fff' : colors.textSecondary }}>支出</span>
              <span onClick={() => { setTxType('income'); setTxCat('工资'); }} style={{ padding: '4px 10px', borderRadius: '0 8px 8px 0', fontSize: 12, cursor: 'pointer', ...ff, background: txType === 'income' ? colors.pillGreen : colors.inputBg, color: txType === 'income' ? '#fff' : colors.textSecondary }}>收入</span>
            </div>
            <Select value={txCat} onChange={setTxCat} options={(txType === 'income' ? INCOME_CATS : EXPENSE_CATS).map(c => ({ value: c, label: c }))} />
            <Input type="number" value={txAmount} onChange={setTxAmount} placeholder="金额" style={{ width: 80 }} />
            <Input value={txDesc} onChange={setTxDesc} placeholder="备注" style={{ flex: 1, minWidth: 80 }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Btn size="sm" onClick={addTx}>记一笔</Btn></div>
        </FormBox>
      )}

      {tab === 'overview' && topCats.length > 0 && (
        <div>
          <div style={{ fontSize: 12, color: colors.textMuted, ...ff, marginBottom: 8 }}>支出分布</div>
          {topCats.map(([cat, amount]) => (
            <div key={cat} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span style={{ fontSize: 13, ...ff, color: colors.textPrimary, width: 48 }}>{cat}</span>
              <div style={{ flex: 1, height: 6, borderRadius: 3, background: 'rgba(0,0,0,0.04)', overflow: 'hidden' }}>
                <div style={{ height: '100%', borderRadius: 3, background: colors.pillRed, width: (amount / maxCat * 100) + '%', transition: 'width 0.3s' }} />
              </div>
              <span style={{ fontSize: 12, ...ff, color: colors.textMuted, width: 56, textAlign: 'right' }}>¥{amount.toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'tx' && (transactions.length === 0 ? <Empty text="暂无交易记录" /> : transactions.slice(0, 30).map(tx => (
        <Row key={tx.id}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Tag label={tx.category} color={tx.type === 'income' ? colors.pillGreen : colors.pillRed} />
              {tx.description && <span style={{ fontSize: 12, color: colors.textSecondary, ...ff }}>{tx.description}</span>}
            </div>
            <span style={{ fontSize: 11, color: colors.textMuted, ...ff }}>{tx.date}</span>
          </div>
          <span style={{ fontSize: 14, fontWeight: 600, ...ff, color: tx.type === 'income' ? colors.pillGreen : colors.pillRed, flexShrink: 0 }}>
            {tx.type === 'income' ? '+' : '-'}¥{tx.amount.toLocaleString()}
          </span>
          <Btn variant="danger" size="sm" onClick={() => saveTx(transactions.filter(t => t.id !== tx.id))}>x</Btn>
        </Row>
      )))}

      {tab === 'accounts' && (accounts.length === 0 ? <Empty text="暂无账户" /> : accounts.map(a => (
        <Row key={a.id}>
          <div>
            <span style={{ fontSize: 14, fontWeight: 500, color: colors.textPrimary, ...ff }}>{a.name}</span>
            <span style={{ fontSize: 12, color: colors.textMuted, ...ff, marginLeft: 8 }}>{a.type}</span>
          </div>
          <span style={{ fontSize: 14, fontWeight: 600, ...ff, color: a.balance >= 0 ? colors.pillGreen : colors.pillRed, flexShrink: 0 }}>¥{a.balance.toLocaleString()}</span>
          <Btn variant="danger" size="sm" onClick={() => saveAcc(accounts.filter(x => x.id !== a.id))}>x</Btn>
        </Row>
      )))}
    </PageShell>
  );
};
export default FinanceHubPage;
