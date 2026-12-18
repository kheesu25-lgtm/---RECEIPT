import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { StampTone } from '../domain/emoticon.ts';
import { MAX_STARS, starsText } from '../domain/rating.ts';
import { Chip } from './Chip.tsx';
import { Ink } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

/** 별 5개 만점으로 점수와 색(포인트 색·흑백)을 고르고 영수증에 붙인다. 같은 별을 다시 누르면 한 점 내려간다. */
export function RatingPicker({ onPick }: { onPick: (rating: number, tone: StampTone) => void }) {
  const theme = useTheme();
  const [rating, setRating] = useState(5);
  const [tone, setTone] = useState<StampTone>('accent');
  // 색을 고르는 건 컬러 테마일 때만이다. 흑백·하프톤에서는 포인트 색도 글씨색과 같은 흑백이다.
  const colored = theme.mode === 'color';
  return (
    <View style={styles.box}>
      <View style={styles.stars}>
        {Array.from({ length: MAX_STARS }, (_, index) => {
          const value = index + 1;
          const filled = value <= rating;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityLabel={`별 ${value}개`}
              accessibilityState={{ selected: value === rating }}
              onPress={() => setRating(value === rating ? value - 1 : value)}
              hitSlop={4}
              style={styles.star}
            >
              <Text style={[styles.glyph, { color: colored && tone === 'accent' ? theme.accent : theme.ink }]}>{filled ? '★' : '☆'}</Text>
            </Pressable>
          );
        })}
      </View>
      <Ink style={styles.caption}>{`${starsText(rating)}  ${rating} / ${MAX_STARS}`}</Ink>
      {colored && (
        <View style={styles.tones}>
          <Chip label="포인트 색" selected={tone === 'accent'} onPress={() => setTone('accent')} tall />
          <Chip label="흑백" selected={tone === 'ink'} onPress={() => setTone('ink')} tall />
        </View>
      )}
      <Chip label="별점 붙이기" selected onPress={() => onPick(rating, tone)} tall />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.lg, alignItems: 'center' },
  stars: { flexDirection: 'row', gap: space.xs },
  star: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: fontSize.display, lineHeight: 40 },
  caption: { textAlign: 'center' },
  tones: { flexDirection: 'row', gap: space.md },
});
