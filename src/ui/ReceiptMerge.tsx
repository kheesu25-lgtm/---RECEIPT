import { useEffect, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import { Image, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';

import { centerAt, rectBetween, WHOLE, type Rect } from '../domain/cut.ts';
import { Chip } from './Chip.tsx';
import { useShown } from './Photos.tsx';
import type { Photo } from './photoTypes.ts';
import { Ink, styles as receipt } from './Receipt.tsx';
import { saveDataToGallery } from './photoStore';
import { captureImage } from './saveImage';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { fontSize, space, palette } from './tokens.ts';

const noScroll = Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none' } as unknown as ViewStyle) : null;

/** 한 장에서 영수증 부분만 손가락으로 끌어 네모로 오려 낸다. 배경은 합칠 때 빠진다. 원본은 바꾸지 않는다. */
function CutPage({ photo, rect, onChange }: { photo: Photo; rect: Rect; onChange: (rect: Rect) => void }) {
  const theme = useTheme();
  const { shown, error } = useShown(photo, 'color', 9);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const width = shown ? Math.min(area.width, area.height * shown.ratio) : 0;
  const size = { width, height: shown ? width / shown.ratio : 0 };
  const latest = useRef({ size, rect, onChange });
  latest.current = { size, rect, onChange };
  const [responder] = useState(() => {
    let start = { x: 0, y: 0 };
    const moved = (g: { dx: number; dy: number }) => Math.abs(g.dx) + Math.abs(g.dy) > 8;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { locationX, locationY } = e.nativeEvent;
        start = { x: locationX / latest.current.size.width, y: locationY / latest.current.size.height };
      },
      onPanResponderMove: (_, g) => {
        if (!moved(g)) return;
        const { size: s } = latest.current;
        latest.current.onChange(rectBetween(start.x, start.y, start.x + g.dx / s.width, start.y + g.dy / s.height));
      },
      // 끌지 않고 누르면 지금 크기 그대로 그 자리로 옮긴다.
      onPanResponderRelease: (_, g) => {
        if (!moved(g)) latest.current.onChange(centerAt(latest.current.rect, start.x, start.y));
      },
    });
  });
  return (
    <View style={styles.area} onLayout={(e) => setArea(e.nativeEvent.layout)}>
      {!!error && <Ink style={receipt.center}>{error}</Ink>}
      {shown && width > 0 && (
        <View style={size}>
          <Image source={{ uri: shown.uri }} style={size} />
          <View {...responder.panHandlers} accessibilityLabel="오릴 영수증 범위" style={[StyleSheet.absoluteFill, noScroll]}>
            <View pointerEvents="none" style={{
              position: 'absolute', left: rect.x * size.width, top: rect.y * size.height,
              width: rect.w * size.width, height: rect.h * size.height,
              borderWidth: 3, borderColor: theme.accent, backgroundColor: palette.whiteFaint,
            }} />
          </View>
        </View>
      )}
    </View>
  );
}

type Offset = { dx: number; dy: number };
type Placed = { photo: Photo; rect: Rect; ratio: number; width: number; height: number; left: number; top: number };

