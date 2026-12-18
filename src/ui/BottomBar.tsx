import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { boldFace } from './Chip.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

type Props = {
  onDecorate: () => void;
  onAdd: () => void;
  onGallery: () => void;
  /** 갤러리에서 정리를 기다리는 영수증 수 */
  waiting: number;
  onCapture: () => void;
};

function Button({ label, name, strong, onPress }: { label: string; name?: string; strong?: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={[styles.button, { borderColor: theme.accent }, strong && [styles.strong, { backgroundColor: theme.accent }]]}
    >
      <Text lineBreakStrategyIOS="hangul-word" style={[styles.text, { color: strong ? theme.onAccent : theme.ink }]}>{label}</Text>
    </Pressable>
  );
}

/** 하단 도구막대. 촬영 버튼은 늘 보인다. */
export function BottomBar({ onDecorate, onAdd, onGallery, waiting, onCapture }: Props) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
      <Button label="꾸미기" onPress={onDecorate} />
      <Button label="+ 기록" onPress={onAdd} />
      <Button label={waiting ? `갤러리 ${waiting}` : '갤러리'} name="영수증 갤러리" onPress={onGallery} />
      <Button label="영수증 찍기" strong onPress={onCapture} />
    </View>
  );
}

const styles = StyleSheet.create({
  // 휴대폰은 화면 아래 홈 막대를 피할 만큼 아래를 남긴다.
  bar: { flexDirection: 'row', gap: space.sm, borderTopWidth: 2, paddingTop: space.sm, paddingHorizontal: space.lg, paddingBottom: Platform.OS === 'web' ? 6 : 18 },
  button: { flex: 1, minWidth: 0, minHeight: 44, paddingVertical: space.xs, paddingHorizontal: 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  strong: { flex: 1.5 },
  text: { ...boldFace, fontSize: fontSize.body, lineHeight: 19, textAlign: 'center' },
});
