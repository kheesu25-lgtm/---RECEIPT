import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { visitsByDate, type Visit as VisitItem, type VisitPoint } from '../domain/visits.ts';
import { boldFace, Chip } from './Chip.tsx';
import { EdgeBack } from './EdgeBack.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import TripVisitMap from './TripVisitMap.tsx';
// 확장자를 빼야 웹에서 mapImage.web.ts가 선택된다.
import { shareMapImage } from './mapImage';
import { PointEditor } from './PointEditor.tsx';
import { fontSize, space } from './tokens.ts';

type DayVisit = VisitItem & { number: number };

/** 하루의 방문 목록과 그날만의 지도. 지도는 일자마다 따로 열고 접는다. */
function DayVisits({ date, dayLabel, items: all, showMap, onToggleMap, onOpen, onSetPoint, mapStart }: {
  date: string;
  dayLabel: string;
  items: readonly DayVisit[];
  showMap: boolean;
  onToggleMap: () => void;
  onOpen: (latitude: number, longitude: number) => Promise<void>;
  onSetPoint: (key: string, point: VisitPoint | undefined) => void;
  mapStart?: VisitPoint;
}) {
  const theme = useTheme();
  // 동선에 오른 방문만 번호를 매기고, 위치가 없는 직접 입력 지출은 아래에 따로 둔다.
  const items = useMemo(() => all.filter((v) => !v.off).map((v, i) => ({ ...v, number: i + 1 })), [all]);
  const offRoute = all.filter((v) => v.off);
  // 위치를 고치고 있는 방문의 id
  const [editing, setEditing] = useState<string>();
  const editor = (visit: VisitItem) => visit.pointKey && editing === visit.id && (
    <PointEditor point={visit.point} start={visit.point ?? [...items].reverse().find((v) => v.point)?.point ?? mapStart}
      onSave={(point) => { onSetPoint(visit.pointKey!, point); setEditing(undefined); }}
      onClose={() => setEditing(undefined)} />
  );
  const pointButton = (visit: VisitItem) => visit.pointKey && (
    <Pressable accessibilityRole="button" accessibilityLabel={`${visit.label} 위치 ${visit.point ? '수정' : '등록'}`} style={styles.map}
      onPress={() => setEditing(editing === visit.id ? undefined : visit.id)}>
      <Ink style={{ color: theme.accent }}>{visit.point ? '위치 수정' : '위치 등록'}</Ink>
    </Pressable>
  );
  const stops = useMemo(() => items.flatMap(({ label, point, number }) => (point ? [{ ...point, label, number }] : [])), [items]);
  // 지도 그림 저장을 시킨 횟수
  const [saveSignal, setSaveSignal] = useState(0);
  // 저장하는 중인지와 결과 글. 누른 뒤 아무 반응이 없어 보이지 않게 바로 `만드는 중`을 보이고, 오래 걸리면 알린다.
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState('');
  const sendImage = useCallback(async (dataUri: string) => {
    try {
      await shareMapImage(dataUri, `receipt-cut-map-${date}`);
      setSaveNote('');
    } catch (problem) {
      setSaveNote(problem instanceof Error ? problem.message : '지도 그림을 저장하지 못했어요.');
    } finally {
      setSaving(false);
    }
  }, [date]);
  useEffect(() => {
    if (!saving) return;
    const timer = setTimeout(() => {
      setSaving(false);
      setSaveNote('지도 그림을 만들지 못했어요. 지도가 다 보인 뒤에 다시 눌러 주세요.');
    }, 20000);
    return () => clearTimeout(timer);
  }, [saving]);
  return (
    <View style={styles.day}>
      <Rule />
      <Ink accessibilityRole="header" style={styles.date}>{dayLabel} · {date}</Ink>
      <View style={[styles.mapPanel, { borderColor: theme.muted }]}>
        <Chip label={showMap ? `${dayLabel} 지도 접기` : `${dayLabel} 지도 열기`} selected={showMap}
          onPress={onToggleMap} tall />
        {showMap && (
          <>
            <TripVisitMap stops={stops} accent={theme.accent} onAccent={theme.onAccent} paper={theme.paper} ink={theme.ink} onOpen={onOpen}
              title={`${dayLabel} · ${date}`} saveSignal={saveSignal} onImage={sendImage}
              dom={{ style: styles.embeddedMap, scrollEnabled: false }} />
            {stops.length > 0 && (
              <>
                <Chip label={saving ? '이미지를 만드는 중…' : '지도를 이미지로 저장·공유'} selected={saving}
                  onPress={() => { if (saving) return; setSaveNote(''); setSaving(true); setSaveSignal((n) => n + 1); }} />
                {!!saveNote && <Ink style={receipt.center} accessibilityLiveRegion="polite">{saveNote}</Ink>}
                <Ink muted style={receipt.center}>이미지에는 방문한 위치가 그대로 보여요. 올리기 전에 확인하세요.</Ink>
              </>
            )}
            <Ink muted style={receipt.center}>{stops.length === 0
              ? '이 날은 위치가 저장된 영수증이 없어요.'
              : '점선은 이 날 위치가 저장된 영수증의 방문 순서예요.'}</Ink>
          </>
        )}
      </View>
      {items.map((visit) => {
        const point = visit.point;
        return (
          <View key={visit.id} style={styles.item}>
          <View style={styles.row}>
            <Ink style={{ color: theme.accent }}>{String(visit.number).padStart(2, '0')}</Ink>
            <View style={styles.place}>
              <Ink style={styles.title}>{visit.label}</Ink>
              <Ink muted>{visit.time ?? '시각 미기록'}</Ink>
            </View>
            {point && (
              <Pressable accessibilityRole="link" accessibilityLabel={`${visit.label} 지도에서 열기`} style={styles.map}
                onPress={() => { void onOpen(point.latitude, point.longitude); }}>
                <Ink style={{ color: theme.accent }}>지도</Ink>
              </Pressable>
            )}
            {pointButton(visit)}
          </View>
          {!point && !editor(visit) && <Ink muted style={styles.note}>위치가 없어 지도에 찍히지 않아요.</Ink>}
          {editor(visit)}
          </View>
        );
      })}
      {offRoute.length > 0 && (
        <>
          <Rule />
          <Ink style={styles.title}>동선에 없는 직접 입력 지출</Ink>
          <Ink muted>위치를 등록하면 동선과 지도에 올라가요.</Ink>
          {offRoute.map((visit) => (
            <View key={visit.id} style={styles.item}>
              <View style={styles.row}>
                <View style={styles.place}>
                  <Ink>{visit.label}</Ink>
                  <Ink muted>{visit.time ?? '시각 미기록'}</Ink>
                </View>
                {pointButton(visit)}
              </View>
              {editor(visit)}
            </View>
          ))}
        </>
      )}
    </View>
  );
}

