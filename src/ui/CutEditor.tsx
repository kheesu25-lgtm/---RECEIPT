import { useRef, useState } from 'react';
import { Image, PanResponder, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ViewStyle } from 'react-native';

import { parseAmount, unitProblem } from '../domain/countries.ts';
import { useInputScroll } from './useInputScroll.ts';
import {
  centerAt, defaultPageTotal, defaultStore, defaultTotal, framedRect, isWhole, MAX_ITEMS, MAX_ITEM_NAME, nextItem, rectBetween, rectInFrame, rotatedCropBox, rotatedRatio, WHOLE,
  type Cut, type CutItem, type ReceiptFrame, type Rect,
} from '../domain/cut.ts';
import { parseTime } from '../domain/plan.ts';
import { completeDate, formatDateInput } from '../domain/trip.ts';
import { isDate } from '../domain/trip.ts';
import { Chip, mono } from './Chip.tsx';
import { KaoInput } from './KaoInput.tsx';
import { CutPiece } from './CutPiece.tsx';
import { useShown } from './Photos.tsx';
import type { Photo } from './photoTypes.ts';
import { Ink, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { TopicChips } from './TopicChips.tsx';
import type { SpendTopic } from '../domain/topics.ts';
import { fontSize, space } from './tokens.ts';

export type CutDraft = {
  date: string;
  /** 정하지 않으면 빈 글자 */
  time: string;
  /** 입력하기 전에는 빈 글자 */
  amount: string;
  label: string;
  method: 'cash' | 'card';
  /** 지출 항목. 고르지 않았으면 없다. */
  topic?: SpendTopic;
  /** 사진에서 영수증이 있는 범위 */
  frame: ReceiptFrame;
  /** 상호와 합계 자리. 범위 안의 비율이다. */
  store: Rect;
  total: Rect;
  /** 합계 말고 남기고 싶은 품목 줄. 위에서 아래 순서다. */
  items: CutItem[];
  /** 긴 영수증에서 합계가 있는 장. 없으면 첫 사진이다. 이 사진에서는 범위 없이 사진 전체를 기준으로 오린다. */
  totalPhotoId?: string;
};

export const newDraft = (date: string, time = ''): CutDraft => ({
  date, time, amount: '', label: '', method: 'cash', frame: WHOLE, store: defaultStore, total: defaultTotal, items: [],
});

export type CutResult = { date: string; time: string; amount: number; label: string; method: 'cash' | 'card'; topic?: SpendTopic; cut: Cut };

type Target = 'store' | 'total' | 'item';
const names: Record<Target | 'frame', string> = { frame: '영수증', store: '상호', total: '합계', item: '품목' };

type Props = {
  photo: Photo;
  /** 긴 영수증에서 이어 찍은 장. 합계를 이 장에서 오릴 수 있다. */
  pages?: readonly Photo[];
  initial: CutDraft;
  onSave: (result: CutResult) => void;
  /** 지금 정리하지 않고 사진과 잡은 범위만 갤러리에 둔다. 이미 저장한 지출을 다시 오릴 때는 없다. */
  onKeep?: (frame: ReceiptFrame) => void;
  /** 긴 영수증에서 합치기 화면으로 돌아간다. */
  onBack?: () => void;
  onCancel: () => void;
};

/** 1단계에서 영수증 범위를 잡고, 2단계에서 상호·합계 줄을 오리고, 3단계에서 조각을 보며 한글 표기와 금액을 확인한다. */
export function CutEditor({ photo, pages = [], initial, onSave, onKeep, onBack, onCancel }: Props) {
  const theme = useTheme();
  const { reveal, ...inputScroll } = useInputScroll();
  // 오릴 때는 원래 색의 원본을 본다.
  const { shown: mainShown, error: mainError } = useShown(photo, 'color', 9);
  const [step, setStep] = useState<'frame' | 'cut' | 'check'>('frame');
  const [target, setTarget] = useState<Target>('store');
  const [itemIndex, setItemIndex] = useState(0);
  const [draft, setDraft] = useState(initial);
  const angle = initial.frame.angle ?? 0;
  // 합계를 다른 장에서 오리는 중이면 그 장의 사진을 쓴다.
  const totalPage = pages.find((page) => page.id === draft.totalPhotoId);
  const { shown: pageShown, error: pageError } = useShown(totalPage ?? photo, 'color', 9);
  const onPage = step === 'cut' && target === 'total' && !!totalPage;
  const shown = onPage ? pageShown : mainShown;
  const photoError = onPage ? pageError : mainError;
  // 상호·합계 자리를 어느 범위 안의 비율로 적었는지
  const [base, setBase] = useState(initial.frame);
  // 자리를 한 번이라도 잡았으면 범위를 바꿔도 같은 곳에 남긴다.
  const [placed, setPlaced] = useState(!!initial.amount);
  const [error, setError] = useState('');
  const [area, setArea] = useState({ width: 0, height: 0 });
  const change = (part: Partial<CutDraft>) => setDraft((current) => ({ ...current, ...part }));

  // 범위를 잡을 때는 사진 전체를, 줄을 오릴 때는 영수증 범위만 남은 자리에 맞춰 보여준다.
  const view = step === 'frame' || onPage ? WHOLE : base;
  const viewAngle = onPage ? 0 : angle;
  const ratio = shown ? 1 / rotatedCropBox(view, shown.ratio, 1, viewAngle).height : 1;
  // 확대는 단추로 한다. 사진 위에서는 손가락이 네모를 그리기 때문이다. 확대하면 `화면 이동`으로 사진을 밀어 본다.
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState(false);
  const width = shown ? Math.min(area.width, area.height * ratio) * zoom : 0;
  const size = { width, height: shown ? width / ratio : 0 };
  const crop = shown && width > 0 ? rotatedCropBox(view, shown.ratio, width, viewAngle) : null;

  const editing: Target | 'frame' = step === 'frame' ? 'frame' : target;
  const item = Math.min(itemIndex, Math.max(0, draft.items.length - 1));
  const rect = editing === 'item' ? draft.items[item]?.rect ?? nextItem([]) : draft[editing];
  // 지금 고른 줄(범위·상호·합계·품목 중 하나)의 자리를 바꾼다.
  const setEdited = (next: Rect) => setDraft((current) => editing === 'item'
    ? { ...current, items: current.items.map((it, i) => (i === item ? { ...it, rect: next } : it)) }
    : { ...current, [editing]: next });
  const latest = useRef({ size, rect, setEdited });
  latest.current = { size, rect, setEdited };
  const [responder] = useState(() => {
    let start = { x: 0, y: 0 };
    const set = (next: Rect) => latest.current.setEdited(next);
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
        if (moved(g)) set({ ...rectBetween(start.x, start.y, end(g).x, end(g).y), tilt: latest.current.rect.tilt });
      },
      // 끌지 않고 누르기만 하면 지금 크기 그대로 그 자리로 옮긴다.
      onPanResponderRelease: (_, g) => {
        if (!moved(g)) set(centerAt(latest.current.rect, start.x, start.y));
      },
    });
  });
  const noScroll = Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', cursor: 'crosshair' } as unknown as ViewStyle) : null;

  type Box = { id: string; rect: Rect; name: string; active: boolean };
  const outline = ({ id, rect: r, name, active }: Box) => {
    return (
      <View
        key={id}
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: r.x * size.width,
          top: r.y * size.height,
          width: r.w * size.width,
          height: r.h * size.height,
          transform: [{ rotate: `${r.tilt ?? 0}deg` }],
          borderWidth: active ? 3 : 1,
          borderStyle: active ? 'solid' : 'dashed',
          borderColor: theme.accent,
        }}
      >
        <Ink style={[styles.tag, id === 'frame' && styles.tagInside, { backgroundColor: theme.paper }]}>{name}</Ink>
      </View>
    );
  };

  const adjust = setEdited;
  /** 사진 위에 그려 보이는 네모들 */
  const boxesOf = (): Box[] => step === 'frame'
    ? [{ id: 'frame', rect: draft.frame, name: names.frame, active: true }]
    : [
      ...(onPage ? [] : [{ id: 'store', rect: draft.store, name: names.store, active: editing === 'store' }]),
      ...(onPage ? [] : draft.items.map((it, i) => ({ id: `item-${i}`, rect: it.rect, name: it.name || `품목 ${i + 1}`, active: editing === 'item' && i === item }))),
      { id: 'total', rect: draft.total, name: names.total, active: editing === 'total' },
    ];
  const withAngle = (rect: Rect): ReceiptFrame => angle ? { ...rect, angle } : rect;

  const confirmFrame = () => {
    if (placed && mainShown && base !== draft.frame) {
      const aspect = rotatedRatio(mainShown.ratio, angle);
      const move = (rect: Rect) => rectInFrame(framedRect(rect, base, aspect), draft.frame, aspect);
      change({ store: move(draft.store), items: draft.items.map((it) => ({ ...it, rect: move(it.rect) })), ...(draft.totalPhotoId ? {} : { total: move(draft.total) }) });
    }
    setBase(draft.frame);
    setPlaced(true);
    setStep('cut');
  };
  const inputStyle = [styles.input, { color: theme.ink, borderColor: theme.muted }];

  const save = () => {
    const amount = parseAmount(draft.amount, 'JPY');
    if (amount === null || amount === 0) return setError(unitProblem(draft.amount, 'JPY') ?? '합계 조각을 보고 엔화 금액을 정수로 입력하세요');
    if (!isDate(completeDate(draft.date))) return setError('달력에 있는 날짜를 2027-01-31 형식으로 입력하세요');
    const time = parseTime(draft.time);
    if (time === null) return setError('시각을 1230처럼 숫자 4자리로 입력하거나 비워 두세요');
    onSave({
      date: completeDate(draft.date),
      time,
      amount,
      label: draft.label.trim(),
      method: draft.method,
      topic: draft.topic,
      cut: { photoId: photo.id, store: draft.store, total: draft.total, ...(draft.items.length ? { items: draft.items } : {}), ...(totalPage ? { totalPhotoId: totalPage.id } : {}), local: true, ...(isWhole(base) && !angle ? {} : { frame: withAngle(base) }) },
    });
  };

  /** 끌어서 네모를 그리는 사진. view 범위만 보여준다. */
  const board = (label: string, boxes: readonly Box[]) => (
    // 단계가 바뀌어도 다른 줄의 View를 물려받지 않게 key를 둔다. 물려받으면 크기를 다시 재지 않아 사진 위가 잘린다.
    <View key={`${step}-${target}-${onPage}`} style={styles.area} onLayout={(e) => setArea(e.nativeEvent.layout)}>
      {!!photoError && <Ink style={receipt.center}>{photoError}</Ink>}
      {shown && crop && (() => {
        const sheet = (
          <View style={size}>
            <View style={[size, styles.window]}>
              <Image
                source={{ uri: shown.uri }}
                style={{
                  position: 'absolute', left: crop.left, top: crop.top, width: crop.imageWidth, height: crop.imageHeight,
                  transform: [{ rotate: `${crop.rotation}deg` }],
                }}
              />
            </View>
            <View {...(pan ? {} : responder.panHandlers)} accessibilityLabel={label} style={[StyleSheet.absoluteFill, pan ? null : noScroll]}>
              {boxes.map(outline)}
            </View>
          </View>
        );
        if (zoom === 1) return sheet;
        return (
          // 사진이 칸보다 작을 때(예: 1.5배인데 세로로만 큰 경우)도 가운데에 놓는다.
          <ScrollView style={StyleSheet.absoluteFill} scrollEnabled={pan} nestedScrollEnabled
            contentContainerStyle={{ minHeight: area.height, justifyContent: 'center' }}>
            <ScrollView horizontal scrollEnabled={pan} nestedScrollEnabled
              contentContainerStyle={{ minWidth: area.width, justifyContent: 'center' }}>{sheet}</ScrollView>
          </ScrollView>
        );
      })()}
    </View>
  );
  const zoomBar = (
    <View style={styles.line}>
      <Chip label="－" selected={false} onPress={() => setZoom((z) => Math.max(1, z - 0.5))} />
      <Chip label={`확대 ${zoom}배`} selected={zoom > 1} onPress={() => { setZoom(1); setPan(false); }} />
      <Chip label="＋" selected={false} onPress={() => setZoom((z) => Math.min(4, z + 0.5))} />
      {zoom > 1 && <Chip label={pan ? '손가락: 화면 이동' : '손가락: 네모 그리기'} selected={pan} onPress={() => setPan((p) => !p)} />}
    </View>
  );

  // 크기는 손가락으로 끌어 그리고, 단추는 자리만 조금씩 옮긴다.
  const move = (dx: number, dy: number) => adjust(centerAt(rect, rect.x + rect.w / 2 + dx, rect.y + rect.h / 2 + dy));
  const turn = (delta: number) => {
    const tilt = ((rect.tilt ?? 0) + delta + 540) % 360 - 180;
    adjust({ ...rect, tilt });
  };
  const arrows = [
    ['◀', '박스를 왼쪽으로', () => move(-0.01, 0)],
    ['▲', '박스를 위로', () => move(0, -0.01)],
    ['▼', '박스를 아래로', () => move(0, 0.01)],
    ['▶', '박스를 오른쪽으로', () => move(0.01, 0)],
    ['↺', '박스를 왼쪽으로 회전', () => turn(-2)],
    ['↻', '박스를 오른쪽으로 회전', () => turn(2)],
  ] as const;
  const nudges = (
    <View style={styles.line}>
      {arrows.map(([mark, name, act]) => (
        <Pressable
          key={mark}
          accessibilityRole="button"
          accessibilityLabel={name}
          onPress={act}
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
        <Ink style={receipt.center}>영수증 범위를 그린 뒤 박스의 위치와 기울기를 맞추세요. 그대로 두면 사진 전체를 씁니다.</Ink>
        {board('영수증 범위', boxesOf())}
        {zoomBar}
        {nudges}
        <View style={styles.line}>
          {onBack && <Chip label="← 뒤로 (합치기)" selected={false} onPress={onBack} />}
          <Chip label="취소" selected={false} onPress={onCancel} />
          <Chip label="사진 전체" selected={false} onPress={() => change({ frame: WHOLE })} />
          <Chip label="다음: 줄 오리기" selected onPress={confirmFrame} />
        </View>
        {onKeep && (
          <View style={styles.line}>
            <Chip label="저장만 하기 (나중에 편집)" selected={false} tall onPress={() => onKeep(withAngle(draft.frame))} />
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
          <Chip label={draft.items.length ? `품목 줄 (${draft.items.length})` : '품목 줄'} selected={target === 'item'} onPress={() => {
            if (!draft.items.length) change({ items: [{ rect: nextItem([]) }] });
            setItemIndex(0);
            setTarget('item');
          }} />
          <Chip label="합계 줄" selected={target === 'total'} onPress={() => setTarget('total')} />
          <Chip label="범위 다시 잡기" selected={false} onPress={() => setStep('frame')} />
        </View>
        {target === 'item' && (
          <View style={styles.line}>
            {draft.items.map((_, i) => (
              <Chip key={i} label={`품목 ${i + 1}`} selected={i === item} onPress={() => setItemIndex(i)} />
            ))}
            {draft.items.length < MAX_ITEMS && (
              <Chip label="+ 품목 추가" selected={false} onPress={() => {
                change({ items: [...draft.items, { rect: nextItem(draft.items) }] });
                setItemIndex(draft.items.length);
              }} />
            )}
            <Chip label="이 품목 지우기" selected={false} onPress={() => {
              const items = draft.items.filter((_, i) => i !== item);
              change({ items });
              setItemIndex(0);
              if (!items.length) setTarget('store');
            }} />
          </View>
        )}
        {target === 'total' && pages.length > 0 && (
          <View style={styles.line}>
            <Chip label="합계: 첫 장" selected={!totalPage} onPress={() => change({ totalPhotoId: undefined, total: defaultTotal })} />
            {pages.map((page, index) => (
              <Chip key={page.id} label={`합계: ${index + 2}번째 장`} selected={totalPage?.id === page.id}
                onPress={() => change({ totalPhotoId: page.id, total: defaultPageTotal })} />
            ))}
          </View>
        )}
        {board('오릴 자리', boxesOf())}
        {zoomBar}
        <View style={styles.preview}>
          {target === 'total' && totalPage
            ? <CutPiece shown={pageShown} rect={draft.total} maxHeight={80} />
            : <CutPiece shown={mainShown} rect={target === 'item' ? draft.items[item]?.rect ?? draft.store : draft[target]} frame={base} angle={angle} maxHeight={80} />}
        </View>
        {nudges}
        <View style={styles.line}>
          <Chip label="취소" selected={false} onPress={onCancel} />
          <Chip label="다음: 금액 확인" selected onPress={() => setStep('check')} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView {...inputScroll} onLayout={reveal} style={{ backgroundColor: theme.paper }} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
      <Ink style={receipt.center}>합계 조각</Ink>
      {totalPage
        ? <CutPiece shown={pageShown} rect={draft.total} maxHeight={140} />
        : <CutPiece shown={mainShown} rect={draft.total} frame={base} angle={angle} maxHeight={140} />}
      <TextInput
        style={inputStyle}
        value={draft.amount}
        onChangeText={(amount) => change({ amount })}
        accessibilityLabel="합계 엔화"
        placeholder="조각에 적힌 합계 (¥)"
        keyboardType="numbers-and-punctuation"
      />
      {!!unitProblem(draft.amount, 'JPY') && <Ink style={[receipt.center, { color: theme.error }]}>{unitProblem(draft.amount, 'JPY')}</Ink>}
      {draft.items.length > 0 && <Ink style={receipt.center}>품목 조각</Ink>}
      {draft.items.map((it, i) => (
        <View key={i} style={styles.itemRow}>
          <CutPiece shown={mainShown} rect={it.rect} frame={base} angle={angle} maxHeight={60} />
          <KaoInput
            style={inputStyle}
            value={it.name ?? ''}
            onChangeText={(name) => change({ items: draft.items.map((x, j) => (j === i ? { ...x, name: name.slice(0, MAX_ITEM_NAME) } : x)) })}
            accessibilityLabel={`품목 ${i + 1} 이름`}
            placeholder={`품목 ${i + 1} 이름 (예: 우유)`}
          />
        </View>
      ))}
      <Ink style={receipt.center}>상호 조각</Ink>
      <CutPiece shown={mainShown} rect={draft.store} frame={base} angle={angle} maxHeight={140} />
      <KaoInput
        style={inputStyle}
        value={draft.label}
        onChangeText={(label) => change({ label })}
        accessibilityLabel="상호 표기"
        placeholder="상호 (예: 이치란 라멘)"
      />
      <TextInput style={inputStyle} value={draft.date} onChangeText={(text) => change({ date: formatDateInput(text) })}
        accessibilityLabel="영수증 날짜" placeholder="날짜 (예: 20261206)" inputMode="numeric" />
      <TextInput
        style={inputStyle}
        value={draft.time}
        onChangeText={(time) => change({ time })}
        accessibilityLabel="영수증 시각"
        placeholder="시각 (숫자 4자리, 예: 1230)"
        keyboardType="numbers-and-punctuation"
      />
      <Ink muted style={receipt.center}>다시 오리기로 영수증을 확인하고 와도 입력한 내용은 그대로 남아요.</Ink>
      <View style={styles.line}>
        <Chip label="현금" selected={draft.method === 'cash'} onPress={() => change({ method: 'cash' })} />
        <Chip label="카드" selected={draft.method === 'card'} onPress={() => change({ method: 'card' })} />
      </View>
      <TopicChips value={draft.topic} onChange={(topic) => change({ topic })} />
      {!!error && error !== unitProblem(draft.amount, 'JPY') && <Ink style={[receipt.center, { color: theme.error }]}>{error}</Ink>}
      <Chip label="영수증 저장" selected onPress={save} />
      <View style={styles.line}>
        <Chip label="다시 오리기" selected={false} onPress={() => setStep('cut')} />
        <Chip label="취소" selected={false} onPress={onCancel} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: topPad(44), paddingBottom: space.xxl, paddingHorizontal: space.lg, gap: space.md },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  preview: { height: 84, justifyContent: 'center' },
  window: { overflow: 'hidden' },
  arrow: { width: 44, height: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: fontSize.strong },
  itemRow: { gap: space.sm },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  form: { paddingTop: topPad(44), paddingBottom: 40, paddingHorizontal: space.xxl, gap: space.lg, width: '100%', maxWidth: 440, alignSelf: 'center' },
  input: { borderWidth: 1, padding: space.lg, fontFamily: mono, fontSize: fontSize.strong },
  // 오릴 글자를 가리지 않게 네모 위에 둔다.
  tag: { position: 'absolute', left: -2, bottom: '100%', fontFamily: mono, fontSize: fontSize.small, paddingHorizontal: space.xs },
  // 범위가 사진 전체일 때도 이름표가 보이게 네모 안에 둔다.
  tagInside: { left: 0, bottom: undefined, top: 0 },
});
