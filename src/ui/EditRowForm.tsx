import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { parseAmount, unitProblem } from '../domain/countries.ts';
import { parseRate, rateUnit } from '../domain/rate.ts';
import { parseTime } from '../domain/plan.ts';
import { completeDate, isDate } from '../domain/trip.ts';
import type { SpendTopic } from '../domain/topics.ts';
import { TopicChips } from './TopicChips.tsx';
import { Chip, mono } from './Chip.tsx';
import { KaoInput } from './KaoInput.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';

export type RowEdit = { /** 바꾼 날짜 'YYYY-MM-DD'. 날짜를 고칠 수 없는 줄이면 없다. */ date?: string; name?: string; amount?: number; /** 바꾼 환율(외화 단위당 원). 그대로 두면 없다. 선택 환율(준비한 현금)을 비웠으면 null */ rate?: number | null; /** 항목을 고칠 수 있는 줄이면 고른 항목, 풀었으면 null */ topic?: SpendTopic | null; /** 면세 표시를 켰는지 */ taxFree?: boolean; /** 바꾼 결제 방법 */ method?: 'cash' | 'card'; time: string };

type Props = {
  /** 있으면 날짜를 고칠 수 있다. value는 지금 날짜 'YYYY-MM-DD'. */
  date?: { value: string };
  /** 있으면 이름(상호·일정 내용)을 고칠 수 있다. */
  name?: { value: string; label: string; required: boolean };
  /** 있으면 금액을 고칠 수 있다. */
  amount?: { value: number; currency: string };
  /** 있으면 환율을 고칠 수 있다. value는 지금 적용된 환율 글자. */
  rate?: { value: string; currency: string; /** true면 비워 둘 수 있다(준비한 현금). 비우면 환율을 지운다. */ optional?: boolean };
  /** 있으면 지출 항목을 고칠 수 있다. value는 지금 항목. */
  topic?: { value?: SpendTopic };
  /** 있으면 면세 표시를 고칠 수 있다. */
  taxFree?: { value: boolean };
  /** 있으면 결제 방법(현금·카드)을 고칠 수 있다. */
  method?: { value: 'cash' | 'card' };
  /** true면 동선 위치는 동선 보기에서 고친다고 안내한다. */
  placeHint?: boolean;
  /** 지금 정해 둔 시각 'HH:MM'. 없으면 빈 글자 */
  time: string;
  onSave: (edit: RowEdit) => void;
};

/** 줄의 이름·금액·시각을 고친다. 시각은 비우고 저장하면 지운다. */
export function EditRowForm({ date, name, amount, rate, topic, taxFree, method, placeHint, time, onSave }: Props) {
  const theme = useTheme();
  const [nameText, setNameText] = useState(name?.value ?? '');
  const [amountText, setAmountText] = useState(amount ? String(amount.value) : '');
  const [rateText, setRateText] = useState(rate?.value ?? '');
  const [timeText, setTimeText] = useState(time);
  const [dateText, setDateText] = useState(date?.value ?? '');
  const [topicValue, setTopicValue] = useState(topic?.value);
  const [methodValue, setMethodValue] = useState(method?.value ?? 'cash');
  const [taxFreeValue, setTaxFreeValue] = useState(taxFree?.value ?? false);
  const [error, setError] = useState('');
  const amountNote = amount ? unitProblem(amountText, amount.currency) : null;
  const input = [styles.input, { color: theme.ink, borderColor: theme.muted }];
  const change = (set: (text: string) => void) => (text: string) => { set(text); setError(''); };

  const save = () => {
    const clock = parseTime(timeText);
    if (clock === null) return setError('시각은 09:30처럼 적어 주세요.');
    const edit: RowEdit = { time: clock };
    if (date) {
      const day = completeDate(dateText);
      if (!isDate(day)) return setError('날짜는 2026-12-20처럼 적어 주세요.');
      edit.date = day;
    }
    if (name) {
      const next = nameText.trim();
      if (name.required && !next) return setError(`${name.label}을 적어 주세요.`);
      edit.name = next;
    }
    if (amount) {
      const value = parseAmount(amountText, amount.currency);
      if (value === null) return setError(unitProblem(amountText, amount.currency) ?? '금액을 올바르게 적어 주세요.');
      edit.amount = value;
    }
    if (rate && rateText.trim() !== rate.value) {
      if (rate.optional && !rateText.trim()) edit.rate = null;
      else {
      const typed = parseRate(rateText);
      if (typed === null) return setError('환율을 숫자로 입력하세요 (소수 넷째 자리까지)');
      edit.rate = typed;
      }
    }
    if (topic) edit.topic = topicValue ?? null;
    if (taxFree) edit.taxFree = taxFreeValue;
    if (method) edit.method = methodValue;
    onSave(edit);
  };

  return (
    <View style={styles.box}>
      <TextInput
        style={input}
        value={timeText}
        onChangeText={change(setTimeText)}
        accessibilityLabel="시각"
        placeholder="시각 (예: 09:30, 비우면 지워요)"
        placeholderTextColor={theme.muted}
        keyboardType="numbers-and-punctuation"
        returnKeyType="done"
        onSubmitEditing={save}
        autoFocus
      />
      {date && (
        <TextInput
          style={input}
          value={dateText}
          onChangeText={change(setDateText)}
          accessibilityLabel="날짜"
          placeholder="날짜 (예: 2026-12-20)"
          placeholderTextColor={theme.muted}
          keyboardType="numbers-and-punctuation"
        />
      )}
      {name && (
        <KaoInput
          style={input}
          value={nameText}
          onChangeText={change(setNameText)}
          accessibilityLabel={name.label}
          noHints={name.label === '일정 내용'}
          placeholder={name.label}
          placeholderTextColor={theme.muted}
        />
      )}
      {amount && (
        <TextInput
          style={input}
          value={amountText}
          onChangeText={change(setAmountText)}
          accessibilityLabel="금액"
          placeholder={`금액 (${amount.currency})`}
          placeholderTextColor={theme.muted}
          keyboardType="numbers-and-punctuation"
        />
      )}
      {!!amountNote && <Ink style={[receipt.center, { color: theme.error }]}>{amountNote}</Ink>}
      {rate && (
        <TextInput
          style={input}
          value={rateText}
          onChangeText={change(setRateText)}
          accessibilityLabel="환율"
          placeholder={`환율 (${rateUnit(rate.currency)}${rate.currency} = ₩${rate.optional ? ', 선택' : ''})`}
          placeholderTextColor={theme.muted}
          keyboardType="numbers-and-punctuation"
        />
      )}
      {method && (
        <View style={styles.chips}>
          <Chip label="현금" selected={methodValue === 'cash'} onPress={() => setMethodValue('cash')} />
          <Chip label="카드" selected={methodValue === 'card'} onPress={() => setMethodValue('card')} />
        </View>
      )}
      {topic && <TopicChips value={topicValue} onChange={setTopicValue} />}
      {taxFree && <Chip label={taxFreeValue ? '면세 영수증 ✓' : '면세 영수증'} selected={taxFreeValue} onPress={() => setTaxFreeValue((on) => !on)} />}
      {placeHint && <Ink muted>동선 위치는 '동선 보기'에서 고쳐요</Ink>}
      {!!error && error !== amountNote && <Ink style={[receipt.center, { color: theme.error }]}>{error}</Ink>}
      <Chip label="저장" selected onPress={save} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { minHeight: 44, borderWidth: 1, paddingHorizontal: 10, fontFamily: mono, fontSize: 14 },
});
