import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, PanResponder, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { moveTo, resize, rotate, stick, topLimit, type PhotoLayout } from '../domain/layout.ts';
import { dotCells, photoTints, type DotCell, type Mode, type PhotoTint } from '../domain/saved.ts';
import { Chip, mono } from './Chip.tsx';
// 확장자를 빼야 웹에서 photoStore.web.ts가 선택된다.
import { photoStore } from './photoStore';
import { CAMERA_DENIED, type Photo, type PhotoSource, type Shown } from './photoTypes.ts';
import { useTheme } from './theme.ts';
import { fontSize, space } from './tokens.ts';

const dotNames: Record<DotCell, string> = { 6: '작은 점', 9: '중간 점', 13: '큰 점' };
const tintNames: Record<PhotoTint, string> = { 0: '없음', 1: '은은하게', 2: '강하게' };
/** 포인트 색을 겹치는 진하기 */
const tintStrength: Record<PhotoTint, number> = { 0: 0, 1: 0.4, 2: 0.75 };

/** 저장한 사진 목록을 불러오고 추가·삭제한다. */
export function usePhotos() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  const append = (added: Photo[]) =>
    setPhotos((list) => [...list, ...added.filter((p) => !list.some((item) => item.id === p.id))]);

  useEffect(() => {
    photoStore.load()
      .then(append, () => setError('저장된 사진을 불러오지 못했습니다'))
      .finally(() => setLoaded(true));
  }, []);

  /** 새로 넣은 사진을 돌려준다. */
  const add = async (source: PhotoSource = 'photos'): Promise<Photo[]> => {
    setError('');
    try {
      const added = await photoStore.add(source);
      append(added);
      return added;
    } catch (problem) {
      const denied = problem instanceof Error && problem.message === CAMERA_DENIED;
      setError(denied ? CAMERA_DENIED : '사진을 모두 저장하지 못했습니다.\n앱을 다시 열어 확인하세요');
      return [];
    }
  };

  /** 만든 그림을 사진으로 저장한다. 실패하면 undefined. */
  const addImage = async (dataUri: string, like: Photo): Promise<Photo | undefined> => {
    setError('');
    try {
      const added = await photoStore.addImage(dataUri, like);
      append([added]);
      return added;
    } catch (cause) {
      console.warn('합친 사진을 저장하지 못했습니다.', cause);
      const why = cause instanceof Error && cause.message ? ` (${cause.message.slice(0, 120)})` : '';
      setError(`합친 사진을 저장하지 못했습니다${why}`);
      return undefined;
    }
  };

  const remove = async (photo: Photo) => {
    setError('');
    try {
      await photoStore.remove(photo);
      setPhotos((list) => list.filter((item) => item.id !== photo.id));
      return true;
    } catch {
      setError('사진을 삭제하지 못했습니다');
      return false;
    }
  };

  return { photos, loaded, error, add, addImage, remove, append };
}

/** 모드에 맞게 변환한 그림을 만든다. */
export function useShown(photo: Photo, mode: Mode, cell: DotCell) {
  const [shown, setShown] = useState<Shown>();
  const [error, setError] = useState('');
  // 하프톤이 아니면 점 크기가 바뀌어도 다시 만들 필요가 없다.
  const usedCell: DotCell = mode === 'halftone' ? cell : 9;

  useEffect(() => {
    let active = true;
    setError('');
    photoStore.convert(photo, mode, usedCell).then(
      (next) => active && setShown(next),
      () => active && setError('이미지를 변환할 수 없습니다'),
    );
    return () => {
      active = false;
    };
  }, [photo, mode, usedCell]);

  return { shown, error };
}

function PhotoImage({ photo, mode, cell }: { photo: Photo; mode: Mode; cell: DotCell }) {
  const theme = useTheme();
  const textStyle = [styles.text, { color: theme.ink }];
  const { shown, error } = useShown(photo, mode, cell);

  if (error) return <Text style={textStyle}>{error}</Text>;
  if (!shown) return <Text style={textStyle}>변환 중…</Text>;
  const image = <Image source={{ uri: shown.uri }} style={{ width: '100%', aspectRatio: shown.ratio }} />;
  const strength = tintStrength[theme.photoTint];
  if (!strength) return image;
  // 사진 위에 포인트 색을 '색상' 혼합으로 겹쳐, 밝기는 그대로 두고 색감만 포인트 색 쪽으로 기울인다.
  // 겹침은 이 사진 안에서만 섞이게 따로 묶는다. 원본 사진 파일은 바뀌지 않는다.
  return (
    <View style={styles.tinted}>
      {image}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.accent, opacity: strength, mixBlendMode: 'color' }]} />
    </View>
  );
}

