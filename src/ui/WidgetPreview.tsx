import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ROLLCUT_FACE } from '../domain/rollcut.ts';
import type { WidgetSnapshot } from '../widget/snapshot.ts';
import { boldFace } from './Chip.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { TornEdge } from './TornEdge.tsx';

const SIZE = 158;
const EDGE = 7;

export function WidgetPreview({ snapshot, capturing, notice, onCapture, onBack }: {
  snapshot: WidgetSnapshot;
  capturing: boolean;
  notice: string;
  onCapture: () => void;
  onBack: () => void;
}) {
  const theme = useTheme();
  const rows = [
    { label: '가져간 돈', value: snapshot.funded },
    { label: '지출 현금', value: snapshot.cashSpent },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.header, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Pressable accessibilityRole="button" disabled={capturing} onPress={onBack} style={styles.back}>
          <Ink>‹ 나의 여행</Ink>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Ink accessibilityRole="header" style={[receipt.title, { color: theme.accent }]}>위젯 미리보기</Ink>
        <Ink muted style={receipt.center}>소형 · 홈 화면 2×2 칸</Ink>
        <View style={styles.sample} accessibilityLabel="롤컷 미니 영수증">
          <View style={[styles.paper, { backgroundColor: snapshot.paper }]}>
            <View style={styles.line}>
              <Ink maxFontSizeMultiplier={1.15} style={[styles.brand, { color: snapshot.ink }]}>남은 현금</Ink>
              <Ink accessibilityLabel="롤컷" maxFontSizeMultiplier={1.15} style={[styles.brand, { color: snapshot.accent }]}>
                {ROLLCUT_FACE}
              </Ink>
            </View>
            <View style={[styles.balance, { borderColor: snapshot.ink }]}>
              <Ink numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} maxFontSizeMultiplier={1.15}
                style={[styles.cash, { color: snapshot.accent }]}>{snapshot.cash}</Ink>
            </View>
            {rows.map(({ label, value }) => (
              <View key={label} style={styles.line}>
                <Ink maxFontSizeMultiplier={1.15} style={[styles.label, { color: snapshot.ink }]}>{label}</Ink>
                <Ink numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.15}
                  style={[styles.value, { color: snapshot.ink }]}>{value}</Ink>
              </View>
            ))}
            <Pressable accessibilityRole="button" accessibilityLabel="영수증 찍기" disabled={capturing} onPress={onCapture}
              style={({ pressed }) => [styles.capture, { backgroundColor: snapshot.accent, opacity: pressed || capturing ? 0.7 : 1 }]}>
              <Ink maxFontSizeMultiplier={1.15} style={[styles.value, { color: snapshot.onAccent }]}>
                {capturing ? '카메라 여는 중…' : '영수증 찍기'}
              </Ink>
            </Pressable>
          </View>
          <TornEdge width={SIZE} color={snapshot.paper} />
        </View>
        <Ink muted style={receipt.center}>선택한 여행의 금액과 앱 테마가 적용돼요.</Ink>
        <Ink muted style={[receipt.center, styles.group]}>잠금화면 · 아이폰</Ink>
        <View style={styles.lock} accessibilityLabel="잠금화면 위젯 미리보기">
          <Ink maxFontSizeMultiplier={1.15} style={styles.lockInline}>{'남은 현금 ' + snapshot.cash}</Ink>
          <View style={styles.lockRow}>
            <View style={styles.lockRect} accessibilityLabel="잠금화면 직사각형">
              <Ink maxFontSizeMultiplier={1.15} style={styles.lockSmallBold}>남은 현금</Ink>
              <Ink numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.15}
                style={styles.lockBig}>{snapshot.cash}</Ink>
              {rows.map(({ label, value }) => (
                <View key={label} style={styles.line}>
                  <Ink maxFontSizeMultiplier={1.15} style={styles.lockSmall}>{label}</Ink>
                  <Ink numberOfLines={1} maxFontSizeMultiplier={1.15} style={styles.lockSmallBold}>{value}</Ink>
                </View>
              ))}
            </View>
            <View style={styles.lockCircle} accessibilityLabel="잠금화면 원형">
              <Ink style={styles.lockFace}>{ROLLCUT_FACE}</Ink>
              <Ink style={styles.lockCircleText}>영수증</Ink>
              <Ink style={styles.lockCircleText}>찍기</Ink>
            </View>
          </View>
          <Ink style={styles.lockCaption}>위: 한 줄 · 아래: 직사각형, 원형</Ink>
        </View>
        {!!notice && <Ink accessibilityRole="alert" style={[receipt.center, { color: theme.error }]}>{notice}</Ink>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingTop: topPad(8), paddingHorizontal: 16, borderBottomWidth: 2 },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  content: { padding: 20, gap: 12, alignItems: 'center' },
  sample: { width: SIZE, height: SIZE, marginVertical: 12 },
  paper: { flex: 1, height: SIZE - EDGE, paddingHorizontal: 9, paddingVertical: 7, justifyContent: 'space-between', borderTopLeftRadius: 13, borderTopRightRadius: 13 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4 },
  balance: { borderBottomWidth: 1, borderStyle: 'dashed', paddingBottom: 3 },
  brand: { ...boldFace, fontSize: 10 },
  cash: { ...boldFace, fontSize: 24, textAlign: 'left' },
  label: { fontSize: 11 },
  value: { ...boldFace, fontSize: 12, flexShrink: 1, textAlign: 'right' },
  group: { marginTop: 12 },
  lock: { width: 260, padding: 14, gap: 10, borderRadius: 18, backgroundColor: '#2b2d33' },
  lockInline: { ...boldFace, color: '#fff', fontSize: 12, textAlign: 'center' },
  lockRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  lockRect: { width: 172, height: 76, paddingHorizontal: 15, paddingVertical: 10, gap: 1, justifyContent: 'center', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)' },
  lockCircle: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  lockBig: { ...boldFace, color: '#fff', fontSize: 20 },
  lockSmall: { color: '#fff', fontSize: 9 },
  lockSmallBold: { ...boldFace, color: '#fff', fontSize: 9 },
  lockFace: { color: '#fff', fontSize: 9 },
  lockCircleText: { ...boldFace, color: '#fff', fontSize: 12 },
  lockCaption: { color: 'rgba(255,255,255,0.6)', fontSize: 10, textAlign: 'center' },
  capture: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 3, marginTop: 3 },
});
