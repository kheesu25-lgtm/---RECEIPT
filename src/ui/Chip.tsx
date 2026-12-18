import { Pressable, StyleSheet, Text } from 'react-native';

import { print } from './japaneseFace.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

/** 앱에 넣은 D2Coding. 기기마다 같은 글씨로 보인다. 불러오기는 FontGate.tsx */
export const mono = 'D2Coding';
/** 굵은 글씨는 굵기를 흉내 내지 않고 굵은 글꼴 파일을 쓴다. */
export const boldFace = { fontFamily: 'D2CodingBold', fontWeight: 'normal' } as const;

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  /** 위아래 막대처럼 누르기 쉬운 높이가 필요한 곳 */
  tall?: boolean;
  /** 놓인 칸의 폭과 높이를 가득 채운다. 같은 크기의 네모로 늘어놓을 때 쓴다. */
  fill?: boolean;
};

export function Chip({ label, selected, onPress, tall, fill, accessibilityLabel }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      // 보이는 크기보다 조금 넓게 눌리게 한다.
      hitSlop={tall ? 6 : undefined}
      style={[styles.chip, tall && styles.tall, fill && styles.fill, { borderColor: theme.accent }, selected && { backgroundColor: theme.accent }]}
    >
      <Text lineBreakStrategyIOS="hangul-word" style={[styles.text, { color: selected ? theme.onAccent : theme.ink }]}>{print(label)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { maxWidth: '100%', flexShrink: 1, borderWidth: 1, paddingVertical: space.sm, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  tall: { minHeight: 32, justifyContent: 'center', paddingHorizontal: space.lg },
  fill: { width: '100%', alignSelf: 'stretch' },
  text: { maxWidth: '100%', fontFamily: mono, fontSize: fontSize.body, lineHeight: 19, textAlign: 'center' },
});
