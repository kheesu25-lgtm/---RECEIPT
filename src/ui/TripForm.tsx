import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { checkTrip, type Trip } from '../domain/trip.ts';
import { Chip, mono } from './Chip.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';

/** 기간 표기는 자유롭게 적고, 일차를 나눌 날짜는 원할 때만 정한다. 일차는 탭의 +로도 늘릴 수 있다. */
export function TripForm({ trip, onSave }: { trip: Trip; onSave: (trip: Trip) => void }) {
  const theme = useTheme();
  const [startDate, setStartDate] = useState(trip.startDate);
  const [endDate, setEndDate] = useState(trip.endDate);
  const [label, setLabel] = useState(trip.label ?? '');
  const [error, setError] = useState('');
  const inputStyle = [styles.input, { color: theme.ink, borderColor: theme.muted }];

  const save = () => {
    const next = { startDate: startDate.trim(), endDate: endDate.trim() };
    const problem = checkTrip(next);
    setError(problem ?? '');
    if (!problem) onSave({ ...next, label: label.trim() || undefined });
  };

  return (
    <View style={styles.box}>
      <Ink style={receipt.center}>여행 기간</Ink>
      <TextInput
        style={[inputStyle, styles.label]}
        value={label}
        onChangeText={setLabel}
        accessibilityLabel="기간 표기"
        placeholder="자유롭게 적기 (예: 벚꽃 필 때 3박 4일)"
        placeholderTextColor={theme.muted}
        multiline
      />
      <Ink muted style={receipt.center}>일차를 날짜로 나누려면 (선택)</Ink>
      <View style={styles.line}>
        <TextInput style={inputStyle} value={startDate} onChangeText={setStartDate} accessibilityLabel="출발일" placeholder="출발일" />
        <TextInput style={inputStyle} value={endDate} onChangeText={setEndDate} accessibilityLabel="돌아오는 날" placeholder="돌아오는 날" />
      </View>
      <Chip label="기간 저장" selected={false} onPress={save} />
      {!!error && <Ink style={[receipt.center, { color: theme.error }]}>{error}</Ink>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  line: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minWidth: 0, borderWidth: 1, padding: 8, fontFamily: mono, fontSize: 13 },
  // 세로로 쌓인 칸에서는 flex를 풀어야 높이가 접히지 않는다.
  label: { flex: 0, minHeight: 56, textAlignVertical: 'top' },
});
