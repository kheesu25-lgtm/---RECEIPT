import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { countries, parseAmount, type Country } from '../domain/countries.ts';
import { parseTime, type Plan } from '../domain/plan.ts';
import { isDate } from '../domain/trip.ts';
import type { PrepaidCategory, WalletEvent } from '../domain/types.ts';
import { Chip, mono } from './Chip.tsx';
import { KaoInput } from './KaoInput.tsx';
import { useTheme } from './theme.ts';

export type Kind = 'spend' | 'prepaid' | 'openingCash' | 'exchange' | 'plan';

export const today = () => {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
};

type Props = {
  country: Country;
  defaultDate: string;
  onAdd: (event: WalletEvent) => void;
  onAddPlan: (plan: Omit<Plan, 'id'>) => void;
  initialKind?: Kind;
  /** 일정에서 기록할 때의 일정. 지출만 적고 이 일정에 연결한다. */
  at?: Plan;
};

/** 영수증이 없어도 지출·사전 예약(항공·숙소·티켓 등)·가져간 돈·환전·일정을 직접 적는다. */
export function EntryForm({ country, defaultDate, onAdd, onAddPlan, initialKind = 'spend', at }: Props) {
  const [time, setTime] = useState(at?.time ?? '');
  const [kind, setKind] = useState<Kind>(initialKind);
  const [method, setMethod] = useState<'cash' | 'card'>(initialKind === 'prepaid' ? 'card' : 'cash');
  const [category, setCategory] = useState<PrepaidCategory>('flight');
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
  // 사전 예약은 원화로 미리 결제하는 경우가 많아 결제 통화를 고를 수 있다.
  const currency = activeKind === 'prepaid' && paidInKrw ? 'KRW' : country.currency;
  const digits = countries.find((c) => c.currency === currency)?.digits;

  const submitPlan = () => {
    const clock = parseTime(time);
    if (!isDate(date.trim())) return setError('달력에 있는 날짜를 2027-01-31 형식으로 입력하세요');
    if (clock === null) return setError('시각을 09:30 형식으로 입력하거나 비워 두세요');
    if (!memo.trim()) return setError('일정 내용을 입력하세요');
    onAddPlan({ date: date.trim(), time: clock, title: memo.trim() });
    setTime('');
    setMemo('');
    setError('');
  };

  const submit = () => {
    if (activeKind === 'plan') return submitPlan();
    const value = parseAmount(amount, currency);
    if (value === null || ((activeKind === 'openingCash' || activeKind === 'exchange') && value < 0)) {
      setError(digits === 0 ? '금액을 정수로 입력하세요' : '금액을 소수 둘째 자리까지 입력하세요');
      return;
    }
    if (!isDate(date.trim())) {
      setError('달력에 있는 날짜를 2027-01-31 형식으로 입력하세요');
      return;
    }
    const clock = activeKind === 'prepaid' ? '' : parseTime(time);
    if (clock === null) {
      setError('시각을 09:30 형식으로 입력하거나 비워 두세요');
      return;
    }
    const entry = { date: date.trim(), currency, amount: value, ...(clock ? { time: clock } : {}) };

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
      onAdd({ ...entry, kind: 'spend', method, memo: memo.trim() || undefined, ...(at ? { planId: at.id } : {}) });
    }

    setTime('');
    setAmount('');
    setKrw('');
    setMemo('');
    setError('');
  };

  return (
    <View style={styles.form}>
      {!at && initialKind !== 'plan' && (
        <View style={styles.chips}>
          <Chip label="지출" selected={activeKind === 'spend'} onPress={() => setKind('spend')} />
          <Chip
            label="사전 예약"
            selected={activeKind === 'prepaid'}
            onPress={() => {
              setKind('prepaid');
              setMethod('card');
            }}
          />
          <Chip label="가져간 돈" selected={activeKind === 'openingCash'} onPress={() => setKind('openingCash')} />
          {!domestic && (
            <Chip label="환전" selected={activeKind === 'exchange'} onPress={() => setKind('exchange')} />
          )}
        </View>
      )}
      {activeKind === 'prepaid' && (
        <>
          <View style={styles.chips}>
            <Chip label="비행기" selected={category === 'flight'} onPress={() => setCategory('flight')} />
            <Chip label="숙소" selected={category === 'lodging'} onPress={() => setCategory('lodging')} />
            <Chip label="티켓·입장권" selected={category === 'ticket'} onPress={() => setCategory('ticket')} />
            <Chip label="기타 예약" selected={category === 'other'} onPress={() => setCategory('other')} />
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
      {activeKind !== 'prepaid' && (
        <TextInput
          style={inputStyle}
          value={time}
          onChangeText={setTime}
          accessibilityLabel="시각"
          placeholder="시각 (예: 09:30, 선택)"
          keyboardType="numbers-and-punctuation"
        />
      )}
      {activeKind === 'plan' ? (
        <KaoInput style={inputStyle} value={memo} onChangeText={setMemo} accessibilityLabel="일정 내용" placeholder="일정 (예: 오사카성)" />
      ) : (
        <TextInput
          style={inputStyle}
          value={amount}
          onChangeText={setAmount}
          accessibilityLabel="금액"
          placeholder={`금액 (${currency})`}
          keyboardType="numbers-and-punctuation"
        />
      )}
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
          <KaoInput style={inputStyle} value={memo} onChangeText={setMemo} accessibilityLabel="내용" placeholder={activeKind === 'prepaid' ? '예약 내용 (예: 유니버설 스튜디오 티켓)' : '상호·내용 (선택)'} />
          <View style={styles.chips}>
            <Chip label="현금" selected={method === 'cash'} onPress={() => setMethod('cash')} />
            <Chip label="카드" selected={method === 'card'} onPress={() => setMethod('card')} />
          </View>
        </>
      )}
      {!!error && <Text style={[styles.error, { color: theme.error }]}>{error}</Text>}
      <Chip label={activeKind === 'plan' ? '일정 저장' : '직접 입력 저장'} selected onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { borderWidth: 1, borderColor: '#777', padding: 10, fontFamily: mono, fontSize: 14, color: '#111' },
  error: { fontFamily: mono, fontSize: 13 },
});
