import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import {
  CATEGORIES,
  Transaction,
  TxType,
  formatVND,
  isSameMonth,
  useTransactions,
} from './src/transactions';

const GREEN = '#1a7f4b';
const RED = '#c0392b';

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <CashflowScreen />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function CashflowScreen() {
  const { items, loaded, add, remove } = useTransactions();
  const [showForm, setShowForm] = useState(false);

  const now = new Date();
  const stats = useMemo(() => {
    let balance = 0;
    let monthIncome = 0;
    let monthExpense = 0;
    const byCategory: Record<string, number> = {};
    for (const t of items) {
      balance += t.type === 'income' ? t.amount : -t.amount;
      if (isSameMonth(t.date, now)) {
        if (t.type === 'income') monthIncome += t.amount;
        else {
          monthExpense += t.amount;
          byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amount;
        }
      }
    }
    const topCategories = Object.entries(byCategory)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    return { balance, monthIncome, monthExpense, topCategories };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const confirmDelete = (t: Transaction) => {
    const doDelete = () => remove(t.id);
    if (Platform.OS === 'web') {
      // Alert with buttons is not supported on web
      if (globalThis.confirm?.('Xóa giao dịch này?')) doDelete();
      return;
    }
    Alert.alert('Xóa giao dịch', `${t.category} · ${formatVND(t.amount)}`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: doDelete },
    ]);
  };

  const header = (
    <View>
      <Text style={styles.title}>Trợ lý dòng tiền</Text>

      <View style={styles.card}>
        <Text style={styles.muted}>Số dư hiện tại</Text>
        <Text style={[styles.balance, { color: stats.balance < 0 ? RED : '#111' }]}>
          {formatVND(stats.balance)}
        </Text>
        <View style={styles.row}>
          <View style={styles.flex1}>
            <Text style={styles.muted}>Thu tháng {now.getMonth() + 1}</Text>
            <Text style={[styles.stat, { color: GREEN }]}>+{formatVND(stats.monthIncome)}</Text>
          </View>
          <View style={styles.flex1}>
            <Text style={styles.muted}>Chi tháng {now.getMonth() + 1}</Text>
            <Text style={[styles.stat, { color: RED }]}>-{formatVND(stats.monthExpense)}</Text>
          </View>
        </View>
        <Text style={styles.net}>
          Dòng tiền ròng tháng này:{' '}
          <Text style={{ color: stats.monthIncome - stats.monthExpense >= 0 ? GREEN : RED }}>
            {formatVND(stats.monthIncome - stats.monthExpense)}
          </Text>
        </Text>
      </View>

      {stats.topCategories.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Chi nhiều nhất tháng này</Text>
          {stats.topCategories.map(([cat, amt]) => (
            <View key={cat} style={styles.barRow}>
              <Text style={styles.barLabel}>{cat}</Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.max(4, (amt / stats.monthExpense) * 100)}%` },
                  ]}
                />
              </View>
              <Text style={styles.barValue}>{formatVND(amt)}</Text>
            </View>
          ))}
        </View>
      )}

      {showForm ? (
        <AddForm
          onCancel={() => setShowForm(false)}
          onSave={(tx) => {
            add(tx);
            setShowForm(false);
          }}
        />
      ) : (
        <Pressable style={styles.primaryBtn} onPress={() => setShowForm(true)}>
          <Text style={styles.primaryBtnText}>+ Thêm giao dịch</Text>
        </Pressable>
      )}

      <Text style={styles.sectionTitle}>Lịch sử giao dịch</Text>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex1}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <FlatList
        data={items}
        keyExtractor={(t) => t.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={styles.empty}>
            {loaded ? 'Chưa có giao dịch nào. Bấm "Thêm giao dịch" để bắt đầu.' : 'Đang tải…'}
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable style={styles.txRow} onLongPress={() => confirmDelete(item)}>
            <View style={styles.flex1}>
              <Text style={styles.txCategory}>{item.category}</Text>
              <Text style={styles.muted}>
                {new Date(item.date).toLocaleDateString('vi-VN')}
                {item.note ? ` · ${item.note}` : ''}
              </Text>
            </View>
            <Text style={[styles.txAmount, { color: item.type === 'income' ? GREEN : RED }]}>
              {item.type === 'income' ? '+' : '-'}
              {formatVND(item.amount)}
            </Text>
          </Pressable>
        )}
        ListFooterComponent={
          items.length > 0 ? <Text style={styles.hint}>Nhấn giữ một giao dịch để xóa</Text> : undefined
        }
      />
    </KeyboardAvoidingView>
  );
}

function AddForm({
  onSave,
  onCancel,
}: {
  onSave: (tx: Omit<Transaction, 'id' | 'date'>) => void;
  onCancel: () => void;
}) {
  const [type, setType] = useState<TxType>('expense');
  const [amountText, setAmountText] = useState('');
  const [category, setCategory] = useState(CATEGORIES.expense[0]);
  const [note, setNote] = useState('');

  const amount = Number(amountText.replace(/\D/g, ''));
  const canSave = amount > 0;

  const switchType = (t: TxType) => {
    setType(t);
    setCategory(CATEGORIES[t][0]);
  };

  return (
    <View style={styles.card}>
      <View style={styles.segment}>
        {(['expense', 'income'] as TxType[]).map((t) => (
          <Pressable
            key={t}
            onPress={() => switchType(t)}
            style={[
              styles.segmentBtn,
              type === t && { backgroundColor: t === 'income' ? GREEN : RED },
            ]}
          >
            <Text style={[styles.segmentText, type === t && styles.segmentTextActive]}>
              {t === 'income' ? 'Khoản thu' : 'Khoản chi'}
            </Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        style={styles.input}
        placeholder="Số tiền (VND)"
        keyboardType="number-pad"
        value={amount > 0 ? amount.toLocaleString('vi-VN') : ''}
        onChangeText={setAmountText}
      />

      <View style={styles.chips}>
        {CATEGORIES[type].map((c) => (
          <Pressable
            key={c}
            onPress={() => setCategory(c)}
            style={[styles.chip, category === c && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        style={styles.input}
        placeholder="Ghi chú (không bắt buộc)"
        value={note}
        onChangeText={setNote}
      />

      <View style={styles.row}>
        <Pressable style={[styles.secondaryBtn, styles.flex1]} onPress={onCancel}>
          <Text style={styles.secondaryBtnText}>Hủy</Text>
        </Pressable>
        <View style={{ width: 12 }} />
        <Pressable
          style={[styles.primaryBtn, styles.flex1, { marginVertical: 0 }, !canSave && styles.disabled]}
          disabled={!canSave}
          onPress={() => onSave({ type, amount, category, note: note.trim() })}
        >
          <Text style={styles.primaryBtnText}>Lưu</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f4f6f8' },
  flex1: { flex: 1 },
  list: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '700', marginBottom: 12, color: '#111' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  muted: { color: '#6b7280', fontSize: 13 },
  balance: { fontSize: 32, fontWeight: '700', marginVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  stat: { fontSize: 17, fontWeight: '600', marginTop: 2 },
  net: { marginTop: 12, fontSize: 14, color: '#374151' },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginVertical: 8, color: '#111' },
  barRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 4 },
  barLabel: { width: 80, fontSize: 13, color: '#374151' },
  barTrack: { flex: 1, height: 8, backgroundColor: '#eef0f3', borderRadius: 4, marginHorizontal: 8 },
  barFill: { height: 8, backgroundColor: RED, borderRadius: 4 },
  barValue: { width: 100, textAlign: 'right', fontSize: 13, color: '#374151' },
  primaryBtn: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginVertical: 8,
  },
  primaryBtnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  secondaryBtn: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#eef0f3',
  },
  secondaryBtnText: { color: '#374151', fontWeight: '600', fontSize: 16 },
  disabled: { opacity: 0.4 },
  segment: { flexDirection: 'row', backgroundColor: '#eef0f3', borderRadius: 10, padding: 3 },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  segmentText: { fontWeight: '600', color: '#374151' },
  segmentTextActive: { color: '#fff' },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginTop: 12,
    backgroundColor: '#fff',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  chipActive: { backgroundColor: '#111', borderColor: '#111' },
  chipText: { color: '#374151', fontSize: 13 },
  chipTextActive: { color: '#fff' },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  txCategory: { fontSize: 15, fontWeight: '600', color: '#111' },
  txAmount: { fontSize: 15, fontWeight: '700' },
  empty: { textAlign: 'center', color: '#6b7280', marginTop: 24 },
  hint: { textAlign: 'center', color: '#9ca3af', fontSize: 12, marginTop: 8 },
});