type PlacedProps = {
  /** 화면 낭독기와 선택에 쓰는 이름 */
  name: string;
  children: ReactNode;
  /** 붙인 것끼리 겹칠 때의 순서 */
  level?: number;
  layout: PhotoLayout;
  selected: boolean;
  /** 구역의 크기와 그 위에 있는 영수증 머리의 높이(above) */
  paper: { width: number; height: number; above?: number };
  onSelect: () => void;
  onChange: (layout: PhotoLayout) => void;
  /** 드래그할 사진에서 시작한 터치가 스크롤에 넘어가지 않게 한다. */
  onDragTouch?: (active: boolean) => void;
  /** 종이 안에서의 세로 위치와 높이. 붙이기를 시작할 위치와 이미지 여백을 정할 때 쓴다. */
  onMeasure: (y: number, height: number) => void;
  /** 미리보기에서는 선택하지 않는다. */
  readOnly: boolean;
};

type PhotoProps = Omit<PlacedProps, 'name' | 'children' | 'level'> & { photo: Photo; mode: Mode; cell: DotCell };

/** 영수증 안이나 위에 놓인 사진 한 장 */
export function PlacedPhoto({ photo, mode, cell, ...place }: PhotoProps) {
  return (
    <Placed {...place} name="사진 선택">
      <PhotoImage photo={photo} mode={mode} cell={cell} />
    </Placed>
  );
}

/** 영수증에 놓은 사진이나 테이프. 누르면 선택되고, 붙인 것은 선택한 뒤 끌어서 옮긴다. */
export function Placed(props: PlacedProps) {
  const { name, children, level = 1, layout, selected, paper, onSelect, onChange, onDragTouch, onMeasure, readOnly } = props;
  const theme = useTheme();
  const floating = layout.placement === 'float';
  const draggable = !readOnly && floating && selected && paper.width > 0;
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragTouch = useRef(false);
  const latest = useRef({ draggable, layout, paper, onChange, onDragTouch });
  latest.current = { draggable, layout, paper, onChange, onDragTouch };
  const startDragTouch = () => {
    if (!draggable || dragTouch.current || !onDragTouch) return;
    dragTouch.current = true;
    onDragTouch(true);
  };
  useEffect(() => () => {
    if (!dragTouch.current) return;
    dragTouch.current = false;
    onDragTouch?.(false);
  }, [draggable, onDragTouch]);
  const endDragTouch = () => {
    if (!dragTouch.current) return;
    dragTouch.current = false;
    latest.current.onDragTouch?.(false);
  };

  const [responder] = useState(() => {
    // 끌기를 넘겨받는 순간 이동 거리가 0부터 다시 세어지므로, 그 전에 움직인 거리를 따로 기억한다.
    let carried = { x: 0, y: 0 };
    const wants = (_: unknown, g: { dx: number; dy: number }) => {
      const yes = latest.current.draggable && Math.abs(g.dx) + Math.abs(g.dy) > 3;
      if (yes) carried = { x: g.dx, y: g.dy };
      return yes;
    };
    return PanResponder.create({
      onMoveShouldSetPanResponder: wants,
      onMoveShouldSetPanResponderCapture: wants,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => setOffset({ x: carried.x + g.dx, y: carried.y + g.dy }),
      onPanResponderRelease: (_, g) => {
        endDragTouch();
        const { layout: from, paper: size, onChange: change } = latest.current;
        setOffset({ x: 0, y: 0 });
        const x = from.x + (carried.x + g.dx) / size.width;
        const y = from.y + (carried.y + g.dy) / size.width;
        change(moveTo(from, x, y, size.height / size.width, topLimit((size.above ?? 0) / size.width)));
      },
      onPanResponderTerminate: () => {
        endDragTouch();
        setOffset({ x: 0, y: 0 });
      },
    });
  });

  const place: ViewStyle = floating
    ? {
        position: 'absolute',
        left: layout.x * paper.width + offset.x,
        top: layout.y * paper.width + offset.y,
        width: layout.width * paper.width,
        zIndex: selected ? level + 1 : level,
      }
    : { width: `${layout.width * 100}%`, alignSelf: 'center', marginVertical: space.sm };
  // 웹의 터치 화면에서 끄는 동안 화면이 같이 스크롤되지 않게 한다.
  const noScroll = Platform.OS === 'web' && draggable ? ({ touchAction: 'none', userSelect: 'none' } as ViewStyle) : null;

  return (
    <View
      pointerEvents={readOnly ? 'none' : 'auto'}
      {...(!readOnly ? responder.panHandlers : undefined)}
      onTouchStart={Platform.OS !== 'web' ? startDragTouch : undefined}
      onTouchEnd={Platform.OS !== 'web' ? (event) => { if (event.nativeEvent.touches.length === 0) endDragTouch(); } : undefined}
      onTouchCancel={Platform.OS !== 'web' ? endDragTouch : undefined}
      onLayout={(e) => onMeasure(e.nativeEvent.layout.y, e.nativeEvent.layout.height)}
      // 폭이 100%를 넘으면 가운데 정렬로 양옆이 똑같이 삐져나간다.
      style={[place, noScroll, { transform: [{ rotate: `${layout.rotation}deg` }] }]}
    >
      <Pressable
        accessible={!readOnly}
        accessibilityRole={readOnly ? undefined : 'button'}
        accessibilityLabel={readOnly ? undefined : name}
        accessibilityState={readOnly ? undefined : { selected }}
        disabled={readOnly}
        onPress={onSelect}
        style={[styles.frame, { borderColor: selected ? theme.accent : 'transparent' }]}
      >
        {children}
      </Pressable>
    </View>
  );
}

