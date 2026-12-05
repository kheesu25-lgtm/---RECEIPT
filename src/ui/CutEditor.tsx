import { useRef, useState } from 'react';
import { Image, PanResponder, Platform, ScrollView, StyleSheet, TextInput, View, type ViewStyle } from 'react-native';

import { parseAmount } from '../domain/countries.ts';
import { centerAt, defaultStore, defaultTotal, grow, rectBetween, type Cut, type Rect } from '../domain/cut.ts';
import { parseTime } from '../domain/plan.ts';
import { isDate } from '../domain/trip.ts';
import { Chip, mono } from './Chip.tsx';
import { KaoInput } from './KaoInput.tsx';
import { CutPiece } from './CutPiece.tsx';
import { useShown } from './Photos.tsx';
import type { Photo } from './photoTypes.ts';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';

export type CutDraft = {
  date: string;
  /** 정하지 않으면 빈 글자 */
  time: string;
  /** 입력하기 전에는 빈 글자 */
  amount: string;
  label: string;
  method: 'cash' | 'card';
  store: Rect;
  total: Rect;
};

export const newDraft = (date: string, time = ''): CutDraft => ({
  date, time, amount: '', label: '', method: 'cash', store: defaultStore, total: defaultTotal,
});

export type CutResult = { date: string; time: string; amount: number; label: string; method: 'cash' | 'card'; cut: Cut };

type Target = 'store' | 'total';
const names: Record<Target, string> = { store: '상호', total: '합계' };

type Props = { photo: Photo; initial: CutDraft; onSave: (result: CutResult) => void; onCancel: () => void };

