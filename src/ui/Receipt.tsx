import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, Text, View, type TextProps } from 'react-native';

import { formatMoney } from '../domain/countries.ts';
import { maskMoney } from '../domain/mask.ts';
import { categoryNames } from '../domain/trip.ts';
import type { WalletEvent } from '../domain/types.ts';
import { boldFace, mono } from './Chip.tsx';
import { print } from './japaneseFace.tsx';
import { useTheme } from './theme.ts';
import { fontSize, space, palette } from './tokens.ts';

/** 공유용 미리보기에서 금액을 가릴지 */
export const HideMoney = createContext(false);

/** 금액을 가리는 중이면 글자 속 금액을 바꿔 돌려주는 함수를 만든다. */
export function useMoneyText() {
  const hidden = useContext(HideMoney);
  return (node: ReactNode): ReactNode => {
    if (!hidden) return node;
    // JSX에서 나뉜 글자는 이어 붙여야 기호와 숫자를 함께 가릴 수 있다.
    const parts = Array.isArray(node) ? node : [node];
    const plain = parts.every((p) => typeof p === 'string' || typeof p === 'number');
    return plain ? maskMoney(parts.join('')) : node;
  };
}

/** 테마의 글자색을 따르는 글자 */
export function Ink({ style, muted, children, ...props }: TextProps & { muted?: boolean }) {
  const theme = useTheme();
  const shown = useMoneyText();

  // 아이폰은 한글을 낱말 단위로 줄 바꿈한다. 웹은 ScrollStyle.tsx가 맡는다.
  return (
    <Text lineBreakStrategyIOS="hangul-word" {...props} style={[{ color: muted ? theme.muted : theme.ink, fontFamily: mono }, style]}>
      {print(shown(children), style)}
    </Text>
  );
}

/** small이면 연한 색의 조금 작은 글씨로 보조 줄처럼 보인다. */
export function Row({ label, value, bold, small }: { label: string; value: string; bold?: boolean; small?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Ink muted={small} style={[styles.text, styles.label, bold && styles.bold, small && styles.small]}>{label}</Ink>
      <Ink muted={small} style={[styles.text, styles.value, bold && styles.bold, bold && { color: theme.accent }, small && styles.small]}>{value}</Ink>
    </View>
  );
}

/** 금액 한 줄과 원화로 약 얼마인지. */
export function Amount({ label, value, about, bold }: { label: string; value: string; about?: string | null; bold?: boolean }) {
  return (
    <View>
      <Row label={label} value={value} bold={bold} />
      {!!about && <Ink muted style={styles.about}>{about}</Ink>}
    </View>
  );
}

export const Rule = () => <View style={styles.rule} />;

/** 준비한 현금 가운데 현금으로 쓴 비율. 금액을 숨기면 비율도 보이지 않게 막대를 뺀다. */
export function UsageBar({ ratio }: { ratio: number }) {
  const theme = useTheme();
  const hidden = useContext(HideMoney);
  if (hidden) return null;
  return (
    <View style={[styles.track, { borderColor: theme.ink }]}>
      <View style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%`, backgroundColor: theme.accent }} />
    </View>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Ink style={[styles.center, { color: theme.accent }]}>{children}</Ink>;
}

export function describe(event: WalletEvent): string {
  switch (event.kind) {
    case 'openingCash':
      return `${event.date} 준비한 현금`;
    case 'exchange':
      return `${event.date} 환전 (낸 돈 ${formatMoney(event.krw, 'KRW')})`;
    case 'reexchange':
      return `${event.date} 재환전 (받은 돈 ${formatMoney(event.krw, 'KRW')})`;
    case 'spend': {
      const category = event.category ? categoryNames[event.category] : '';
      const title = [category, event.memo].filter(Boolean).join(' ') || '지출';
      return `${event.date} ${title} [${event.method === 'card' ? '카드' : '현금'}]`;
    }
  }
}

export const styles = StyleSheet.create({
  title: { ...boldFace, fontSize: fontSize.title, textAlign: 'center' },
  center: { fontFamily: mono, fontSize: fontSize.body, lineHeight: 19, textAlign: 'center' },
  rule: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: palette.rule, marginVertical: space.md },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.lg },
  label: { flex: 1, minWidth: 0 },
  value: { flexShrink: 1, maxWidth: '60%', textAlign: 'right' },
  about: { fontFamily: mono, fontSize: fontSize.small, lineHeight: 17, textAlign: 'right' },
  text: { fontFamily: mono, fontSize: fontSize.body },
  bold: { ...boldFace, fontSize: fontSize.strong },
  small: { fontSize: fontSize.small },
  track: { height: 8, borderWidth: 1, flexDirection: 'row' },
});
