import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

export type TxType = 'income' | 'expense';

export type Transaction = {
  id: string;
  type: TxType;
  amount: number; // VND
  category: string;
  note: string;
  date: string; // ISO
};

export const CATEGORIES: Record<TxType, string[]> = {
  income: ['Lương', 'Thưởng', 'Bán hàng', 'Đầu tư', 'Khác'],
  expense: ['Ăn uống', 'Đi lại', 'Nhà ở', 'Mua sắm', 'Học tập', 'Giải trí', 'Sức khỏe', 'Khác'],
};

const STORAGE_KEY = 'cashflow.transactions.v1';

export function formatVND(n: number): string {
  return Math.round(n).toLocaleString('vi-VN') + ' ₫';
}

export function isSameMonth(iso: string, ref: Date): boolean {
  const d = new Date(iso);
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth();
}

export function useTransactions() {
  const [items, setItems] = useState<Transaction[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setItems(JSON.parse(raw) as Transaction[]);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const persist = useCallback((next: Transaction[]) => {
    setItems(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const add = useCallback(
    (tx: Omit<Transaction, 'id' | 'date'>) => {
      const full: Transaction = {
        ...tx,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        date: new Date().toISOString(),
      };
      persist([full, ...items]);
    },
    [items, persist],
  );

  const remove = useCallback(
    (id: string) => persist(items.filter((t) => t.id !== id)),
    [items, persist],
  );

  return { items, loaded, add, remove };
}
