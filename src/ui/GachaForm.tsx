import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { formatMoney, parseAmount, type Country } from '../domain/countries.ts';
import type { WalletEvent } from '../domain/types.ts';
import { Chip, mono } from './Chip.tsx';
import { KaoInput } from './KaoInput.tsx';
import { Ink, Row } from './Receipt.tsx';
import { useTheme } from './theme.ts';

export function GachaForm({ country, date, onSave }: {
  country: Country;
  date: string;
  onSave: (event: WalletEvent, photo: boolean) => void;
}) {
  const theme = useTheme();
  const [price, setPrice] = useState('');
  const [count, setCount] = useState('1');
  const [name, setName] = useState('');
  const [result, setResult] = useState('');
  const [method, setMethod] = useState<'cash' | 'card'>('cash');
  const [error, setError] = useState(false);
  const unitPrice = parseAmount(price, country.currency);
  const quantity = /^\d+$/.test(count) ? Number(count) : 0;
  const units = Math.round((unitPrice ?? 0) * 1000) * quantity;
  const total = Number.isSafeInteger(units) && units > 0 && unitPrice !== null && unitPrice > 0 ? units / 1000 : null;
  const input = [styles.input, { color: theme.ink, borderColor: theme.muted }];
  const save = (photo: boolean) => {
    if (total === null || unitPrice === null) return setError(true);
    onSave({ kind: 'spend', date, currency: country.currency, method, amount: total, memo: name.trim() || '가챠',
      gacha: { unitPrice, count: quantity, ...(result.trim() ? { result: result.trim() } : {}) } }, photo);
  };

  return (
    <View style={styles.form}>
      <View style={styles.row}>
        <TextInput style={[input, styles.field]} value={price} onChangeText={setPrice} inputMode="decimal"
          accessibilityLabel="1회 가격" placeholder="1회 가격" placeholderTextColor={theme.muted} />
        <TextInput style={[input, styles.field]} value={count} onChangeText={setCount} inputMode="numeric"
          accessibilityLabel="횟수" placeholder="횟수" placeholderTextColor={theme.muted} />
      </View>
      <Row label="합계" value={total === null ? '—' : formatMoney(total, country.currency)} bold />
      <View style={styles.row}>
        <Chip label="현금" selected={method === 'cash'} onPress={() => setMethod('cash')} />
        <Chip label="카드" selected={method === 'card'} onPress={() => setMethod('card')} />
      </View>
      <KaoInput style={input} value={name} onChangeText={setName} accessibilityLabel="가챠 이름" placeholder="가챠 이름 (선택)" placeholderTextColor={theme.muted} />
      <KaoInput style={input} value={result} onChangeText={setResult} accessibilityLabel="뽑은 물건" placeholder="뽑은 물건 (선택)" placeholderTextColor={theme.muted} />
      {error && total === null && <Ink accessibilityRole="alert" style={{ color: theme.error }}>1회 가격과 횟수를 확인해 주세요.</Ink>}
      <Chip label="가챠 저장" selected onPress={() => save(false)} tall />
      <Chip label="저장하고 사진 붙이기" selected={false} onPress={() => save(true)} tall />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  input: { minHeight: 44, borderWidth: 1, paddingHorizontal: 8, fontFamily: mono, fontSize: 16 },
  field: { flex: 1, minWidth: 0 },
});
