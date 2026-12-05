import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { mono } from './Chip.tsx';
import { useTheme } from './theme.ts';

type Props = { onDecorate: () => void; onAdd: () => void; onCapture: () => void };

function Button({ label, strong, onPress }: { label: string; strong?: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.button, { borderColor: theme.accent }, strong && [styles.strong, { backgroundColor: theme.accent }]]}
    >
      <Text style={[styles.text, { color: strong ? theme.onAccent : theme.ink }]}>{label}</Text>
    </Pressable>
  );
}

/** 하단 도구막대. 촬영 버튼은 늘 보인다. */
export function BottomBar({ onDecorate, onAdd, onCapture }: Props) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
      <Button label="꾸미기" onPress={onDecorate} />
      <Button label="+ 기록" onPress={onAdd} />
      <Button label="영수증 찍기" strong onPress={onCapture} />
    </View>
  );
}

const styles = StyleSheet.create({
  // 휴대폰은 화면 아래 홈 막대를 피할 만큼 아래를 남긴다.
  bar: { flexDirection: 'row', gap: 8, borderTopWidth: 2, paddingTop: 6, paddingHorizontal: 12, paddingBottom: Platform.OS === 'web' ? 6 : 18 },
  button: { flex: 1, minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  strong: { flex: 1.5 },
  text: { fontFamily: mono, fontSize: 14, fontWeight: '700' },
});
