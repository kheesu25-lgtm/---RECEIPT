import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { completeDate, formatDateInput, MAX_DAYS, tripPeriod, type Trip } from '../domain/trip.ts';
import { Chip, mono } from './Chip.tsx';
import { Ink } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

type Period = Pick<Trip, 'startDate' | 'endDate'>;

export function TripDatesForm({ start, count, onSave }: {
  start: string;
  count: number;
  onSave: (period: Period) => string | undefined;
}) {
  const theme = useTheme();
  const [date, setDate] = useState(start);
  const [days, setDays] = useState(String(count));
  const [error, setError] = useState('');
  const input = [styles.input, { color: theme.ink, borderColor: theme.muted }];
  const period = tripPeriod(completeDate(date), /^\d+$/.test(days.trim()) ? Number(days) : NaN);

  return (
    <View style={styles.form}>
      <Ink>출발일</Ink>
      <TextInput accessibilityLabel="출발일" value={date} onChangeText={(text) => setDate(formatDateInput(text))}
        style={input} placeholder="예: 20261206" inputMode="numeric" />
      <Ink>여행 일수</Ink>
      <TextInput accessibilityLabel="여행 일수" value={days} onChangeText={setDays} keyboardType="number-pad" style={input} />
      <View style={styles.presets}>
        {[2, 3, 4, 5].map((n) => (
          <Chip key={n} label={`${n - 1}박 ${n}일`} selected={Number(days) === n} onPress={() => setDays(String(n))} />
        ))}
      </View>
      {period && <Ink muted>돌아오는 날 · {period.endDate}</Ink>}
      {!!error && <Ink accessibilityRole="alert" style={{ color: theme.error }}>{error}</Ink>}
      <Chip label="여행 일정 저장" selected onPress={() => {
        setError(period ? onSave(period) ?? '' : `출발일은 YYYY-MM-DD 형식으로, 일수는 1~${MAX_DAYS}일로 입력하세요.`);
      }} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.md },
  input: { minHeight: 44, borderWidth: 1, paddingHorizontal: space.lg, fontFamily: mono, fontSize: fontSize.body },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
