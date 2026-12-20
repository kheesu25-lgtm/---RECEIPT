import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { formatMoney, parseAmount, type Country } from '../domain/countries.ts';
import { parseTime } from '../domain/plan.ts';
import type { WalletEvent } from '../domain/types.ts';
import { Chip, mono } from './Chip.tsx';
import { KaoInput } from './KaoInput.tsx';
import { Ink, Row } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

export function GachaForm({ country, date, onSave, editing, onEdit, crane }: {
  country: Country;
  /** 새로 적을 때 크레인 뽑기로 적는다. 고칠 때는 기록에 적힌 종류를 따른다. */
  crane?: boolean;
  date: string;
  onSave: (event: WalletEvent, photo: boolean) => void;
  /** 있으면 새로 적지 않고 이 가챠 기록을 같은 입력 형식으로 고친다. */
  editing?: WalletEvent;
  onEdit?: (event: WalletEvent, time: string) => void;
}) {
  const theme = useTheme();
  const old = editing?.kind === 'spend' ? editing : undefined;
  const isCrane = old ? old.gacha?.crane === true : crane === true;
  const kindName = isCrane ? '크레인 뽑기' : '가챠';
  const craneFlag = isCrane ? { crane: true as const } : {};
  const [price, setPrice] = useState(old?.gacha ? String(old.gacha.unitPrice) : '');
  const [count, setCount] = useState(old?.gacha ? String(old.gacha.count) : '1');
  const [name, setName] = useState(old?.memo && old.memo !== '가챠' && old.memo !== '크레인 뽑기' ? old.memo : '');
  const [result, setResult] = useState(old?.gacha?.result ?? '');
  const [method, setMethod] = useState<'cash' | 'card'>(old?.method === 'card' ? 'card' : 'cash');
  const [timeText, setTimeText] = useState(old?.time ?? '');
  const [timeError, setTimeError] = useState(false);
  const [error, setError] = useState(false);
  const unitPrice = parseAmount(price, country.currency);
  const quantity = /^\d+$/.test(count) ? Number(count) : 0;
  const units = Math.round((unitPrice ?? 0) * 1000) * quantity;
  const total = Number.isSafeInteger(units) && units > 0 && unitPrice !== null && unitPrice > 0 ? units / 1000 : null;
  const input = [styles.input, { color: theme.ink, borderColor: theme.muted }];
  const save = (photo: boolean) => {
    if (total === null || unitPrice === null) return setError(true);
    if (old && onEdit) {
      const clock = parseTime(timeText);
      if (clock === null) return setTimeError(true);
      return onEdit({ kind: 'spend', date: old.date, currency: old.currency, method, amount: total, memo: name.trim() || kindName, topic: old.topic ?? 'shopping',
        gacha: { unitPrice, count: quantity, ...(result.trim() ? { result: result.trim() } : {}), ...craneFlag } }, clock);
    }
    onSave({ kind: 'spend', date, currency: country.currency, method, amount: total, memo: name.trim() || kindName, topic: 'shopping',
      gacha: { unitPrice, count: quantity, ...(result.trim() ? { result: result.trim() } : {}), ...craneFlag } }, photo);
  };

  return (
    <View style={styles.form}>
      {old && (
        <TextInput style={input} value={timeText} onChangeText={(text) => { setTimeText(text); setTimeError(false); }}
          accessibilityLabel="시각" placeholder="시각 (예: 09:30, 비우면 지워요)" placeholderTextColor={theme.muted} keyboardType="numbers-and-punctuation" />
      )}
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
      <KaoInput style={input} value={name} onChangeText={setName} accessibilityLabel={`${kindName} 이름`} placeholder={`${kindName} 이름 (선택)`} placeholderTextColor={theme.muted} />
      <KaoInput style={input} value={result} onChangeText={setResult} accessibilityLabel="뽑은 물건" placeholder={isCrane ? '뽑은 경품 (선택)' : '뽑은 물건 (선택)'} placeholderTextColor={theme.muted} />
      {error && total === null && <Ink accessibilityRole="alert" style={{ color: theme.error }}>1회 가격과 횟수를 확인해 주세요.</Ink>}
      {timeError && <Ink accessibilityRole="alert" style={{ color: theme.error }}>시각은 09:30처럼 적어 주세요.</Ink>}
      <Chip label={old ? '저장' : isCrane ? '뽑기 저장' : '가챠 저장'} selected onPress={() => save(false)} tall />
      {!old && <Chip label="저장하고 사진 붙이기" selected={false} onPress={() => save(true)} tall />}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  input: { minHeight: 44, borderWidth: 1, paddingHorizontal: space.md, fontFamily: mono, fontSize: fontSize.strong },
  field: { flex: 1, minWidth: 0 },
});
