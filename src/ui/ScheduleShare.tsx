import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';

import type { Plan } from '../domain/plan.ts';
import { dayText } from '../domain/trip.ts';
import { Barcode } from './Barcode.tsx';
import { Chip } from './Chip.tsx';
import { compactReceipt } from './compactReceipt.ts';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { saveImage } from './saveImage';
import { StickerScreen } from './StickerScreen.tsx';
import { ScheduleGutter } from './Timeline.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { TornEdge } from './TornEdge.tsx';
import { fontSize, space } from './tokens.ts';

/** 오려 둔 영수증 한 장. 일정 사이에 시각 순으로 끼워 넣는다. */
export type SchedulePiece = { id: string; date: string; time: string; name: string };

type Props = {
  plans: readonly Plan[];
  pieces?: readonly SchedulePiece[];
  days: readonly string[];
  dayNames: Readonly<Record<string, string>>;
  date: string;
  tripTitle?: string;
  onClose: () => void;
};

type Row = { id: string; time: string; text: string; done: boolean; receipt: boolean };
type Section = { date: string; label: string; rows: Row[] };
const PLAN_GAP = 6;
const STICKER_PLAN_GAP = 4;

function SchedulePaper({ title, tripTitle, sections, sticker = false }: {
  title: string;
  tripTitle?: string;
  sections: Section[];
  sticker?: boolean;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const planGap = sticker ? STICKER_PLAN_GAP : PLAN_GAP;
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <View style={[styles.paper, sticker && styles.smallPaper, { backgroundColor: theme.paper }]}>
        <Ink style={[sticker ? styles.smallTitle : receipt.title, { color: theme.accent }]}>RECEIPT CUT</Ink>
        <Ink style={receipt.center}>{title}</Ink>
        {!!tripTitle && <Ink muted style={receipt.center}>{tripTitle}</Ink>}
        <Rule />
        {sections.length ? sections.map((section, sectionIndex) => (
          <View key={section.date} style={styles.section}>
            {sectionIndex > 0 && <Rule />}
            <Ink style={[receipt.bold, sticker && styles.smallDate, { color: theme.accent }]}>{section.label}</Ink>
            {!section.rows.length && <Ink muted style={receipt.center}>아직 일정이 없어요.</Ink>}
            <View style={[styles.timeline, { gap: planGap }, sticker && styles.smallTimeline]}>
              {section.rows.map((row, index) => (
                <View key={row.id} style={styles.plan}
                  accessibilityLabel={`${row.time ? `${row.time} ` : ''}${row.receipt ? '영수증 ' : ''}${row.text} ${row.done ? '완료' : '예정'}`}>
                  <ScheduleGutter dot done={row.done} above={index > 0}
                    below={index < section.rows.length - 1} gap={planGap} />
                  <Ink muted style={[receipt.text, receipt.small, styles.time, sticker && styles.smallTime]}>{row.time || '·'}</Ink>
                  <Ink style={[receipt.text, sticker && receipt.small, styles.name]}>{row.receipt ? `▤ ${row.text}` : row.text}</Ink>
                </View>
              ))}
            </View>
          </View>
        )) : <Ink muted style={receipt.center}>아직 일정이 없어요.</Ink>}
        <Barcode />
      </View>
      <TornEdge width={width} color={theme.paper} depth={11} />
    </View>
  );
}