export function TripVisits({ visits, onBack, onSetPoint, mapStart }: {
  visits: readonly VisitItem[];
  onBack: () => void;
  onSetPoint: (key: string, point: VisitPoint | undefined) => void;
  mapStart?: VisitPoint;
}) {
  const theme = useTheme();
  const [error, setError] = useState('');
  /** 한 곳을 구글 지도에서 연다. 목록의 `지도` 링크와 지도 핀의 단추가 함께 쓴다. */
  const openInMaps = useCallback(async (latitude: number, longitude: number) => {
    setError('');
    try {
      await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}`);
    } catch {
      setError('지도 앱을 열지 못했어요.');
    }
  }, []);
  const days = useMemo(() => visitsByDate(visits), [visits]);
  const [selected, setSelected] = useState(0);
  const [mapDate, setMapDate] = useState<string>();
  const current = days[Math.min(selected, days.length - 1)];
  const showMap = current !== undefined && mapDate === current.date;
  const dayNumber = (date: string) => Math.round((Date.parse(date) - Date.parse(days[0].date)) / 86400000) + 1;
  return (
    <EdgeBack enabled={!showMap} onBack={onBack}>
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.header, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}><Ink>‹ 나의 여행</Ink></Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.paper, { backgroundColor: theme.paper }]}>
          <Ink accessibilityRole="header" style={[receipt.title, { color: theme.accent }]}>동선 보기</Ink>
          <Ink muted style={receipt.center}>일자마다 지도가 따로 있어요. 지도를 볼 때만 인터넷 연결이 필요해요.</Ink>
          {days.length === 0 && <Ink muted style={receipt.center}>저장한 영수증이 여기에 일자별 방문 순서로 표시돼요.</Ink>}
          {days.length > 0 && (
            <View accessibilityRole="tablist" style={styles.tabs}>
              {days.map((day, index) => (
                <Chip key={day.date} label={`${dayNumber(day.date)}일차`} selected={day === current}
                  onPress={() => { if (index !== selected) setMapDate(undefined); setSelected(index); }} />
              ))}
            </View>
          )}
          {current && <DayVisits key={current.date} date={current.date} dayLabel={`${dayNumber(current.date)}일차`}
            items={current.items} showMap={showMap} onToggleMap={() => setMapDate(showMap ? undefined : current.date)}
            onOpen={openInMaps} onSetPoint={onSetPoint} mapStart={mapStart} />}
          {!!error && <Ink accessibilityRole="alert" style={{ color: theme.error }}>{error}</Ink>}
        </View>
      </ScrollView>
    </View>
    </EdgeBack>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingTop: topPad(8), paddingHorizontal: space.xl, borderBottomWidth: 2 },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  content: { padding: space.xxl },
  paper: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: space.xl, gap: space.md },
  day: { gap: space.md },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  embeddedMap: { width: '100%', height: 340, flex: 0 },
  mapPanel: { padding: space.md, gap: space.md, borderWidth: 1 },
  date: { ...boldFace, paddingTop: space.sm },
  item: { gap: space.xs },
  note: { fontSize: fontSize.body, paddingLeft: space.huge },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.xs },
  place: { flex: 1, gap: 2 },
  title: { ...boldFace, fontSize: fontSize.body },
  map: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
});