type ControlsProps = {
  mode: Mode;
  cell: DotCell;
  count: number;
  error: string;
  onAdd?: () => void;
  onCellChange: (cell: DotCell) => void;
};

/** 컬러 모드에서 사진에 포인트 색을 입히는 정도를 고른다. 포인트 색 고르는 곳 바로 아래에 둔다. */
export function TintControls({ tint, onChange }: { tint: PhotoTint; onChange: (tint: PhotoTint) => void }) {
  const theme = useTheme();
  return (
    <View style={styles.box}>
      <Text style={[styles.text, { color: theme.muted }]}>사진에 포인트 색 입히기</Text>
      <View style={styles.line}>
        {photoTints.map((t) => (
          <Chip key={t} label={tintNames[t]} selected={t === tint} onPress={() => onChange(t)} />
        ))}
      </View>
    </View>
  );
}

export function PhotoControls({ mode, cell, count, error, onAdd, onCellChange }: ControlsProps) {
  const theme = useTheme();
  return (
    <View style={styles.box}>
      {onAdd && <Chip label="사진 추가" selected={false} onPress={onAdd} />}
      {count > 0 && <Text style={[styles.text, { color: theme.muted }]}>사진을 누르면 크기·기울기·위치를 바꿉니다</Text>}
      {mode === 'halftone' && (
        <View style={styles.line}>
          {dotCells.map((c) => (
            <Chip key={c} label={dotNames[c]} selected={c === cell} onPress={() => onCellChange(c)} />
          ))}
        </View>
      )}
      {!!error && <Text style={[styles.text, { color: theme.error }]}>{error}</Text>}
    </View>
  );
}

export type PlaceProps = {
  layout: PhotoLayout;
  /** 내용 안에 넣은 것의 지금 세로 위치 (종이 폭에 대한 비율) */
  currentY: number;
  onChange: (layout: PhotoLayout) => void;
  onStep: (step: -1 | 1) => void;
};

/** 사진과 이모티콘이 함께 쓰는 배치 단추. 마지막 줄 끝에는 children을 놓는다. */
export function PlaceControls({ layout, currentY, onChange, onStep, sizeStep, children }: PlaceProps & { sizeStep: number; children: ReactNode }) {
  const floating = layout.placement === 'float';
  return (
    <>
      <View style={styles.line}>
        <Chip label="내용에 넣기" selected={!floating} onPress={() => onChange({ ...layout, placement: 'inline' })} />
        <Chip label="영수증에 붙이기" selected={floating} onPress={() => !floating && onChange(stick(layout, currentY))} />
      </View>
      <View style={styles.line}>
        <Chip label="작게" selected={false} onPress={() => onChange(resize(layout, -sizeStep))} />
        <Chip label="크게" selected={false} onPress={() => onChange(resize(layout, sizeStep))} />
        <Chip label="↺ 기울기" selected={false} onPress={() => onChange(rotate(layout, -3))} />
        <Chip label="↻ 기울기" selected={false} onPress={() => onChange(rotate(layout, 3))} />
        <Chip label="똑바로" selected={false} onPress={() => onChange({ ...layout, rotation: 0 })} />
      </View>
      <View style={styles.line}>
        {!floating && (
          <>
            <Chip label="▲ 위로" selected={false} onPress={() => onStep(-1)} />
            <Chip label="▼ 아래로" selected={false} onPress={() => onStep(1)} />
          </>
        )}
        {children}
      </View>
    </>
  );
}

type ToolbarProps = PlaceProps & {
  onRemove: () => void;
  removeLabel?: string;
  onDone: () => void;
  /** 이 사진을 영수증으로 오린다. */
  onCut?: () => void;
};

/** 선택한 사진을 편집하는 화면 아래 도구 모음 */
export function PhotoToolbar({ onRemove, onDone, onCut, removeLabel = '사진 삭제', ...place }: ToolbarProps) {
  const theme = useTheme();
  return (
    <View style={[styles.toolbar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
      <PlaceControls {...place} sizeStep={0.1}>
        {onCut && <Chip label="영수증으로 오리기" selected={false} onPress={onCut} />}
        <Chip label={removeLabel} selected={false} onPress={onRemove} />
        <Chip label="완료" selected onPress={onDone} />
      </PlaceControls>
      {place.layout.placement === 'float' && <Text style={[styles.text, { color: theme.muted }]}>사진을 끌어서 옮기세요</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  frame: { borderWidth: 2, borderStyle: 'dashed' },
  // 아직 타입에 없는 격리 옵션이라 형을 맞춰 준다. 웹은 isolation, 앱은 experimental_isolation이다.
  tinted: { width: '100%', overflow: 'hidden', ...({ experimental_isolation: 'isolate', isolation: 'isolate' } as ViewStyle) },
  toolbar: { borderTopWidth: 2, padding: space.lg, gap: space.sm },
  text: { fontFamily: mono, fontSize: fontSize.body, textAlign: 'center' },
});
