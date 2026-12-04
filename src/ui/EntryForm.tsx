import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { countries, parseAmount, type Country } from '../domain/countries.ts';
import type { WalletEvent } from '../domain/types.ts';
import { Chip, mono } from './Chip.tsx';
import { useTheme } from './theme.ts';

type Kind = 'spend' | 'prepaid' | 'openingCash' | 'exchange';

export const today = () => {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
};

/** 영수증이 없어도 지출·항공·숙소·가져간 돈·환전을 직접 적는다. */
type Props = { country: Country; defaultDate: string; onAdd: (event: WalletEvent) => void };

export function EntryForm({ country, defaultDate, onAdd }: Props) {
  const [kind, setKind] = useState<Kind>('spend');
  const [method, setMethod] = useState<'cash' | 'card'>('cash');
  const [category, setCategory] = useState<'flight' | 'lodging'>('flight');
  const [paidInKrw, setPaidInKrw] = useState(true);
  const [date, setDate] = useState(defaultDate);
  // 일차 페이지를 바꾸면 날짜도 그날로 바꾼다.
  useEffect(() => setDate(defaultDate), [defaultDate]);
  const [amount, setAmount] = useState('');
  const [krw, setKrw] = useState('');
  const [memo, setMemo] = useState('');
  const [error, setError] = useState('');

  const theme = useTheme();
  const inputStyle = [styles.input, { color: theme.ink, borderColor: theme.muted }];

  // 국내 여행은 원화가 그 나라 통화라서 환전이 없다.
  const domestic = country.currency === 'KRW';
  const activeKind: Kind = domestic && kind === 'exchange' ? 'spend' : kind;
  // 항공·숙소는 원화로 미리 결제하는 경우가 많아 결제 통화를 고를 수 있다.
  const currency = activeKind === 'prepaid' && paidInKrw ? 'KRW' : country.currency;
  const digits = countries.find((c) => c.currency === currency)?.digits;

  const submit = () => {
    const value = parseAmount(amount, currency);
    if (value === null || ((activeKind === 'openingCash' || activeKind === 'exchange') && value < 0)) {
      setError(digits === 0 ? '금액을 정수로 입력하세요' : '금액을 소수 둘째 자리까지 입력하세요');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setError('날짜를 2027-01-31 형식으로 입력하세요');
      return;
    }
    const entry = { date: date.trim(), currency, amount: value };

    if (activeKind === 'prepaid') {
      onAdd({ ...entry, kind: 'spend', method, prepaid: true, category, memo: memo.trim() || undefined });
    } else if (activeKind === 'exchange') {
      const paid = parseAmount(krw, 'KRW');
      if (paid === null || paid < 0) {
        setError('낸 원화를 정수로 입력하세요');
        return;
      }
      onAdd({ ...entry, kind: 'exchange', krw: paid });
    } else if (activeKind === 'openingCash') {
      onAdd({ ...entry, kind: 'openingCash' });
    } else {
      onAdd({ ...entry, kind: 'spend', method, memo: memo.trim() || undefined });
    }

    setAmount('');
    setKrw('');
    setMemo('');
    setError('');
  };

  return (
    <View style={styles.form}>
      <View style={styles.chips}>
        <Chip label="지출" selected={activeKind === 'spend'} onPress={() => setKind('spend')} />
        <Chip
          label="항공·숙소"
          selected={activeKind === 'prepaid'}
          onPress={() => {
            setKind('prepaid');
            setMethod('card');
          }}
        />
        <Chip label="가져간 돈"selected={activeKind === 'openingCash'} onPress={() => setKind('openingCash')} />
        {!domestic && (
          <Chip label="환전" selected={activeKind === 'exchange'} onPress={() => setKind('exchange')} />
        )}
      </View>
      {activeKind === 'prepaid' && (
        <>
          <View style={styles.chips}>
            <Chip label="비행기" selected={category === 'flight'} onPress={() => setCategory('flight')} />
            <Chip label="숙소" selected={category === 'lodging'} onPress={() => setCategory('lodging')} />
          </View>
          {!domestic && (
            <View style={styles.chips}>
              <Chip label="원화로 결제" selected={paidInKrw} onPress={() => setPaidInKrw(true)} />
              <Chip label={`${country.currency}로 결제`} selected={!paidInKrw} onPress={() => setPaidInKrw(false)} />
            </View>
          )}
        </>
      )}
      <TextInput style={inputStyle} value={date} onChangeText={setDate} accessibilityLabel="날짜" placeholder="날짜" />
      <TextInput
        style={inputStyle}
        value={amount}
        onChangeText={setAmount}
        accessibilityLabel="금액"
        placeholder={`금액 (${currency})`}
        keyboardType="numbers-and-punctuation"
      />
      {activeKind === 'exchange' && (
        <TextInput
          style={inputStyle}
          value={krw}
          onChangeText={setKrw}
          accessibilityLabel="낸 원화"
          placeholder="낸 원화 (수수료 포함)"
          keyboardType="number-pad"
        />
      )}
      {(activeKind === 'spend' || activeKind === 'prepaid') && (
        <>
          <TextInput style={inputStyle} value={memo} onChangeText={setMemo} accessibilityLabel="내용" placeholder="상호·내용 (선택)" />
          <View style={styles.chips}>
            <Chip label="현금" selected={method === 'cash'} onPress={() => setMethod('cash')} />
            <Chip label="카드" selected={method === 'card'} onPress={() => setMethod('card')} />
          </View>
        </>
      )}
      {!!error && <Text style={[styles.error, { color: theme.error }]}>{error}</Text>}
      <Chip label="직접 입력 저장" selected onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { borderWidth: 1, borderColor: '#777', padding: 10, fontFamily: mono, fontSize: 14, color: '#111' },
  error: { fontFamily: mono, fontSize: 13 },
});
