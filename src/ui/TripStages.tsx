import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { boldFace } from './Chip.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

export type TripStage = 'pre' | 'during' | 'total' | 'visits';

const stages = [
  { id: 'pre', label: '여행 전', title: '사전 설정', detail: '여행지 · 사전 비용 · 준비한 현금 · 일정' },
  { id: 'during', label: '여행 중', title: '우리의 영수증', detail: '일자별 일정과 지출 기록' },
  { id: 'total', label: '여행 후', title: '총 정산', detail: '여행 전체 경비와 남은 현금' },
] as const;

export function TripStages({ title, destination, period, capturing, notice, onBack, onOpen, onCapture, onPreviewWidget, onBarcode }: {
  title?: string;
  destination: string;
  period: string;
  capturing: boolean;
  notice: string;
  onBack: () => void;
  onOpen: (stage: TripStage) => void;
  onCapture: () => void;
  onPreviewWidget: () => void;
  onBarcode: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.header, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Pressable accessibilityRole="button" disabled={capturing} onPress={onBack} style={styles.back}>
          <Ink>‹ 여행 목록</Ink>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.width, styles.paper, { backgroundColor: theme.paper }]}>
          <Ink accessibilityRole="header" style={[receipt.title, { color: theme.accent }]}>{title || '나의 여행'}</Ink>
          <Ink muted style={receipt.center}>{period ? `${destination} · ${period}` : destination}</Ink>
          <Rule />
          {stages.map((stage) => (
            <Pressable key={stage.id} accessibilityRole="button" disabled={capturing} onPress={() => onOpen(stage.id)}
              style={({ pressed }) => [styles.row, { borderColor: theme.muted, opacity: pressed ? 0.65 : 1 }]}>
              <View style={styles.rowText}>
                <Ink style={{ color: theme.accent }}>{stage.label}</Ink>
                <Ink style={styles.title}>{stage.title}</Ink>
                <Ink muted>{stage.detail}</Ink>
              </View>
              <Ink style={{ color: theme.accent }}>›</Ink>
            </Pressable>
          ))}
          <Rule />
          <Pressable accessibilityRole="button" disabled={capturing} onPress={() => onOpen('visits')}
            style={({ pressed }) => [styles.visits, { opacity: pressed ? 0.65 : 1 }]}>
            <View style={styles.rowText}>
              <Ink style={styles.title}>동선 보기</Ink>
              <Ink muted>영수증으로 남긴 방문 순서와 시각</Ink>
            </View>
            <Ink style={{ color: theme.accent }}>›</Ink>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={capturing} onPress={onBarcode}
            style={({ pressed }) => [styles.visits, { opacity: pressed ? 0.65 : 1 }]}>
            <View style={styles.rowText}>
              <Ink style={styles.title}>바코드 생성하기</Ink>
              <Ink muted>이 여행의 영수증에 공통 적용</Ink>
            </View>
            <Ink style={{ color: theme.accent }}>›</Ink>
          </Pressable>
        </View>
        <View style={[styles.width, styles.actions]}>
          <Pressable accessibilityRole="button" disabled={capturing} onPress={onCapture}
            style={({ pressed }) => [styles.capture, { backgroundColor: theme.accent, opacity: pressed || capturing ? 0.65 : 1 }]}>
            <Ink style={[styles.title, { color: theme.onAccent }]}>{capturing ? '카메라 여는 중…' : '영수증 찍기'}</Ink>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={capturing} onPress={onPreviewWidget} style={styles.preview}>
            <Ink>위젯 미리보기</Ink>
          </Pressable>
          {!!notice && <Ink accessibilityRole="alert" style={[receipt.center, { color: theme.error }]}>{notice}</Ink>}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingTop: topPad(8), paddingHorizontal: space.xl, borderBottomWidth: 2 },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  content: { padding: space.xxl, gap: space.xl },
  width: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  paper: { padding: space.xl, gap: space.lg },
  actions: { gap: space.xs },
  row: { minHeight: 86, padding: space.lg, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: space.lg },
  visits: { minHeight: 52, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.lg },
  rowText: { flex: 1, gap: space.xs },
  title: { ...boldFace, fontSize: fontSize.strong },
  capture: { minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  preview: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
