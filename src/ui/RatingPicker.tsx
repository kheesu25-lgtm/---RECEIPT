import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MAX_STARS, starsText } from '../domain/rating.ts';
import { Chip } from './Chip.tsx';
import { Ink } from './Receipt.tsx';
import { useTheme } from './theme.ts';

/** 별 5개 만점으로 점수를 고르고 영수증에 붙인다. 같은 별을 다시 누르면 한 점 내려간다. */
export function RatingPicker({ onPick }: { onPick: (rating: number) => void }) {
  const theme = useTheme();
  const [rating, setRating] = useState(5);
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
              <Text style={[styles.glyph, { color: theme.accent }]}>{filled ? '★' : '☆'}</Text>
            </Pressable>
          );
        })}
      </View>
      <Ink style={styles.caption}>{`${starsText(rating)}  ${rating} / ${MAX_STARS}`}</Ink>
      <Chip label="별점 붙이기" selected onPress={() => onPick(rating)} tall />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12, alignItems: 'center' },
  stars: { flexDirection: 'row', gap: 4 },
  star: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: 34, lineHeight: 40 },
  caption: { textAlign: 'center' },
});
