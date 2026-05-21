import { create } from 'zustand';
import { Account, Transaction, Asset } from '../types';
import { useFinances } from '../../hooks';
import { getData, saveData } from '../../services/storageService';

interface FinanceState {
  accounts: Account[];
  transactions: Transaction[];
  assets: Asset[];

  addAccount: (account: Account) => void;
  updateAccount: (account: Account) => void;
  deleteAccount: (id: string) => void;

  addTransaction: (transaction: Transaction) => void;
  updateTransaction: (transaction: Transaction) => void;
  deleteTransaction: (id: string) => void;

  addAsset: (asset: Asset) => void;
  updateAsset: (asset: Asset) => void;
  deleteAsset: (id: string) => void;

  initializeData: () => Promise<void>;

  // 重置数据
  resetAllData: () => Promise<void>;
}

export const useFinanceStore = create<FinanceState>()(
  (set, get) => ({
      // 初始状态
      accounts: [],
      transactions: [],
      assets: [],

      // 账户相关操作
      addAccount: (account) => {
        set((state) => {
          const updatedAccounts = [...state.accounts, account];
          saveData('financialAccounts', updatedAccounts);
          return { accounts: updatedAccounts };
        });
      },

      updateAccount: (account) => {
        set((state) => {
          const updatedAccounts = state.accounts.map((a) => (a.id === account.id ? account : a));
          saveData('financialAccounts', updatedAccounts);
          return { accounts: updatedAccounts };
        });
      },

      deleteAccount: (id) => {
        set((state) => {
          const updatedAccounts = state.accounts.filter((a) => a.id !== id);
          const updatedTransactions = state.transactions.filter((t) => t.accountId !== id);

          saveData('financialAccounts', updatedAccounts);
          saveData('financialTransactions', updatedTransactions);

          return {
            accounts: updatedAccounts,
            transactions: updatedTransactions,
          };
        });
      },

      // 交易相关操作
      addTransaction: (transaction) => {
        set((state) => {
          const updatedTransactions = [...state.transactions, transaction];
          saveData('financialTransactions', updatedTransactions);

          // 更新账户余额
          const updatedAccounts = updateAccountBalance(state.accounts, updatedTransactions, transaction.accountId);
          saveData('financialAccounts', updatedAccounts);

          return {
            transactions: updatedTransactions,
            accounts: updatedAccounts,
          };
        });
      },

      updateTransaction: (transaction) => {
        set((state) => {
          // 找到旧交易记录，用于更新账户余额
          const oldTransaction = state.transactions.find((t) => t.id === transaction.id);

          // 更新交易记录
          const updatedTransactions = state.transactions.map((t) => (t.id === transaction.id ? transaction : t));
          saveData('financialTransactions', updatedTransactions);

          // 更新账户余额
          let accountsToUpdate = [...state.accounts];
          if (oldTransaction) {
            accountsToUpdate = updateAccountBalance(accountsToUpdate, updatedTransactions, oldTransaction.accountId);
          }
          accountsToUpdate = updateAccountBalance(accountsToUpdate, updatedTransactions, transaction.accountId);
          saveData('financialAccounts', accountsToUpdate);

          return {
            transactions: updatedTransactions,
            accounts: accountsToUpdate,
          };
        });
      },

      deleteTransaction: (id) => {
        set((state) => {
          // 找到要删除的交易记录，用于更新账户余额
          const transactionToDelete = state.transactions.find((t) => t.id === id);
          if (!transactionToDelete) return state;

          // 删除交易记录
          const updatedTransactions = state.transactions.filter((t) => t.id !== id);
          saveData('financialTransactions', updatedTransactions);

          // 更新账户余额
          const updatedAccounts = updateAccountBalance(
            state.accounts,
            updatedTransactions,
            transactionToDelete.accountId
          );
          saveData('financialAccounts', updatedAccounts);

          return {
            transactions: updatedTransactions,
            accounts: updatedAccounts,
          };
        });
      },

      // 资产相关操作
      addAsset: (asset) => {
        set((state) => {
          const updatedAssets = [...state.assets, asset];
          saveData('assets', updatedAssets);
          return { assets: updatedAssets };
        });
      },

      updateAsset: (asset) => {
        set((state) => {
          const updatedAssets = state.assets.map((a) => (a.id === asset.id ? asset : a));
          saveData('assets', updatedAssets);
          return { assets: updatedAssets };
        });
      },

      deleteAsset: (id) => {
        set((state) => {
          const updatedAssets = state.assets.filter((a) => a.id !== id);
          saveData('assets', updatedAssets);
          return { assets: updatedAssets };
        });
      },

      // 初始化数据
      initializeData: async () => {
        const savedAccounts = await getData<Account[]>('financialAccounts', []);
        const savedTransactions = await getData<Transaction[]>('financialTransactions', []);
        const savedAssets = await getData<Asset[]>('assets', []);

        // 确保账户余额是最新的
        const updatedAccounts = savedTransactions.reduce((acc, transaction) => {
          return updateAccountBalance(acc, savedTransactions, transaction.accountId);
        }, savedAccounts);

        saveData('financialAccounts', updatedAccounts);

        set({
          accounts: updatedAccounts,
          transactions: savedTransactions,
          assets: savedAssets,
        });
      },

      // 重置所有数据
      resetAllData: async () => {
        await saveData('financialAccounts', []);
        await saveData('financialTransactions', []);
        await saveData('assets', []);

        set({
          accounts: [],
          transactions: [],
          assets: [],
        });
      },
    })
);

// 辅助函数：更新账户余额
const updateAccountBalance = (accounts: Account[], transactions: Transaction[], accountId: string): Account[] => {
  const account = accounts.find((a) => a.id === accountId);
  if (!account) return accounts;

  const accountTransactions = transactions.filter((t) => t.accountId === accountId);
  const balance = accountTransactions.reduce((sum, t) => {
    if (t.nature === 'income') {
      return sum + t.amount;
    } else {
      return sum - t.amount;
    }
  }, 0);

  return accounts.map((a) => (a.id === accountId ? { ...a, balance, lastUpdated: Date.now() } : a));
};
