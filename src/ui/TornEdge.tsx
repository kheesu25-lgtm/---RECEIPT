import { StyleSheet, View } from 'react-native';

const TOOTH = 12;

/** 영수증 맨 끝의 톱니 모양. 톱니 사이는 투명하다. */
export function TornEdge({ width, color, depth = 7 }: { width: number; color: string; depth?: number }) {
  // 브라우저는 테두리 굵기를 화면 픽셀에 맞춰 줄이기도 한다. 넉넉히 그리고 넘치는 끝은 잘라 낸다.
  const count = width > 0 ? Math.ceil(width / (TOOTH - 2)) + 1 : 0;
  return (
    <View style={[styles.line, { height: depth }]}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.tooth, { borderTopColor: color, borderTopWidth: depth }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', overflow: 'hidden' },
  tooth: {
    width: 0, height: 0, flexShrink: 0, borderLeftWidth: TOOTH / 2, borderRightWidth: TOOTH / 2,
    borderLeftColor: 'transparent', borderRightColor: 'transparent',
  },
});
