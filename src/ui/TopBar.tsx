import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { formatMoney } from '../domain/countries.ts';
import { broughtKrw, broughtSplit, rateNote } from '../domain/rate.ts';
import { myShareOf } from '../domain/split.ts';
import { daySummary, isPrepaid, spentOf } from '../domain/trip.ts';
import type { WalletEvent } from '../domain/types.ts';
import { runWallet } from '../domain/wallet.ts';
import { boldFace, Chip, mono } from './Chip.tsx';
import { Amount, describe, Ink, Row, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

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
  /** 여행 단계 선택 화면으로 */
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
  // 그날의 내역을 최신순으로 보여준다. 시각이 같거나 없으면 나중에 입력한 기록이 먼저다.
  const ledger = events
    .filter((e) => e.date === summaryDate && e.currency === 'JPY')
    .reverse()
    .sort((a, b) => (b.time || '99:99').localeCompare(a.time || '99:99'))
    .map((e) => ({
      e,
      sign: e.kind === 'exchange' || e.kind === 'openingCash' ? 1 : -1,
      value: e.kind === 'spend' ? myShareOf(e) : e.amount,
    }));
  // 사전 설정: 남은 현금 대신 사전 비용을 먼저 보인다.
  const pre = tab === 'pre';
  // 전체 영수증은 이미 길어서 남은 현금·상세보기를 두지 않는다. 내역은 일차 탭과 사전 설정에서 본다.
  const canOpen = tab !== 'all';
  const prepaidEvents = events.filter(isPrepaid);
  const prepaidTotals = [...runWallet(prepaidEvents)].filter(([, w]) => w.prepaidSpent !== 0);
  const prepaidText = prepaidTotals.length === 0 ? yen(0) : prepaidTotals.map(([c, w]) => formatMoney(w.prepaidSpent, c)).join(' · ');
  const openingCash = events.filter((e) => e.kind === 'openingCash' || (e.kind === 'exchange' && e.date < (days[0] ?? '')));
  const dayExchanged =ledger.reduce((sum, row) => sum + (row.sign > 0 ? row.value : 0), 0);
  const broughtWon = broughtKrw(events, 'JPY');
  const split = broughtSplit(events, 'JPY', days[0] ?? '');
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
          <Pressable accessibilityRole="button" accessibilityLabel="여행 단계로" onPress={onHome} style={styles.home}>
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
        {canOpen && <View style={styles.summary}>
          {canOpen && <View style={styles.balanceRow}>
            <View style={styles.balanceText}>
              <Ink muted style={styles.caption}>{pre ? '사전 비용' : '남은 현금'}</Ink>
              <Ink style={[styles.balance, { color: theme.accent }]}>{pre ? prepaidText : yen(wallet?.balance ?? 0)}</Ink>
            </View>
            {canOpen && <Pressable
              accessibilityRole="button"
              accessibilityLabel={pre ? '사전 비용 상세보기' : '지출 상세보기'}
              accessibilityState={{ expanded: open }}
              hitSlop={8}
              onPress={() => setOpen((on) => !on)}
              style={styles.more}
            >
              <Ink style={[styles.caption, { color: theme.accent }]}>{open ? '접기 ▴' : pre ? '사전 비용 상세보기 ▾' : '지출 상세보기 ▾'}</Ink>
            </Pressable>}
          </View>}
          {canOpen && <View style={styles.dayRow}>
            {pre ? (
              <>
                <Ink muted style={styles.caption}>준비한 현금</Ink>
                <Ink style={[styles.dayFigure, { color: theme.accent }]}>{`+ ${yen(openingCash.reduce((sum, e) => sum + (e.currency === 'JPY' ? e.amount : 0), 0))}`}</Ink>
              </>
            ) : (
              <>
                <Ink muted style={styles.caption}>{dayIndex < 0 ? '오늘' : `${dayIndex + 1}일차`}</Ink>
                <Ink style={styles.dayFigure}>{`− ${yen(spent)}`}</Ink>
                {dayExchanged > 0 && <Ink style={[styles.dayFigure, { color: theme.accent }]}>{`+ ${yen(dayExchanged)}`}</Ink>}
              </>
            )}
          </View>}
        </View>}
        {canOpen && open && pre && (
          <View style={styles.detail}>
            <Ink muted style={styles.caption}>사전 비용 내역</Ink>
            {prepaidEvents.length === 0 && <Ink muted style={receipt.center}>아직 사전 비용이 없습니다</Ink>}
            {prepaidEvents.map((e, i) => (
              <View key={e.id ?? i} style={styles.ledgerRow}>
                <Ink style={styles.ledgerName}>{describe(e).replace(/^\S+\s/, '')}</Ink>
                <Ink style={styles.ledgerValue}>{`− ${formatMoney(e.amount, e.currency)}`}</Ink>
              </View>
            ))}
            {openingCash.length > 0 && <View style={[styles.rule, { borderColor: theme.accent }]} />}
            {openingCash.map((e, i) => (
              <View key={e.id ?? i} style={styles.ledgerRow}>
                <Ink style={styles.ledgerName}>준비한 현금</Ink>
                <Ink style={[styles.ledgerValue, { color: theme.accent }]}>{`+ ${formatMoney(e.amount, e.currency)}`}</Ink>
              </View>
            ))}
          </View>
        )}
        {canOpen && open && !pre && (
          <View style={styles.detail}>
            <Ink muted style={styles.caption}>{dayIndex < 0 ? '오늘 내역' : `${dayIndex + 1}일차 내역`}</Ink>
            {ledger.length === 0 && <Ink muted style={receipt.center}>이날 기록이 없습니다</Ink>}
            {ledger.map(({ e, sign, value }, i) => (
              <View key={e.id ?? i} style={styles.ledgerRow}>
                <Ink style={styles.ledgerName}>{describe(e).replace(/^\S+\s/, '')}</Ink>
                <Ink style={[styles.ledgerValue, sign > 0 && { color: theme.accent }]}>
                  {`${sign > 0 ? '+' : '−'} ${yen(value)}`}
                </Ink>
              </View>
            ))}
            <View style={[styles.rule, { borderColor: theme.accent }]} />
            <Row label="누적 총지출" value={`− ${yen(wallet ? spentOf(wallet) : 0)}`} />
            <View style={[styles.rule, { borderColor: theme.accent }]} />
            {split.during > 0 && <Row small label="출발 전 준비한 현금" value={`+ ${yen(split.before)}`} />}
            {split.during > 0 && <Row small label="여행 중 환전" value={`+ ${yen(split.during)}`} />}
            <Amount label="준비한 현금 합계" value={`+ ${yen(wallet?.brought ?? 0)}`} about={broughtWon === null ? null : `원화 ${formatMoney(broughtWon, 'KRW')}`} />
            {!!wallet?.lentCash && <Row label="친구 몫 대신 낸 현금" value={yen(wallet.lentCash)} />}
            {!!wallet?.borrowedCash && <Row label="친구가 내 준 현금" value={yen(wallet.borrowedCash)} />}
            {money.length === 0 && <Ink muted style={receipt.center}>아직 환전·준비한 현금 기록이 없습니다</Ink>}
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
  bar: { borderBottomWidth: 2, paddingTop: topPad(4), paddingBottom: space.xs, paddingHorizontal: space.lg },
  inner: { width: '100%', maxWidth: 400, alignSelf: 'center', gap: space.xs },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  side: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  right: { alignItems: 'flex-end' },
  home: { flexShrink: 1, minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  title: { ...boldFace, fontSize: fontSize.body, lineHeight: 20 },
  chevronBox: { width: 22, height: 20, alignItems: 'center', justifyContent: 'center' },
  chevron: { width: 10, height: 10, borderLeftWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '45deg' }] },
  action: { minHeight: 32, justifyContent: 'center' },
  actionText: { fontFamily: mono, fontSize: fontSize.body },
  tabs: { flexDirection: 'row', gap: space.xs },
  strip: { flex: 1 },
  dayTabs: { gap: space.xs },
  tab: { minHeight: 36, paddingHorizontal: space.xl, alignItems: 'center', justifyContent: 'center' },
  tabText: { ...boldFace, fontSize: fontSize.body },
  plus: { ...boldFace, fontSize: fontSize.title, lineHeight: 24 },
  detail: { gap: space.xs },
  // 이름과 금액을 한 줄에 놓아 낮추되, 줄 전체를 눌러 펼친다.
  summary: { gap: 2, paddingHorizontal: space.md, paddingVertical: space.xs },
  balanceRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md },
  more: { minHeight: 32, justifyContent: 'center', paddingLeft: space.md },
  balanceText: { flexShrink: 1, gap: 0 },
  balance: { ...boldFace, fontSize: fontSize.display, lineHeight: 34 },
  dayRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.lg },
  dayFigure: { ...boldFace, fontSize: fontSize.body },
  caption: { fontFamily: mono, fontSize: fontSize.small },
  ledgerRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  ledgerName: { flex: 1, minWidth: 0, fontSize: fontSize.body },
  ledgerValue: { ...boldFace, fontSize: fontSize.body },
  rule: { borderTopWidth: 1, borderStyle: 'dashed', marginVertical: 2 },
});
