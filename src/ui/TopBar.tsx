import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { formatMoney } from '../domain/countries.ts';
import { broughtKrw, rateNote } from '../domain/rate.ts';
import { daySummary, spentOf } from '../domain/trip.ts';
import type { WalletEvent } from '../domain/types.ts';
import { runWallet } from '../domain/wallet.ts';
import { boldFace, Chip, mono } from './Chip.tsx';
import { Amount, describe, Ink, Row, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';

type Props = {
  days: readonly string[];
  /** 고른 탭: 'all' 또는 'day:<날짜>'. 지금까지 정산처럼 탭 밖 화면이면 빈 글자 */
  tab: string;
  events: readonly WalletEvent[];
  today: string;
  onTab: (tab: string) => void;
  onEdit: () => void;
  onShare: () => void;
  onSettle: () => void;
  /** 일차 탭 끝의 +. 더 늘릴 수 없으면 없다. */
  onAddDay?: () => void;
  /** 여행 목록이 있는 앞 화면으로 */
  onHome: () => void;
};

const yen = (value: number) => formatMoney(value, 'JPY');

/** 여행 편집·공유, 전체와 일차 탭, 오늘 지출과 남은 현금. 요약을 누르면 지갑을 펼친다. */
export function TopBar({ days, tab, events, today, onTab, onEdit, onShare, onSettle, onAddDay, onHome }: Props) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const dayIndex = days.findIndex((date) => `day:${date}` === tab);
  const summaryDate = days[dayIndex] ?? today;
  const spent = spentOf(daySummary(events, 'JPY', summaryDate).today);
  const wallet = runWallet(events).get('JPY');
  const money = events.filter((e) => e.kind !== 'spend');
  const broughtWon = broughtKrw(events, 'JPY');
  // 위 막대의 선을 줄이려고 테두리 없이 글자만 둔다.
  const action = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={styles.action}>
      <Ink style={styles.actionText}>{label}</Ink>
    </Pressable>
  );
  const button = (id: string, label: string) => (
    <Pressable
      key={id}
      accessibilityRole="button"
      accessibilityState={{ selected: id === tab }}
      onPress={() => onTab(id)}
      onLayout={(e) => {
        spots.current.set(id, e.nativeEvent.layout.x);
        setPlaced((n) => n + 1);
      }}
      style={[styles.tab, id === tab && { backgroundColor: theme.accent }]}
    >
      <Ink style={[styles.tabText, id === tab && { color: theme.onAccent }]}>{label}</Ink>
    </Pressable>
  );

  // 고른 탭이 화면 밖에 있으면 보이는 곳으로 넘긴다. 탭의 위치는 그려진 뒤에 알 수 있다.
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const spots = useRef(new Map<string, number>());
  const [placed, setPlaced] = useState(0);
  useEffect(() => {
    // 고른 일차 바로 앞 탭부터 보이게 해 글자가 반쯤 잘리지 않게 한다.
    const at = days.findIndex((date) => `day:${date}` === tab);
    const x = at < 0 ? undefined : spots.current.get(`day:${days[Math.max(at - 1, 0)]}`);
    if (x !== undefined) strip.current?.scrollTo({ x, animated: false });
  }, [tab, placed]);

  return (
    <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
      <View style={styles.inner}>
        <View style={styles.line}>
          {/* 양옆의 폭을 같게 두어 제목이 화면 가운데에 온다. */}
          <View style={styles.side}>
            {action('여행 편집', onEdit)}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="여행 목록으로" onPress={onHome} style={styles.home}>
            {/* 꺾쇠는 글꼴마다 높이가 달라 선으로 그려 제목의 가운데에 맞춘다. */}
            <View style={styles.chevronBox}>
              <View style={[styles.chevron, { borderColor: theme.accent }]} />
            </View>
            <Ink style={[receipt.center, styles.title, { color: theme.accent }]}>receipt cut</Ink>
            {/* 꺾쇠만큼 오른쪽도 비워 글자가 정확히 가운데에 온다. */}
            <View style={styles.chevronBox} />
          </Pressable>
          <View style={[styles.side, styles.right]}>
            {action('공유', onShare)}
          </View>
        </View>
        <View style={styles.tabs}>
          {/* 전체는 늘 보이게 두고 일차만 가로로 넘긴다. */}
          {button('all', '전체')}
          <ScrollView
            ref={strip}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.strip}
            contentContainerStyle={styles.dayTabs}
          >
            {days.map((date, i) => button(`day:${date}`, `${i + 1}일차`))}
            {onAddDay && (
              <Pressable accessibilityRole="button" accessibilityLabel="일차 추가" onPress={onAddDay} style={styles.tab}>
                <Ink style={[styles.plus, { color: theme.accent }]}>+</Ink>
              </Pressable>
            )}
          </ScrollView>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="경비 요약"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((on) => !on)}
        >
          <View style={styles.summary}>
            <View style={styles.figure}>
              <Ink muted style={styles.caption}>{dayIndex < 0 ? '오늘 지출' : `${dayIndex + 1}일차 지출`}</Ink>
              <Ink style={styles.amount}>{yen(spent)}</Ink>
            </View>
            <View style={styles.figure}>
              <Ink muted style={styles.caption}>남은 현금</Ink>
              <Ink style={[styles.amount, { color: theme.accent }]}>{yen(wallet?.balance ?? 0)}</Ink>
            </View>
            <Ink muted style={receipt.center}>{open ? '▴' : '▾'}</Ink>
          </View>
        </Pressable>
        {open && (
          <View style={styles.detail}>
            <Row label="누적 총지출" value={yen(wallet ? spentOf(wallet) : 0)} />
            <Amount label="가져간 돈 합계" value={yen(wallet?.brought ?? 0)} about={broughtWon === null ? null : `원화 ${formatMoney(broughtWon, 'KRW')}`} />
            {!!wallet?.lentCash && <Row label="친구 몫 대신 낸 현금" value={yen(wallet.lentCash)} />}
            {!!wallet?.borrowedCash && <Row label="친구가 내 준 현금" value={yen(wallet.borrowedCash)} />}
            {money.length === 0 && <Ink muted style={receipt.center}>아직 환전·가져간 돈 기록이 없습니다</Ink>}
            {money.map((e, i) => (
              <Amount key={e.id ?? i} label={describe(e).slice(5)} value={formatMoney(e.amount, e.currency)} about={rateNote(e)} />
            ))}
            <Chip
              label="지금까지 정산"
              selected={false}
              onPress={() => {
                setOpen(false);
                onSettle();
              }}
            />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 2, paddingTop: topPad(4), paddingBottom: 4, paddingHorizontal: 12 },
  inner: { width: '100%', maxWidth: 400, alignSelf: 'center', gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  side: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  right: { alignItems: 'flex-end' },
  home: { flexShrink: 1, minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  title: { ...boldFace, fontSize: 15, lineHeight: 20 },
  chevronBox: { width: 22, height: 20, alignItems: 'center', justifyContent: 'center' },
  chevron: { width: 10, height: 10, borderLeftWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '45deg' }] },
  action: { minHeight: 32, justifyContent: 'center' },
  actionText: { fontFamily: mono, fontSize: 13 },
  tabs: { flexDirection: 'row', gap: 4 },
  strip: { flex: 1 },
  dayTabs: { gap: 4 },
  tab: { minHeight: 36, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  tabText: { ...boldFace, fontSize: 14 },
  plus: { ...boldFace, fontSize: 20, lineHeight: 24 },
  detail: { gap: 4 },
  // 이름과 금액을 한 줄에 놓아 낮추되, 줄 전체를 눌러 펼친다.
  summary: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingHorizontal: 8,
  },
  figure: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'center', columnGap: 6 },
  caption: { fontFamily: mono, fontSize: 11, textAlign: 'center' },
  amount: { ...boldFace, maxWidth: '100%', fontSize: 16, textAlign: 'center' },
});
