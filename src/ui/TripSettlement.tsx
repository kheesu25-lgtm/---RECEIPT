import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { formatMoney } from '../domain/countries.ts';
import { dayLabel } from '../domain/roll.ts';
import type { Memory } from '../domain/saved.ts';
import { buildStatement, toCsv, toHtml } from '../domain/statement.ts';
import { toXlsx } from '../domain/xlsx.ts';
import { topicLabel, topicTotals, topicWayText } from '../domain/topics.ts';
import type { Trip } from '../domain/trip.ts';
import type { WalletEvent } from '../domain/types.ts';
import { exportBytes, exportPdf } from './exportFile';
import { DayExpenseRows } from './DayExpenseRows.tsx';
import { PageBody, type PageData } from './pages.tsx';
import { Ink, Row, Rule, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { EventRow, PlanRow, timelineRows, type TimelineActions } from './Timeline.tsx';
import { TripWrapUp } from './TripWrapUp.tsx';
import { fontSize, space } from './tokens.ts';

export function TripSettlement({ currency, events, trip, dayNames, memories, dataFor, actions, onBack, onShare, onAddMemory, onRemoveMemory, onSaveReview }: {
  currency: string;
  events: readonly WalletEvent[];
  trip: Trip;
  dayNames: Readonly<Record<string, string>>;
  memories: readonly Memory[];
  onAddMemory: (text: string) => void;
  onRemoveMemory: (id: string) => void;
  onSaveReview: (review: string, rating: number) => void;
  dataFor: (page: string) => PageData;
  actions: TimelineActions;
  onBack: () => void;
  onShare: () => void;
}) {
  const theme = useTheme();
  const [note, setNote] = useState('');
  const total = dataFor('total');
  const topics = topicTotals(total.events, currency);
  const topicSum = topics.reduce((sum, t) => sum + t.amount, 0);
  const body = (data: PageData) => (
    <PageBody {...data} withPending settlement
      entries={(events) => events.map((event) => (
        <EventRow key={event.id} event={event} actions={actions}
          dated={data.page === 'pre'} timed={events.some((item) => !!item.time)} />
      ))}
      photosAt={() => null}
      timeline={(items) => timelineRows(items, actions)}
      schedule={(plans) => plans.map((plan) => <PlanRow key={plan.id} plan={plan} actions={actions} date={plan.date.slice(5)} />)}
    />
  );
  const sectionTitle = (label: string) =>
    <Ink accessibilityRole="header" style={[receipt.title, { color: theme.accent }]}>{label}</Ink>;

  const taxFree = events
    .flatMap((e) => (e.kind === 'spend' && e.taxFree && !e.prepaid && e.currency === currency ? [e] : []))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
  const exportStatement = async (format: 'pdf' | 'xlsx' | 'csv') => {
    setNote('만드는 중…');
    try {
      const statement = buildStatement({ events, trip, currency, dayNames, memories });
      const name = `receipt-cut-statement-${trip.startDate || 'trip'}`;
      if (format === 'pdf') await exportPdf(name, toHtml(statement), statement);
      else if (format === 'csv') await exportBytes(`${name}.csv`, new TextEncoder().encode(toCsv(statement)), 'text/csv', 'public.comma-separated-values-text');
      else await exportBytes(`${name}.xlsx`, toXlsx(statement.sheets), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'org.openxmlformats.spreadsheetml.sheet');
      setNote(format === 'pdf' ? `${name}.pdf를 만들었어요. 브라우저의 다운로드 폴더를 확인하세요` : `${name}.${format}을(를) 만들었어요. 브라우저의 다운로드 폴더를 확인하세요`);
    } catch (error) {
      setNote(error instanceof Error ? error.message : '내보내지 못했어요');
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.header, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <View style={styles.headerActions}>
          <Pressable accessibilityRole="button" onPress={onBack} style={styles.action}><Ink>‹ 나의 여행</Ink></Pressable>
          <Pressable accessibilityRole="button" onPress={onShare} style={styles.action}><Ink>경비 공유</Ink></Pressable>
        </View>
        {sectionTitle('총 정산')}
        {!!total.trip.title && <Ink muted style={receipt.center}>{total.trip.title}</Ink>}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.paper, { backgroundColor: theme.paper }]}>{body(total)}</View>
        {topics.length > 0 && (
          <View style={[styles.paper, { backgroundColor: theme.paper }]}>
            {sectionTitle('항목별 지출')}
            <Ink muted style={receipt.center}>여행 중 지출(사전 비용 제외), 내 몫 기준</Ink>
            <Rule />
            {topics.map((t) => {
              const ratio = topicSum > 0 ? Math.max(0, t.amount / topicSum) : 0;
              return (
                <View key={t.topic} style={styles.topic} accessibilityLabel={`${topicLabel(t.topic)} ${formatMoney(t.amount, currency)}, ${Math.round(ratio * 100)}%, ${t.count}건`}>
                  <Row label={`${topicLabel(t.topic)} · ${t.count}건`} value={formatMoney(t.amount, currency)} />
                  <Ink muted style={styles.way}>{topicWayText(t, currency)}</Ink>
                  <View style={styles.barRow}>
                    <View style={[styles.track, { borderColor: theme.muted }]}>
                      <View style={[styles.bar, { width: `${Math.round(ratio * 100)}%`, backgroundColor: t.topic === 'none' ? theme.muted : theme.accent }]} />
                    </View>
                    <Ink muted style={styles.percent}>{Math.round(ratio * 100)}%</Ink>
                  </View>
                </View>
              );
            })}
            {topics.some((t) => t.topic === 'none') && (
              <Ink muted style={receipt.center}>미분류는 영수증 줄의 이름을 눌러 수정에서 항목을 고를 수 있어요.</Ink>
            )}
          </View>
        )}
        <View style={[styles.paper, { backgroundColor: theme.paper }]}>
          {sectionTitle('사전 비용')}
          <Rule />
          {body(dataFor('pre'))}
        </View>
        <View style={[styles.paper, { backgroundColor: theme.paper }]}>
          {sectionTitle('일자별 상세 내역')}
          {total.days.map((date) => (
              <View key={date} style={styles.day}>
                <Rule />
                {sectionTitle(dayLabel(total.days, date))}
                <Ink muted style={receipt.center}>{date}</Ink>
                <DayExpenseRows events={total.events} date={date} currency={currency} />
              </View>
          ))}
        </View>
        <TripWrapUp currency={currency} taxFree={taxFree} memories={memories} review={trip.review ?? ''} rating={trip.rating ?? 0}
          onAddMemory={onAddMemory} onRemoveMemory={onRemoveMemory} onSaveReview={onSaveReview}
          onExport={(format) => { void exportStatement(format); }} note={note} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingTop: topPad(8), paddingHorizontal: space.xl, paddingBottom: space.lg, borderBottomWidth: 2, gap: space.xs },
  headerActions: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  action: { minHeight: 44, justifyContent: 'center' },
  content: { padding: space.xxl, gap: space.xl },
  paper: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: space.xl, gap: space.sm },
  day: { gap: space.sm },
  topic: { gap: 2 },
  way: { fontSize: fontSize.body },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  track: { flex: 1, height: 8, borderWidth: 1 },
  bar: { height: '100%' },
  percent: { width: 40, textAlign: 'right', fontSize: fontSize.body },
});
