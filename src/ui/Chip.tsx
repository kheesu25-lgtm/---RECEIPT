import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from './theme.ts';

export const mono = Platform.select({ ios: 'Courier', default: 'monospace' });

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** 위아래 막대처럼 누르기 쉬운 높이가 필요한 곳 */
  tall?: boolean;
};

export function Chip({ label, selected, onPress, tall }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      // 보이는 크기보다 조금 넓게 눌리게 한다.
      hitSlop={tall ? 6 : undefined}
      style={[styles.chip, tall && styles.tall, { borderColor: theme.accent }, selected && { backgroundColor: theme.accent }]}
    >
      <Text style={[styles.text, { color: selected ? theme.onAccent : theme.ink }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { borderWidth: 1, paddingVertical: 6, paddingHorizontal: 10, alignItems: 'center' },
  tall: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 12 },
  text: { fontFamily: mono, fontSize: 13 },
});
