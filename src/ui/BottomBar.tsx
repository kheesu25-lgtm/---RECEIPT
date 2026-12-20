import { Platform, StyleSheet, View } from 'react-native';

import { Chip } from './Chip.tsx';
import { useTheme } from './theme.ts';
import { space } from './tokens.ts';

type Props = {
  onDecorate: () => void;
  onAdd: () => void;
  onGallery: () => void;
  /** 갤러리에서 정리를 기다리는 영수증 수 */
  waiting: number;
  onCapture: () => void;
};

function Button({ label, name, strong, onPress }: { label: string; name?: string; strong?: boolean; onPress: () => void }) {
  return <Chip bar flex={strong ? 1.5 : 1} strong={strong} selected={false} label={label} accessibilityLabel={name} onPress={onPress} />;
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
});
