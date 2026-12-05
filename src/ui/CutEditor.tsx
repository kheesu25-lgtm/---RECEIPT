import { useRef, useState } from 'react';
import { Image, PanResponder, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ViewStyle } from 'react-native';

import { parseAmount } from '../domain/countries.ts';
import {
  centerAt, cropBox, defaultStore, defaultTotal, intoFrame, isWhole, outOfFrame, rectBetween, WHOLE, type Cut, type Rect,
} from '../domain/cut.ts';
import { parseTime } from '../domain/plan.ts';
import { isDate } from '../domain/trip.ts';
import { Chip, mono } from './Chip.tsx';
import { KaoInput } from './KaoInput.tsx';
import { CutPiece } from './CutPiece.tsx';
import { useShown } from './Photos.tsx';
import type { Photo } from './photoTypes.ts';
import { Ink, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { useStoreReading } from './useStoreReading.ts';

export type CutDraft = {
  date: string;
  /** 정하지 않으면 빈 글자 */
  time: string;
  /** 입력하기 전에는 빈 글자 */
  amount: string;
  label: string;
  method: 'cash' | 'card';
  /** 사진에서 영수증이 있는 범위 */
  frame: Rect;
  /** 상호와 합계 자리. 범위 안의 비율이다. */
  store: Rect;
  total: Rect;
};

export const newDraft = (date: string, time = ''): CutDraft => ({
  date, time, amount: '', label: '', method: 'cash', frame: WHOLE, store: defaultStore, total: defaultTotal,
});

export type CutResult = { date: string; time: string; amount: number; label: string; method: 'cash' | 'card'; cut: Cut };

type Target = 'store' | 'total';
const names: Record<Target | 'frame', string> = { frame: '영수증', store: '상호', total: '합계' };

type Props = {
  photo: Photo;
  initial: CutDraft;
  onSave: (result: CutResult) => void;
  /** 지금 정리하지 않고 사진과 잡은 범위만 갤러리에 둔다. 이미 저장한 지출을 다시 오릴 때는 없다. */
  onKeep?: (frame: Rect) => void;
  onCancel: () => void;
};

/** 1단계에서 영수증 범위를 잡고, 2단계에서 상호·합계 줄을 오리고, 3단계에서 조각을 보며 한글 표기와 금액을 확인한다. */
export function CutEditor({ photo, initial, onSave, onKeep, onCancel }: Props) {
  const theme = useTheme();
  // 오릴 때는 원래 색의 원본을 본다.
  const { shown, error: photoError } = useShown(photo, 'color', 9);
  const [step, setStep] = useState<'frame' | 'cut' | 'check'>('frame');
  const [target, setTarget] = useState<Target>('store');
  const [draft, setDraft] = useState(initial);
  // 상호·합계 자리를 어느 범위 안의 비율로 적었는지
  const [base, setBase] = useState(initial.frame);
  // 자리를 한 번이라도 잡았으면 범위를 바꿔도 같은 곳에 남긴다.
  const [placed, setPlaced] = useState(!!initial.amount);
  const [error, setError] = useState('');
  const [area, setArea] = useState({ width: 0, height: 0 });
  const change = (part: Partial<CutDraft>) => setDraft((current) => ({ ...current, ...part }));
  const ocr = useStoreReading(photo.uri, (part) => setDraft((current) => ({ ...current, ...part(current) })));

  // 범위를 잡을 때는 사진 전체를, 줄을 오릴 때는 영수증 범위만 남은 자리에 맞춰 보여준다.
  const view = step === 'frame' ? WHOLE : base;
  const ratio = shown ? (shown.ratio * view.w) / view.h : 1;
  const width = shown ? Math.min(area.width, area.height * ratio) : 0;
  const size = { width, height: shown ? width / ratio : 0 };
  const crop = shown && width > 0 ? cropBox(view, shown.ratio, width) : null;

  const editing: Target | 'frame' = step === 'frame' ? 'frame' : target;
  const latest = useRef({ size, editing, rect: draft[editing] });
  latest.current = { size, editing, rect: draft[editing] };
  const [responder] = useState(() => {
    let start = { x: 0, y: 0 };
    const set = (rect: Rect) => change({ [latest.current.editing]: rect });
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

  const outline = (key: Target | 'frame') => {
    const r = draft[key];
    const active = key === editing;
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
        <Ink style={[styles.tag, key === 'frame' && styles.tagInside, { backgroundColor: theme.paper }]}>{names[key]}</Ink>
      </View>
    );
  };

  const adjust = (rect: Rect) => change({ [editing]: rect });

  const confirmFrame = () => {
    if (placed) {
      const move = (rect: Rect) => intoFrame(outOfFrame(rect, base), draft.frame);
      change({ store: move(draft.store), total: move(draft.total) });
    }
    setBase(draft.frame);
    setPlaced(true);
    setStep('cut');
  };
  const store = outOfFrame(draft.store, base);
  const total = outOfFrame(draft.total, base);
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
      cut: { photoId: photo.id, store, total, ...(isWhole(base) ? {} : { frame: base }) },
    });
  };

  /** 끌어서 네모를 그리는 사진. view 범위만 보여준다. */
  const board = (label: string, keys: readonly (Target | 'frame')[]) => (
    // 단계가 바뀌어도 다른 줄의 View를 물려받지 않게 key를 둔다. 물려받으면 크기를 다시 재지 않아 사진 위가 잘린다.
    <View key={step} style={styles.area} onLayout={(e) => setArea(e.nativeEvent.layout)}>
      {!!photoError && <Ink style={receipt.center}>{photoError}</Ink>}
      {shown && crop && (
        <View style={size}>
          <View style={[size, styles.window]}>
            <Image
              source={{ uri: shown.uri }}
              style={{ position: 'absolute', left: crop.left, top: crop.top, width: crop.imageWidth, height: crop.imageHeight }}
            />
          </View>
          <View {...responder.panHandlers} accessibilityLabel={label} style={[StyleSheet.absoluteFill, noScroll]}>
            {keys.map(outline)}
          </View>
        </View>
      )}
    </View>
  );

  // 크기는 손가락으로 끌어 그리고, 단추는 자리만 조금씩 옮긴다.
  const rect = draft[editing];
  const move = (dx: number, dy: number) => adjust(centerAt(rect, rect.x + rect.w / 2 + dx, rect.y + rect.h / 2 + dy));
  const arrows = [['◀', '왼쪽으로', -0.01, 0], ['▲', '위로', 0, -0.01], ['▼', '아래로', 0, 0.01], ['▶', '오른쪽으로', 0.01, 0]] as const;
  const nudges = (
    <View style={styles.line}>
      {arrows.map(([mark, name, dx, dy]) => (
        <Pressable
          key={mark}
          accessibilityRole="button"
          accessibilityLabel={name}
          onPress={() => move(dx, dy)}
          style={[styles.arrow, { borderColor: theme.accent }]}
        >
          <Ink style={styles.arrowText}>{mark}</Ink>
        </Pressable>
      ))}
    </View>
  );

  if (step === 'frame') {
    return (
      <View style={[styles.screen, { backgroundColor: theme.paper }]}>
        <Ink style={receipt.center}>{'영수증 크기만큼 끌어서 네모를 그리세요\n그대로 두면 사진 전체를 씁니다'}</Ink>
        {board('영수증 범위', ['frame'])}
        {nudges}
        <View style={styles.line}>
          <Chip label="취소" selected={false} onPress={onCancel} />
          <Chip label="사진 전체" selected={false} onPress={() => change({ frame: WHOLE })} />
          <Chip label="다음: 줄 오리기" selected onPress={confirmFrame} />
        </View>
        {onKeep && (
          <View style={styles.line}>
            <Chip label="저장만 하기 (나중에 편집)" selected={false} tall onPress={() => onKeep(draft.frame)} />
          </View>
        )}
      </View>
    );
  }

  if (step === 'cut') {
    return (
      <View style={[styles.screen, { backgroundColor: theme.paper }]}>
        <Ink style={receipt.center}>오릴 줄 위를 손가락으로 끌어 네모를 그리세요</Ink>
        <View style={styles.line}>
          <Chip label="상호 줄" selected={target === 'store'} onPress={() => setTarget('store')} />
          <Chip label="합계 줄" selected={target === 'total'} onPress={() => setTarget('total')} />
          <Chip label="범위 다시 잡기" selected={false} onPress={() => setStep('frame')} />
        </View>
        {board('오릴 자리', ['store', 'total'])}
        <View style={styles.preview}>
          <CutPiece shown={shown} rect={target === 'store' ? store : total} maxHeight={80} />
        </View>
        {nudges}
        <View style={styles.line}>
          <Chip label="취소" selected={false} onPress={onCancel} />
          <Chip
            label="다음: 금액 확인"
            selected
            onPress={() => {
              setError('');
              setStep('check');
              ocr.start(draft, base);
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: theme.paper }} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
      {ocr.asking(draft, base) && (
        <View style={[styles.consent, { borderColor: theme.accent }]}>
          <Ink style={receipt.center}>
            {'상호를 자동으로 입력할까요?\n상호 네모 부분의 사진이 독일 업체\nOCR.space로 전송됩니다.\n처리 후 삭제한다고 안내하는 서비스입니다.\n동의하면 다음부터 자동으로 읽습니다.'}
          </Ink>
          <Chip label="동의하고 상호 읽기" selected onPress={() => ocr.agree(draft, base)} />
        </View>
      )}
      {ocr.reading && <Ink style={receipt.center}>상호를 읽는 중…</Ink>}
      {!ocr.reading && !!ocr.notice && <Ink muted style={receipt.center}>{ocr.notice}</Ink>}
      <Ink style={receipt.center}>합계 조각</Ink>
      <CutPiece shown={shown} rect={total} maxHeight={140} />
      <TextInput
        style={inputStyle}
        value={draft.amount}
        onChangeText={(amount) => change({ amount })}
        accessibilityLabel="합계 엔화"
        placeholder="조각에 적힌 합계 (¥)"
        keyboardType="numbers-and-punctuation"
      />
      <Ink style={receipt.center}>상호 조각</Ink>
      <CutPiece shown={shown} rect={store} maxHeight={140} />
      <KaoInput
        style={inputStyle}
        value={draft.label}
        onChangeText={(label) => change({ label })}
        accessibilityLabel="상호 표기"
        placeholder="상호 (예: 이치란 라멘)"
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
  screen: { flex: 1, paddingTop: topPad(44), paddingBottom: 24, paddingHorizontal: 12, gap: 8 },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  preview: { height: 84, justifyContent: 'center' },
  window: { overflow: 'hidden' },
  arrow: { width: 56, height: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 16 },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  form: { paddingTop: topPad(44), paddingBottom: 40, paddingHorizontal: 24, gap: 10, width: '100%', maxWidth: 440, alignSelf: 'center' },
  input: { borderWidth: 1, padding: 10, fontFamily: mono, fontSize: 16 },
  consent: { borderWidth: 1, padding: 10, gap: 8, alignItems: 'center' },
  // 오릴 글자를 가리지 않게 네모 위에 둔다.
  tag: { position: 'absolute', left: -2, bottom: '100%', fontFamily: mono, fontSize: 11, paddingHorizontal: 3 },
  // 범위가 사진 전체일 때도 이름표가 보이게 네모 안에 둔다.
  tagInside: { left: 0, bottom: undefined, top: 0 },
});