/** 1단계에서 상호·합계 줄을 오리고, 2단계에서 조각을 보며 한글 표기와 금액을 확인한다. */
export function CutEditor({ photo, initial, onSave, onCancel }: Props) {
  const theme = useTheme();
  // 오릴 때는 원래 색의 원본을 본다.
  const { shown, error: photoError } = useShown(photo, 'color', 9);
  const [step, setStep] = useState<'cut' | 'check'>('cut');
  const [target, setTarget] = useState<Target>('store');
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const [area, setArea] = useState({ width: 0, height: 0 });
  const change = (part: Partial<CutDraft>) => setDraft((current) => ({ ...current, ...part }));

  // 원본 전체가 보이도록 남은 자리에 맞춘다.
  const width = shown ? Math.min(area.width, area.height * shown.ratio) : 0;
  const size = { width, height: shown ? width / shown.ratio : 0 };

  const latest = useRef({ size, target, rect: draft[target] });
  latest.current = { size, target, rect: draft[target] };
  const [responder] = useState(() => {
    let start = { x: 0, y: 0 };
    const set = (rect: Rect) => change({ [latest.current.target]: rect });
    const moved = (g: { dx: number; dy: number }) => Math.abs(g.dx) + Math.abs(g.dy) > 8;
    const end = (g: { dx: number; dy: number }) => ({
      x: start.x + g.dx / latest.current.size.width,
      y: start.y + g.dy / latest.current.size.height,
    });
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { locationX, locationY } = e.nativeEvent;
        start = { x: locationX / latest.current.size.width, y: locationY / latest.current.size.height };
      },
      onPanResponderMove: (_, g) => {
        if (moved(g)) set(rectBetween(start.x, start.y, end(g).x, end(g).y));
      },
      // 끌지 않고 누르기만 하면 지금 크기 그대로 그 자리로 옮긴다.
      onPanResponderRelease: (_, g) => {
        if (!moved(g)) set(centerAt(latest.current.rect, start.x, start.y));
      },
    });
  });
  const noScroll = Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', cursor: 'crosshair' } as unknown as ViewStyle) : null;

  const outline = (key: Target) => {
    const r = draft[key];
    const active = key === target;
    return (
      <View
        key={key}
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: r.x * size.width,
          top: r.y * size.height,
          width: r.w * size.width,
          height: r.h * size.height,
          borderWidth: active ? 3 : 1,
          borderStyle: active ? 'solid' : 'dashed',
          borderColor: theme.accent,
        }}
      >
        <Ink style={[styles.tag, { backgroundColor: theme.paper }]}>{names[key]}</Ink>
      </View>
    );
  };

  const adjust = (rect: Rect) => change({ [target]: rect });
  const inputStyle = [styles.input, { color: theme.ink, borderColor: theme.muted }];

  const save = () => {
    const amount = parseAmount(draft.amount, 'JPY');
    if (amount === null || amount === 0) return setError('합계 조각을 보고 엔화 금액을 정수로 입력하세요');
    if (!isDate(draft.date.trim())) return setError('달력에 있는 날짜를 2027-01-31 형식으로 입력하세요');
    const time = parseTime(draft.time);
    if (time === null) return setError('시각을 09:30 형식으로 입력하거나 비워 두세요');
    onSave({
      date: draft.date.trim(),
      time,
      amount,
      label: draft.label.trim(),
      method: draft.method,
      cut: { photoId: photo.id, store: draft.store, total: draft.total },
    });
  };

  if (step === 'cut') {
    return (
      <View style={[styles.screen, { backgroundColor: theme.paper }]}>
        <Ink style={receipt.center}>오릴 줄 위를 손가락으로 끌어 네모를 그리세요</Ink>
        <View style={styles.line}>
          <Chip label="상호 줄" selected={target === 'store'} onPress={() => setTarget('store')} />
          <Chip label="합계 줄" selected={target === 'total'} onPress={() => setTarget('total')} />
        </View>
        <View style={styles.area} onLayout={(e) => setArea(e.nativeEvent.layout)}>
          {!!photoError && <Ink style={receipt.center}>{photoError}</Ink>}
          {shown && size.width > 0 && (
            <View style={size}>
              <Image source={{ uri: shown.uri }} style={size} />
              <View {...responder.panHandlers} accessibilityLabel="오릴 자리" style={[StyleSheet.absoluteFill, noScroll]}>
                {outline('store')}
                {outline('total')}
              </View>
            </View>
          )}
        </View>
        <View style={styles.preview}>
          <CutPiece shown={shown} rect={draft[target]} maxHeight={80} />
        </View>
        <View style={styles.line}>
          <Chip label="▲" selected={false} onPress={() => adjust({ ...draft[target], y: Math.max(0, draft[target].y - 0.01) })} />
          <Chip label="▼" selected={false} onPress={() => adjust({ ...draft[target], y: Math.min(1 - draft[target].h, draft[target].y + 0.01) })} />
          <Chip label="높게" selected={false} onPress={() => adjust(grow(draft[target], 0, 0.01))} />
          <Chip label="낮게" selected={false} onPress={() => adjust(grow(draft[target], 0, -0.01))} />
          <Chip label="넓게" selected={false} onPress={() => adjust(grow(draft[target], 0.05, 0))} />
          <Chip label="좁게" selected={false} onPress={() => adjust(grow(draft[target], -0.05, 0))} />
        </View>
        <View style={styles.line}>
          <Chip label="취소" selected={false} onPress={onCancel} />
          <Chip label="다음: 금액 확인" selected onPress={() => setStep('check')} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: theme.paper }} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
      <Ink style={receipt.center}>합계 조각</Ink>
      <CutPiece shown={shown} rect={draft.total} maxHeight={140} />
      <TextInput
        style={inputStyle}
        value={draft.amount}
        onChangeText={(amount) => change({ amount })}
        accessibilityLabel="합계 엔화"
        placeholder="조각에 적힌 합계 (¥)"
        keyboardType="numbers-and-punctuation"
      />
      <Ink style={receipt.center}>상호 조각</Ink>
      <CutPiece shown={shown} rect={draft.store} maxHeight={140} />
      <KaoInput
        style={inputStyle}
        value={draft.label}
        onChangeText={(label) => change({ label })}
        accessibilityLabel="한글 상호"
        placeholder="한글 상호 (예: 이치란 라멘)"
      />
      <TextInput style={inputStyle} value={draft.date} onChangeText={(date) => change({ date })} accessibilityLabel="영수증 날짜" placeholder="날짜" />
      <TextInput
        style={inputStyle}
        value={draft.time}
        onChangeText={(time) => change({ time })}
        accessibilityLabel="영수증 시각"
        placeholder="시각 (예: 12:30, 선택)"
        keyboardType="numbers-and-punctuation"
      />
      <View style={styles.line}>
        <Chip label="현금" selected={draft.method === 'cash'} onPress={() => change({ method: 'cash' })} />
        <Chip label="카드" selected={draft.method === 'card'} onPress={() => change({ method: 'card' })} />
      </View>
      {!!error && <Ink style={[receipt.center, { color: theme.error }]}>{error}</Ink>}
      <Chip label="영수증 저장" selected onPress={save} />
      <View style={styles.line}>
        <Chip label="다시 오리기" selected={false} onPress={() => setStep('cut')} />
        <Chip label="취소" selected={false} onPress={onCancel} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 44, paddingBottom: 24, paddingHorizontal: 12, gap: 8 },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  preview: { height: 84, justifyContent: 'center' },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  form: { paddingTop: 44, paddingBottom: 40, paddingHorizontal: 24, gap: 10, width: '100%', maxWidth: 440, alignSelf: 'center' },
  input: { borderWidth: 1, padding: 10, fontFamily: mono, fontSize: 16 },
  // 오릴 글자를 가리지 않게 네모 위에 둔다.
  tag: { position: 'absolute', left: -2, bottom: '100%', fontFamily: mono, fontSize: 11, paddingHorizontal: 3 },
});
