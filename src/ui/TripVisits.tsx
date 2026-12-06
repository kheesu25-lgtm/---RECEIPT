import { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { visitsOf } from '../domain/visits.ts';
import { boldFace, Chip } from './Chip.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import TripVisitMap from './TripVisitMap.tsx';

export function TripVisits({ visits, onBack }: { visits: ReturnType<typeof visitsOf>; onBack: () => void }) {
  const theme = useTheme();
  const [error, setError] = useState('');
  const [showMap, setShowMap] = useState(false);
  /** 한 곳을 구글 지도에서 연다. 목록의 `지도` 링크와 지도 핀의 단추가 함께 쓴다. */
  const openInMaps = useCallback(async (latitude: number, longitude: number) => {
    setError('');
    try {
      await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}`);
    } catch {
      setError('지도 앱을 열지 못했어요.');
    }
  }, []);
  const stops = useMemo(() => visits.flatMap(({ label, point }, index) =>
    point ? [{ ...point, label, number: index + 1 }] : []), [visits]);
  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.header, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}><Ink>‹ 나의 여행</Ink></Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.paper, { backgroundColor: theme.paper }]}>
          <Ink accessibilityRole="header" style={[receipt.title, { color: theme.accent }]}>동선 보기</Ink>
          <View style={[styles.mapPanel, { borderColor: theme.muted }]}>
            <Chip label={showMap ? '지도 접기' : '지도 열기'} selected={showMap}
              onPress={() => setShowMap((open) => !open)} tall />
            <Ink muted style={receipt.center}>지도를 볼 때만 인터넷 연결이 필요해요.</Ink>
            {showMap && (
              <>
                <TripVisitMap stops={stops} accent={theme.accent} onAccent={theme.onAccent} onOpen={openInMaps}
                  dom={{ style: styles.embeddedMap, scrollEnabled: false }} />
                <Ink muted style={receipt.center}>{stops.length === 0
                  ? '위치가 저장된 영수증이 생기면 지도에 표시돼요.'
                  : '점선은 위치가 저장된 영수증의 방문 순서예요.'}</Ink>
              </>
            )}
          </View>
          {visits.length === 0 && <Ink muted style={receipt.center}>저장한 영수증이 여기에 방문 순서대로 표시돼요.</Ink>}
          {visits.map((visit, index) => {
            const point = visit.point;
            return (
            <View key={visit.id}>
              <Rule />
              {(index === 0 || visits[index - 1].date !== visit.date) && (
                <Ink accessibilityRole="header" style={styles.date}>{visit.date}</Ink>
              )}
              <View style={styles.row}>
                <Ink style={{ color: theme.accent }}>{String(index + 1).padStart(2, '0')}</Ink>
                <View style={styles.place}>
                  <Ink style={styles.title}>{visit.label}</Ink>
                  <Ink muted>{visit.time ?? '시각 미기록'}</Ink>
                </View>
                {point && (
                  <Pressable accessibilityRole="link" accessibilityLabel={`${visit.label} 지도에서 열기`} style={styles.map}
                    onPress={() => { void openInMaps(point.latitude, point.longitude); }}>
                    <Ink style={{ color: theme.accent }}>지도</Ink>
                  </Pressable>
                )}
              </View>
            </View>
            );
          })}
          {!!error && <Ink accessibilityRole="alert" style={{ color: theme.error }}>{error}</Ink>}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingTop: topPad(8), paddingHorizontal: 16, borderBottomWidth: 2 },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  content: { padding: 20 },
  paper: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: 16, gap: 8 },
  embeddedMap: { width: '100%', height: 340, flex: 0 },
  mapPanel: { padding: 8, gap: 8, borderWidth: 1 },
  date: { ...boldFace, paddingTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
  place: { flex: 1, gap: 2 },
  title: { ...boldFace, fontSize: 15 },
  map: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
});
