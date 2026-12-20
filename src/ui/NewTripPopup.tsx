import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { rollcutFaces } from '../domain/rollcut.ts';
import { completeDate, formatDateInput, MAX_DAYS, tripPeriod, type Trip } from '../domain/trip.ts';
import { boldFace, Chip, mono } from './Chip.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space, palette } from './tokens.ts';

/** 새 여행을 시작하며 미리 적은 사전 설정. 비워 두면 오늘부터 1일로 시작한다. */
export type NewTripSetup = Partial<Pick<Trip, 'title' | 'startDate' | 'endDate'>>;

/** 새 여행을 만들기 전에 제목·출발일·일수를 한 번 묻는 창. 적은 값은 사전 설정에 바로 들어간다. */
export function NewTripPopup({ onStart, onClose }: { onStart: (setup: NewTripSetup) => void; onClose: () => void }) {
  const theme = useTheme();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [days, setDays] = useState('');
  const [error, setError] = useState('');
  const input = [styles.input, { color: theme.ink, borderColor: theme.muted }];

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [onClose]);

  const start = () => {
    const setup: NewTripSetup = title.trim() ? { title: title.trim() } : {};
    if (date.trim()) {
      const count = days.trim() ? (/^\d+$/.test(days.trim()) ? Number(days) : NaN) : 1;
      const period = tripPeriod(completeDate(date), count);
      if (!period) return setError(`출발일은 YYYY-MM-DD 형식으로, 일수는 1~${MAX_DAYS}일로 입력하세요.`);
      Object.assign(setup, period);
    } else if (days.trim()) {
      return setError('일수를 적으려면 출발일도 적어 주세요.');
    }
    onStart(setup);
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.cover]}>
      <Pressable accessibilityLabel="창 닫기" onPress={onClose} style={[StyleSheet.absoluteFill, styles.dim]} />
      <View accessibilityViewIsModal style={[styles.paper, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink style={[receipt.center, styles.face]}>{rollcutFaces.start}</Ink>
        <Ink style={[styles.title, { color: theme.accent }]}>어디로 떠나요?</Ink>
        <Ink muted style={receipt.center}>{`비워 두면 오늘부터 1일로 시작해요.\n나중에 사전 설정에서 고쳐요.`}</Ink>
        <TextInput accessibilityLabel="여행 제목" value={title} onChangeText={(text) => { setTitle(text); setError(''); }}
          style={input} placeholder="여행 제목 (선택)" placeholderTextColor={theme.muted} />
        <TextInput accessibilityLabel="출발일" value={date} onChangeText={(text) => { setDate(formatDateInput(text)); setError(''); }}
          style={input} placeholder="출발일 (예: 20261206)" placeholderTextColor={theme.muted} inputMode="numeric" />
        <TextInput accessibilityLabel="여행 일수" value={days} onChangeText={(text) => { setDays(text); setError(''); }}
          style={input} placeholder="여행 일수 (비우면 1일)" placeholderTextColor={theme.muted} keyboardType="number-pad" />
        <View style={styles.presets}>
          {[2, 3, 4, 5].map((n) => (
            <Chip key={n} label={`${n - 1}박 ${n}일`} selected={Number(days) === n} onPress={() => { setDays(String(n)); setError(''); }} />
          ))}
        </View>
        {!!error && <Ink accessibilityRole="alert" style={[receipt.center, { color: theme.error }]}>{error}</Ink>}
        <Chip label="여행 시작하기" selected onPress={start} tall />
        <Chip label="취소" selected={false} onPress={onClose} tall />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { zIndex: 20, justifyContent: 'center', padding: space.xxl },
  dim: { backgroundColor: palette.scrim },
  paper: { width: '100%', maxWidth: 340, alignSelf: 'center', borderWidth: 1, padding: space.xl, gap: space.md },
  face: { fontSize: fontSize.title },
  title: { ...boldFace, fontSize: fontSize.strong, textAlign: 'center' },
  input: { minHeight: 44, borderWidth: 1, paddingHorizontal: space.lg, fontFamily: mono, fontSize: fontSize.body },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