export function ScheduleShare({ plans, pieces = [], days, dayNames, date, tripTitle, onClose }: Props) {
  const theme = useTheme();
  const [picked, setPicked] = useState(() => new Set([date]));
  const [preview, setPreview] = useState(false);
  const [sticker, setSticker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const frame = useRef<ComponentRef<typeof View>>(null);

  const back = useCallback(() => {
    if (saving) return;
    if (sticker) setSticker(false);
    else if (preview) { setPreview(false); setError(''); }
    else onClose();
  }, [saving, sticker, preview, onClose]);
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => listener.remove();
  }, [back]);

  const dates = [...new Set([...days, ...plans.map((plan) => plan.date), ...pieces.map((piece) => piece.date)])].sort();
  const selectedDates = dates.filter((day) => picked.has(day));
  const allSelected = selectedDates.length === dates.length && dates.length > 0;
  const title = selectedDates.length === 1 ? '하루 일정' : allSelected ? '전체 일정' : '선택한 일정';
  const dateLabel = (day: string) => {
    if (!days.includes(day)) return day;
    const label = dayText(dayNames, days, day);
    return dayNames[day] ? `${label} · ${day}` : label;
  };
  // 일정과 오린 영수증을 한 줄 목록으로 합쳐 시각 순으로 늘어놓는다. 시각이 없는 것은 뒤에 둔다.
  const groups = new Map(selectedDates.map((day) => [day, [] as Row[]]));
  const rows: (Row & { date: string })[] = [
    ...plans.map((plan) => ({ id: plan.id, date: plan.date, time: plan.time, text: plan.title, done: !!plan.done, receipt: false })),
    ...pieces.map((piece) => ({ id: `receipt:${piece.id}`, date: piece.date, time: piece.time, text: piece.name, done: true, receipt: true })),
  ];
  rows.sort((a, b) => `${a.date} ${a.time || '99:99'}`.localeCompare(`${b.date} ${b.time || '99:99'}`));
  for (const row of rows) groups.get(row.date)?.push(row);
  const sections = [...groups].map(([day, dailyRows]) => ({
    date: day,
    label: dateLabel(day),
    rows: dailyRows,
  }));
  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const suffix = selectedDates.length === 1 ? selectedDates[0] : allSelected ? 'all' : 'selected';
      await saveImage(frame, `receipt-cut-schedule-${suffix}`);
    } catch (problem) {
      const reason = problem instanceof Error && problem.message ? ` (${problem.message.slice(0, 80)})` : '';
      setError(`일정 이미지를 저장하지 못했습니다${reason}`);
    } finally {
      setSaving(false);
    }
  };

  if (sticker) return (
    <StickerScreen fixedChoice paperWidth={128} hideMoney={false} onClose={back} choices={[{
      source: 'schedule', name: title, render: () => <SchedulePaper title={title} tripTitle={tripTitle} sections={sections} sticker />,
    }]} />
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.header, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink accessibilityRole="header" style={receipt.title}>{preview ? title : '일정 공유'}</Ink>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {preview ? (
          <View ref={frame} collapsable={false} style={compactReceipt}>
              <SchedulePaper title={title} tripTitle={tripTitle} sections={sections} />
            </View>
        ) : (
          <>
            <Chip label={allSelected ? '전체 선택 해제' : '전체 선택'} selected={allSelected}
              onPress={() => setPicked(new Set(allSelected ? [] : dates))} tall />
            {dates.map((day) => (
              <Chip key={day} label={dateLabel(day)} selected={picked.has(day)} tall onPress={() => {
                setPicked((current) => {
                  const next = new Set(current);
                  if (next.has(day)) next.delete(day);
                  else next.add(day);
                  return next;
                });
              }} />
            ))}
          </>
        )}
      </ScrollView>
      <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        {!!error && <Ink accessibilityLiveRegion="polite" style={[receipt.center, { color: theme.error }]}>{error}</Ink>}
        <View style={styles.actions} pointerEvents={saving ? 'none' : 'auto'}>
          {preview ? <>
            <Chip label={saving ? '저장 중…' : '이미지 저장'} selected onPress={save} tall />
            <Chip label="스티커로 붙여넣기" selected={false} onPress={() => setSticker(true)} tall />
          </> : selectedDates.length > 0 && <Chip label={`선택한 ${selectedDates.length}일 미리보기`} selected onPress={() => setPreview(true)} tall />}
          <Chip label="돌아가기" selected={false} onPress={back} tall />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingTop: topPad(14), paddingBottom: space.lg, borderBottomWidth: 2 },
  content: { padding: space.xl, gap: space.lg },
  preview: { width: '100%', maxWidth: 400, alignSelf: 'center' },
  paper: { paddingHorizontal: space.xl, paddingVertical: space.xl, gap: space.md },
  smallPaper: { padding: space.md, gap: space.xs },
  smallTitle: { ...receipt.title, fontSize: fontSize.strong },
  smallDate: { fontSize: fontSize.small, lineHeight: 15 },
  section: { gap: space.xs, paddingBottom: space.sm },
  timeline: { paddingLeft: space.xl },
  smallTimeline: { paddingLeft: space.xl },
  plan: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs, minHeight: 18 },
  time: { width: 34, fontVariant: ['tabular-nums'] },
  smallTime: { width: 30, fontSize: fontSize.small },
  name: { flex: 1, minWidth: 0 },
  bar: { borderTopWidth: 2, padding: space.lg, gap: space.sm },
  actions: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: space.sm },
});
