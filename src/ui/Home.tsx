import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { formatMoney } from '../domain/countries.ts';
import { ROLLCUT } from '../domain/rollcut.ts';
import type { TripCard } from '../domain/shelf.ts';
import { Chip, mono } from './Chip.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';

type Props = {
  current: TripCard | null;
  past: readonly TripCard[];
  /** 사진 목록을 읽기 전에는 여행을 바꾸지 않는다. */
  busy: boolean;
  notice: string;
  pinnedId: string | null;
  onNew: () => void;
  onOpen: (id: string) => void;
  /** 지금 여행을 고정하거나 푼다. */
  onPin: (id: string | null) => void;
  /** 보던 메인 페이지로 */
  onBack: () => void;
};

type CardProps = { card: TripCard; strong?: boolean; pinned: boolean; disabled: boolean; onPress: () => void };

function Card({ card, strong, pinned, disabled, onPress }: CardProps) {
  const theme = useTheme();
  const title = card.title || '제목 없는 여행';
  const period = !card.first ? '날짜 기록 없음' : card.first === card.last ? card.first : `${card.first} ~ ${card.last.slice(5)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`여행 열기 ${title}`}
      disabled={disabled}
      onPress={onPress}
      style={[styles.card, { backgroundColor: theme.paper, borderColor: strong ? theme.accent : theme.muted }]}
    >
      <Ink style={styles.cardTitle}>{pinned ? '★ ' : ''}{title}</Ink>
      <Ink muted style={styles.small}>{period}{card.dayCount > 1 ? ` · ${card.dayCount}일` : ''}</Ink>
      <View style={[styles.total, { borderColor: theme.muted }]}>
        <Ink muted style={styles.small}>총 지출</Ink>
        <View style={styles.amounts}>
          <Ink style={[styles.amount, { color: theme.accent }]}>{formatMoney(card.yen, 'JPY')}</Ink>
          {card.won !== 0 && <Ink muted style={styles.small}>원화 {formatMoney(card.won, 'KRW')}</Ink>}
        </View>
      </View>
    </Pressable>
  );
}

/** 아직 아무 기록도 없을 때의 첫 화면. 감열지 가운데에 롤컷이 있다. */
function Welcome({ notice, onStart }: { notice: string; onStart: () => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.screen, styles.welcome, { backgroundColor: theme.screen }]}>
      <View style={[styles.paper, { backgroundColor: theme.paper }]}>
        <Ink style={[receipt.title, { color: theme.accent }]}>RECEIPT CUT</Ink>
        <Ink muted style={receipt.center}>영수증을 오려 붙이는 여행일지</Ink>
        <Rule />
        <Ink style={styles.rollcut}>{ROLLCUT}</Ink>
        <Rule />
        {!!notice && <Ink style={[receipt.center, { color: theme.error }]}>{notice}</Ink>}
        <Pressable accessibilityRole="button" onPress={onStart} style={[styles.add, { backgroundColor: theme.accent }]}>
          <Ink style={[styles.addText, { color: theme.onAccent }]}>여행 시작하기</Ink>
        </Pressable>
      </View>
    </View>
  );
}

/** 앱을 열면 먼저 보이는 화면. 새 여행을 만들거나 지난 여행의 영수증을 펼친다. */
export function Home({ current, past, busy, notice, pinnedId, onNew, onOpen, onPin, onBack }: Props) {
  const theme = useTheme();
  if (!busy && !current && past.length === 0) return <Welcome notice={notice} onStart={onBack} />;
  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.head, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink style={[receipt.title, { color: theme.accent }]}>RECEIPT CUT</Ink>
        <Ink muted style={receipt.center}>영수증을 오려 붙이는 여행일지</Ink>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {!!notice && <Ink style={[receipt.center, { color: theme.error }]}>{notice}</Ink>}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onNew}
          style={[styles.add, { backgroundColor: theme.accent }]}
        >
          <Ink style={[styles.addText, { color: theme.onAccent }]}>+ 새 여행 추가</Ink>
        </Pressable>
        {current && (
          <>
            <Ink style={styles.heading}>지금 여행</Ink>
            <Card card={current} strong pinned={current.id === pinnedId} disabled={busy} onPress={() => onOpen(current.id)} />
            <Chip
              label={current.id === pinnedId ? '★ 고정 해제' : '☆ 이 여행 고정'}
              selected={current.id === pinnedId}
              onPress={() => onPin(current.id === pinnedId ? null : current.id)}
              tall
            />
            <Ink muted style={receipt.center}>{'고정하면 앱을 열 때 이 목록 대신\n여행의 메인 페이지로 바로 갑니다'}</Ink>
          </>
        )}
        <Ink style={styles.heading}>지난 여행</Ink>
        {past.length === 0 && <Ink muted style={receipt.center}>아직 지난 여행이 없습니다</Ink>}
        {past.map((card) => (
          <Card key={card.id} card={card} pinned={card.id === pinnedId} disabled={busy} onPress={() => onOpen(card.id)} />
        ))}
      </ScrollView>
      <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Pressable accessibilityRole="button" onPress={onBack} style={[styles.back, { borderColor: theme.accent }]}>
          <Ink style={styles.addText}>메인 페이지로 돌아가기</Ink>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  welcome: { justifyContent: 'center', padding: 24 },
  paper: { width: '100%', maxWidth: 360, alignSelf: 'center', padding: 20, gap: 8 },
  rollcut: { alignSelf: 'center', fontFamily: mono, fontSize: 30, lineHeight: 40, marginVertical: 24 },
  head: { borderBottomWidth: 2, paddingTop: Platform.OS === 'web' ? 20 : 52, paddingBottom: 14, gap: 2 },
  content: { width: '100%', maxWidth: 400, alignSelf: 'center', padding: 16, gap: 10 },
  add: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: mono, fontSize: 16, fontWeight: '700' },
  heading: { fontFamily: mono, fontSize: 13, fontWeight: '700', marginTop: 8 },
  card: { borderWidth: 1, padding: 12, gap: 4 },
  cardTitle: { fontFamily: mono, fontSize: 16, fontWeight: '700' },
  small: { fontFamily: mono, fontSize: 12 },
  total: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8,
    borderTopWidth: 1, borderStyle: 'dashed', paddingTop: 6, marginTop: 4,
  },
  amounts: { alignItems: 'flex-end' },
  amount: { fontFamily: mono, fontSize: 18, fontWeight: '700' },
  bar: { borderTopWidth: 2, paddingTop: 6, paddingHorizontal: 12, paddingBottom: Platform.OS === 'web' ? 6 : 18 },
  back: { minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
