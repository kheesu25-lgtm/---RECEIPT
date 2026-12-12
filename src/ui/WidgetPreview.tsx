import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ROLLCUT_FACE } from '../domain/rollcut.ts';
import type { WidgetSnapshot } from '../widget/snapshot.ts';
import { boldFace, Chip } from './Chip.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';

const SIZE = 158;
const groups = ['아이폰 홈', '아이폰 잠금화면', '갤럭시 홈', '갤럭시 잠금화면'] as const;

export function WidgetPreview({ snapshot, capturing, notice, onCapture, onReceipts, onBack }: {
  snapshot: WidgetSnapshot;
  capturing: boolean;
  notice: string;
  onCapture: () => void;
  onReceipts: () => void;
  onBack: () => void;
}) {
  const theme = useTheme();
  const [group, setGroup] = useState<typeof groups[number]>('아이폰 홈');
  const rows = [
    { label: '준비한 현금', value: snapshot.funded },
    { label: '지출 현금', value: snapshot.cashSpent },
  ];
  // 가로형(4×2)은 소형보다 글씨를 키워 보여 준다. 실제 위젯과 같은 비율이다.
  const summary = (wide: boolean) => (
    <>
      <View style={styles.line}>
        <Ink maxFontSizeMultiplier={1.15} style={[styles.brand, wide && styles.wideBrand, { color: snapshot.ink }]}>남은 현금</Ink>
        <Ink accessibilityLabel="롤컷" maxFontSizeMultiplier={1.15} style={[styles.brand, wide && styles.wideFace, { color: snapshot.accent }]}>{ROLLCUT_FACE}</Ink>
      </View>
      <View style={[styles.balance, { borderColor: snapshot.ink }]}>
        <Ink numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} maxFontSizeMultiplier={1.15}
          style={[styles.cash, wide && styles.wideCash, { color: snapshot.accent }]}>{snapshot.cash}</Ink>
      </View>
      {rows.map(({ label, value }) => (
        <View key={label} style={styles.line}>
          <Ink maxFontSizeMultiplier={1.15} style={[styles.label, wide && styles.wideLine, { color: snapshot.ink }]}>{label}</Ink>
          <Ink numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.15}
            style={[styles.value, wide && styles.wideLine, { color: snapshot.ink }]}>{value}</Ink>
        </View>
      ))}
    </>
  );
  const capture = (wide: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel="영수증 찍기" disabled={capturing} onPress={onCapture}
      style={({ pressed }) => [styles.capture, wide && styles.wideCapture,
        { backgroundColor: snapshot.accent, opacity: pressed || capturing ? 0.7 : 1 }]}>
      <Ink maxFontSizeMultiplier={1.15} style={[styles.value, wide && styles.wideButtonText, receipt.center, { color: snapshot.onAccent }]}>
        {capturing ? '카메라 여는 중…' : wide ? '영수증\n찍기' : '영수증 찍기'}
      </Ink>
      {wide && <Ink style={{ color: snapshot.onAccent, fontSize: 20 }}>📷</Ink>}
    </Pressable>
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={[styles.header, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Pressable accessibilityRole="button" disabled={capturing} onPress={onBack} style={styles.back}>
          <Ink>‹ 나의 여행</Ink>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Ink accessibilityRole="header" style={[receipt.title, { color: theme.accent }]}>위젯 미리보기</Ink>
        <View style={styles.groups}>
          {groups.map((label) => <Chip key={label} label={label} selected={group === label} onPress={() => setGroup(label)} tall />)}
        </View>
        {(group === '아이폰 잠금화면' || group === '갤럭시 잠금화면') ? (
          <View style={styles.lock} accessibilityLabel={`${group} 위젯 미리보기`}>
            <View style={styles.lockRow}>
              <Pressable style={styles.lockRect} accessibilityRole="button" accessibilityLabel="잠금화면 위젯에서 우리의 영수증 열기"
                disabled={capturing} onPress={onReceipts}>
                <Ink maxFontSizeMultiplier={1.15} style={styles.lockSmallBold}>남은 현금</Ink>
                <Ink numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.15}
                  style={styles.lockBig}>{snapshot.cash}</Ink>
                {rows.map(({ label, value }) => (
                  <View key={label} style={styles.line}>
                    <Ink maxFontSizeMultiplier={1.15} style={styles.lockSmall}>{label}</Ink>
                    <Ink numberOfLines={1} maxFontSizeMultiplier={1.15} style={styles.lockSmallBold}>{value}</Ink>
                  </View>
                ))}
              </Pressable>
              <Pressable style={styles.lockCircle} accessibilityRole="button" accessibilityLabel="원형 위젯에서 영수증 찍기"
                disabled={capturing} onPress={onCapture}>
                <Ink style={styles.lockFace}>{ROLLCUT_FACE}</Ink>
                <Ink style={styles.lockCircleText}>영수증</Ink>
                <Ink style={styles.lockCircleText}>찍기</Ink>
              </Pressable>
            </View>
            <Ink style={styles.lockCaption}>왼쪽: 직사각형 · 오른쪽: 원형</Ink>
            {group === '갤럭시 잠금화면' && <Ink style={styles.lockCaption}>지원 기기에서 Good Lock → LockStar로 추가</Ink>}
          </View>
        ) : (
          <>
            <Ink muted style={receipt.center}>소형 · 2×2</Ink>
            <View style={[styles.sample, styles.paper, { backgroundColor: snapshot.paper }]}>
              {summary(false)}
              {capture(false)}
            </View>
            <Ink muted style={receipt.center}>가로형 · 4×2</Ink>
            <View style={[styles.paper, styles.wide, { backgroundColor: snapshot.paper }]}>
              <Pressable accessibilityRole="button" accessibilityLabel="우리의 영수증 열기" disabled={capturing}
                onPress={onReceipts} style={styles.wideSummary}>
                {summary(true)}
              </Pressable>
              {capture(true)}
            </View>
          </>
        )}
        <Ink muted style={receipt.center}>선택한 여행의 금액과 앱 테마로 미리 볼 수 있어요.</Ink>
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
  groups: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  sample: { width: SIZE, height: SIZE },
  paper: { paddingHorizontal: 9, paddingVertical: 7, justifyContent: 'space-between', borderRadius: 14 },
  wide: { flexDirection: 'row', width: '100%', maxWidth: 330, minHeight: SIZE, paddingHorizontal: 18, paddingVertical: 18, gap: 12 },
  wideSummary: { flex: 1, minWidth: 0, justifyContent: 'space-between' },
  wideCapture: { width: 84, alignSelf: 'stretch', marginTop: 0, padding: 5, gap: 8 },
  wideBrand: { fontSize: 14 },
  wideFace: { fontSize: 12 },
  wideCash: { fontSize: 30 },
  wideLine: { fontSize: 14 },
  wideButtonText: { fontSize: 15 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4 },
  balance: { borderBottomWidth: 1, borderStyle: 'dashed', paddingBottom: 3 },
  brand: { ...boldFace, fontSize: 10 },
  cash: { ...boldFace, fontSize: 24, textAlign: 'left' },
  label: { fontSize: 11 },
  value: { ...boldFace, fontSize: 12, flexShrink: 1, textAlign: 'right' },
  lock: { width: '100%', maxWidth: 284, padding: 14, gap: 10, borderRadius: 18, backgroundColor: '#2b2d33' },
  lockRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  lockRect: { flex: 1, height: 76, paddingHorizontal: 12, paddingVertical: 8, gap: 1, justifyContent: 'center', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)' },
  lockCircle: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  lockBig: { ...boldFace, color: '#fff', fontSize: 20 },
  lockSmall: { color: '#fff', fontSize: 9 },
  lockSmallBold: { ...boldFace, color: '#fff', fontSize: 9 },
  lockFace: { color: '#fff', fontSize: 9 },
  lockCircleText: { ...boldFace, color: '#fff', fontSize: 12 },
  lockCaption: { color: 'rgba(255,255,255,0.6)', fontSize: 10, textAlign: 'center' },
  capture: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, marginTop: 3 },
});