/** 오려 낸 한 조각. 손가락으로 끌어 옮긴다. */
function Piece({ item, selected, onSelect, onMove, onDrag }: {
  item: Placed; selected: boolean; onSelect: () => void; onMove: (dx: number, dy: number) => void; onDrag: (dragging: boolean) => void;
}) {
  const { shown } = useShown(item.photo, 'color', 9);
  const latest = useRef({ onSelect, onMove, onDrag, item });
  latest.current = { onSelect, onMove, onDrag, item };
  const [responder] = useState(() => {
    let last = { dx: 0, dy: 0 };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { last = { dx: 0, dy: 0 }; latest.current.onSelect(); latest.current.onDrag(true); },
      onPanResponderMove: (_, g) => {
        latest.current.onMove(g.dx - last.dx, g.dy - last.dy);
        last = { dx: g.dx, dy: g.dy };
      },
      onPanResponderRelease: () => latest.current.onDrag(false),
      onPanResponderTerminate: () => latest.current.onDrag(false),
    });
  });
  const { rect, width, height, left, top } = item;
  const imageWidth = width / rect.w;
  const imageHeight = shown ? imageWidth / shown.ratio : 0;
  return (
    <View {...responder.panHandlers} accessibilityLabel={`합칠 조각 ${selected ? '(고름)' : ''}`}
      style={[{ position: 'absolute', left, top, width, height, overflow: 'hidden' }, noScroll]}>
      {shown && <Image source={{ uri: shown.uri }} pointerEvents="none"
        style={{ width: imageWidth, height: imageHeight, marginLeft: -rect.x * imageWidth, marginTop: -rect.y * imageHeight }} />}
    </View>
  );
}

/** 줄마다 같은 너비로 나란히 놓이는 단추 */
function Btn(props: ComponentProps<typeof Chip>) {
  return <View style={styles.cell}><Chip {...props} fill tall /></View>;
}

type Props = {
  /** 찍은 순서대로. 첫 장이 맨 위다. */
  pages: readonly Photo[];
  /** 합친 그림을 사진으로 저장한다. 실패하면 undefined. */
  onMerge: (dataUri: string) => Promise<Photo | undefined>;
  onCancel: () => void;
  /** 사진 보관소가 알려 준 저장 실패 이유 */
  saveError?: string;
};

/**
 * 길게 찍은 여러 장을 한 장으로 합친다.
 * 1단계: 장마다 영수증 부분만 오려 배경을 뺀다. 2단계: 조각을 위에서 아래로 놓고 손가락으로 끌어 맞춘다.
 */
