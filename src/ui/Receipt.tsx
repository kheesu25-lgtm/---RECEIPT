import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type TextProps } from 'react-native';

import { formatMoney } from '../domain/countries.ts';
import type { WalletEvent } from '../domain/types.ts';
import { mono } from './Chip.tsx';
import { useTheme } from './theme.ts';

/** 테마의 글자색을 따르는 글자 */
export function Ink({ style, muted, ...props }: TextProps & { muted?: boolean }) {
  const theme = useTheme();
  return <Text {...props} style={[{ color: muted ? theme.muted : theme.ink }, style]} />;
}

export function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Ink style={[styles.text, styles.label, bold && styles.bold]}>{label}</Ink>
      <Ink style={[styles.text, bold && styles.bold, bold && { color: theme.accent }]}>{value}</Ink>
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

export function Heading({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Ink style={[styles.center, { color: theme.accent }]}>{children}</Ink>;
}

export function describe(event: WalletEvent): string {
  switch (event.kind) {
    case 'openingCash':
      return `${event.date} 가져간 돈`;
    case 'exchange':
      return `${event.date} 환전 (낸 돈 ${formatMoney(event.krw, 'KRW')})`;
    case 'reexchange':
      return `${event.date} 재환전 (받은 돈 ${formatMoney(event.krw, 'KRW')})`;
    case 'spend': {
      const category = event.category === 'flight' ? '비행기' : event.category === 'lodging' ? '숙소' : '';
      const title = [category, event.memo].filter(Boolean).join(' ') || '지출';
      return `${event.date} ${title} [${event.method === 'card' ? '카드' : '현금'}]`;
    }
  }
}

export const styles = StyleSheet.create({
  title: { fontFamily: mono, fontSize: 22, fontWeight: '700', textAlign: 'center' },
  center: { fontFamily: mono, fontSize: 13, textAlign: 'center' },
  rule: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#777', marginVertical: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  label: { flex: 1 },
  about: { fontFamily: mono, fontSize: 12, textAlign: 'right' },
  text: { fontFamily: mono, fontSize: 14 },
  bold: { fontWeight: '700', fontSize: 16 },
});
