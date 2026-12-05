import { Pressable, StyleSheet, Text } from 'react-native';

import { print } from './japaneseFace.tsx';
import { useTheme } from './theme.ts';

/** 앱에 넣은 D2Coding. 기기마다 같은 글씨로 보인다. 불러오기는 FontGate.tsx */
export const mono = 'D2Coding';
/** 굵은 글씨는 굵기를 흉내 내지 않고 굵은 글꼴 파일을 쓴다. */
export const boldFace = { fontFamily: 'D2CodingBold', fontWeight: 'normal' } as const;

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
      <Text style={[styles.text, { color: selected ? theme.onAccent : theme.ink }]}>{print(label)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { borderWidth: 1, paddingVertical: 6, paddingHorizontal: 10, alignItems: 'center' },
  tall: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 12 },
  text: { fontFamily: mono, fontSize: 13 },
});