export function ReceiptMerge({ pages, onMerge, onCancel, saveError }: Props) {
  const theme = useTheme();
  const stack = useRef<ComponentRef<typeof View>>(null);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [phase, setPhase] = useState<'cut' | 'arrange'>('cut');
  const [index, setIndex] = useState(0);
  const [rects, setRects] = useState<Rect[]>(() => pages.map(() => WHOLE));
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const [offsets, setOffsets] = useState<Offset[]>(() => pages.map(() => ({ dx: 0, dy: 0 })));
  const [selected, setSelected] = useState(pages.length > 1 ? 1 : 0);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [width, setWidth] = useState(0);

  // 사진 크기(가로/세로)는 조각 높이를 정하는 데 쓴다.
  const { shown: probe } = useShown(pages[Math.min(index, pages.length - 1)], 'color', 9);
  useEffect(() => {
    const page = pages[Math.min(index, pages.length - 1)];
    if (probe?.ratio) setRatios((state) => state[page.id] === probe.ratio ? state : { ...state, [page.id]: probe.ratio });
  }, [probe?.ratio, index]);
  const loaded = pages.every((page) => ratios[page.id]);

  const items: Placed[] = [];
  pages.forEach((photo, i) => {
    const rect = rects[i];
    const ratio = ratios[photo.id] ?? 1;
    const height = width * rect.h / (rect.w * ratio);
    const prev = items[i - 1];
    items.push({
      photo, rect, ratio, width, height,
      left: i === 0 ? 0 : offsets[i].dx,
      top: i === 0 ? 0 : prev.top + prev.height + offsets[i].dy,
    });
  });
  const canvasHeight = Math.max(1, ...items.map((item) => item.top + item.height));
  const pick = Math.min(selected, items.length - 1);

  const setRect = (rect: Rect) => setRects((list) => list.map((value, i) => i === index ? rect : value));
  const shift = (i: number, dx: number, dy: number) => setOffsets((list) =>
    list.map((value, j) => j === i ? { dx: value.dx + dx, dy: value.dy + dy } : value));

  // 오려 낸 두 번째 장부터는 위 장 바로 아래에 놓고 시작한다.
  const toArrange = () => { setPhase('arrange'); setOffsets(pages.map(() => ({ dx: 0, dy: 0 }))); setSelected(pages.length > 1 ? 1 : 0); };

  const merge = async () => {
    if (busy || !loaded || width <= 0) return;
    setBusy(true);
    setError('');
    try {
      const { uri } = await captureImage(stack);
      const merged = await onMerge(uri);
      if (!merged) setError('합친 사진을 저장하지 못했습니다. 상호와 합계만 보이게 영수증을 다시 찍어 주세요.');
    } catch (cause) {
      console.warn('영수증을 합치지 못했습니다.', cause);
      const why = cause instanceof Error && cause.message ? ` (${cause.message.slice(0, 120)})` : '';
      setError(`사진을 합치지 못했습니다${why}. 장이 많거나 길면 기기에서 만들지 못할 수 있어요. 상호와 합계만 보이게 영수증을 다시 찍어 주세요.`);
    } finally {
      setBusy(false);
    }
  };

  /** 맞춘 모양 그대로를 사진 앱(웹은 내려받기)에 저장한다. 합치기와 따로 쓸 수 있다. */
  const [notice, setNotice] = useState('');
  const toGallery = async () => {
    if (busy || !loaded || width <= 0) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { uri } = await captureImage(stack);
      setNotice(await saveDataToGallery(uri) ? '갤러리에 저장했어요.' : '사진 접근을 허용해야 갤러리에 저장할 수 있어요.');
    } catch (cause) {
      console.warn('합친 사진을 갤러리에 저장하지 못했습니다.', cause);
      setError('갤러리에 저장하지 못했습니다. 장이 많거나 길면 기기에서 만들지 못할 수 있어요.');
    } finally {
      setBusy(false);
    }
  };

  if (phase === 'cut') {
    const last = index >= pages.length - 1;
    return (
      <View style={[styles.screen, { backgroundColor: theme.paper }]}>
        <View style={[styles.head, { borderColor: theme.accent }]}>
          <Ink accessibilityRole="header" style={receipt.center}>영수증 합치기 · {index + 1}/{pages.length}번째 장</Ink>
          <Ink muted style={receipt.center}>영수증이 있는 부분만 손가락으로 끌어 네모로 잡으세요. 배경은 합칠 때 빠지고 원본은 그대로 보관해요.</Ink>
        </View>
        <CutPage key={pages[index].id} photo={pages[index]} rect={rects[index]} onChange={setRect} />
        <View style={styles.bar}>
          {pages.length > 1 && (
            <View style={[styles.row, styles.wrap]}>
              {pages.map((page, i) => (
                <Btn key={page.id} label={`${i + 1}번째 장`} selected={index === i} onPress={() => setIndex(i)} />
              ))}
            </View>
          )}
          <View style={styles.row}>
            <Btn label="이전 장" selected={false} onPress={() => setIndex((i) => Math.max(0, i - 1))} />
            <Btn label="사진 전체" selected={false} onPress={() => setRect(WHOLE)} />
            {last
              ? <Btn label="다음: 맞추기" selected tall onPress={toArrange} />
              : <Btn label="다음 장" selected onPress={() => setIndex((i) => i + 1)} />}
          </View>
          <View style={styles.row}>
              <Btn label="취소" selected={false} tall onPress={onCancel} />
          </View>
        </View>
      </View>
    );
  }

  const sel = items[pick];
  /** 그 장을 고르고 화면을 그 조각 위치로 옮긴다. */
  const goTo = (i: number) => {
    setSelected(i);
    scroller.current?.scrollTo({ y: Math.max(0, (items[i]?.top ?? 0) - 8), animated: true });
  };
  const nudges = [
    ['◀', '왼쪽으로', -1, 0], ['▲', '위로', 0, -1], ['▼', '아래로', 0, 1], ['▶', '오른쪽으로', 1, 0],
  ] as const;
  return (
    <View style={[styles.screen, { backgroundColor: theme.paper }]}>
      <View style={[styles.head, { borderColor: theme.accent }]}>
        <Ink accessibilityRole="header" style={receipt.center}>영수증 합치기 · 맞추기</Ink>
        <Ink muted style={receipt.center}>조각을 끌어 글자를 이으세요. 양옆 빈 곳을 밀면 스크롤돼요.</Ink>
      </View>
      <ScrollView ref={scroller} scrollEnabled={!dragging} contentContainerStyle={styles.content}>
        <View style={styles.preview} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width * 0.7))}>
          {width > 0 && (
            // 양옆을 비워 둬 그 자리를 밀어 스크롤할 수 있게 한다.
            <View style={{ width, height: canvasHeight, alignSelf: 'center' }}>
              <View ref={stack} collapsable={false} accessibilityLabel="합친 영수증 미리보기"
                style={{ width, height: canvasHeight, backgroundColor: palette.white, overflow: 'hidden' }}>
                {items.map((item, i) => (
                  <Piece key={item.photo.id} item={item} selected={i === pick}
                    onSelect={() => setSelected(i)}
                    onMove={(dx, dy) => { if (i > 0) shift(i, dx, dy); }}
                    onDrag={setDragging} />
                ))}
              </View>
              {sel && (
                <View pointerEvents="none" style={{
                  position: 'absolute', left: sel.left, top: sel.top, width: sel.width, height: sel.height,
                  borderWidth: 2, borderStyle: 'dashed', borderColor: theme.accent,
                }} />
              )}
            </View>
          )}
        </View>
        {!!error && <Ink style={[receipt.center, { color: theme.error }]}>{error}</Ink>}
        {!!error && !!saveError && <Ink muted style={receipt.center}>{saveError}</Ink>}
      </ScrollView>
      <View style={styles.bar}>
        {pages.length > 1 && (
          <View style={[styles.row, styles.wrap]}>
            {pages.map((page, i) => (
              <Btn key={page.id} label={`${i + 1}번째 장`} selected={pick === i} onPress={() => goTo(i)} />
            ))}
          </View>
        )}
        <View style={styles.row}>
          {nudges.map(([mark, name, dx, dy]) => (
            <Pressable key={mark} accessibilityRole="button" accessibilityLabel={`고른 조각을 ${name}`}
              onPress={() => { if (pick > 0) shift(pick, dx * 2, dy * 2); }}
              style={[styles.step, { borderColor: theme.accent }]}>
              <Ink style={styles.stepText}>{mark}</Ink>
            </Pressable>
          ))}
        </View>
        {!!notice && <Ink style={receipt.center}>{notice}</Ink>}
        <View style={styles.row}>
          <Btn label={busy ? '처리 중…' : loaded ? '합치기' : '사진 불러오는 중…'} selected tall onPress={() => { void merge(); }} />
          <Btn label="갤러리에 저장" selected={false} tall onPress={() => { void toGallery(); }} />
        </View>
        <View style={styles.row}>
          <Btn label="범위 다시 잡기" selected={false} tall onPress={() => { if (!busy) setPhase('cut'); }} />
          <Btn label="취소" selected={false} tall onPress={() => { if (!busy) onCancel(); }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { borderBottomWidth: 2, paddingTop: topPad(10), paddingBottom: space.lg, paddingHorizontal: space.xl, gap: space.xs },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.md },
  content: { padding: space.lg, gap: space.lg, maxWidth: 480, width: '100%', alignSelf: 'center' },
  preview: { width: '100%' },
  bar: { paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  wrap: { flexWrap: 'wrap' },
  cell: { flexGrow: 1, flexBasis: 0, minWidth: 92 },
  step: { flex: 1, minHeight: 40, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: fontSize.body },
});
