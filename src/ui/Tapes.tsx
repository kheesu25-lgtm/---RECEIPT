import { useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { grayHex } from '../domain/color.ts';
import type { Mode } from '../domain/saved.ts';
import {
  colorsOf, MARKER_THICKNESS, markerColors, newHighlight, rotateTape, stretch, tapePatterns,
  type Tape, type TapeKind, type TapePattern,
} from '../domain/tape.ts';
import { Chip } from './Chip.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { space, radius } from './tokens.ts';

const patternNames: Record<TapePattern, string> = { plain: '무지', stripe: '줄무늬', dot: '물방울' };
const shownColor = (color: string, mode: Mode) => (mode === 'color' ? color : grayHex(color));

/** 반쯤 비치는 테이프나 형광펜 모양. 흑백·하프톤에서는 회색이 된다. */
export function TapeStrip({ tape, mode }: { tape: Tape; mode: Mode }) {
  const backgroundColor = shownColor(colorsOf(tape.kind)[tape.color], mode);
  if (tape.kind === 'highlight') {
    return <View style={[styles.marker, { backgroundColor, aspectRatio: tape.layout.width / MARKER_THICKNESS }]} />;
  }
  return (
    <View style={[styles.strip, { backgroundColor }]}>
      {tape.pattern === 'stripe' &&
        [0, 1, 2, 3, 4, 5].map((i) => <View key={i} style={[styles.stripe, { left: `${6 + i * 16}%` }]} />)}
      {tape.pattern === 'dot' &&
        Array.from({ length: 13 }, (_, i) => (
          <View key={i} style={[styles.dot, { left: `${4 + i * 7.4}%`, top: i % 2 ? '58%' : '18%' }]} />
        ))}
    </View>
  );
}

function Swatches({ kind, mode, selected, onPick }: { kind: TapeKind; mode: Mode; selected: number; onPick: (i: number) => void }) {
  const theme = useTheme();
  const name = kind === 'tape' ? '테이프' : '형광펜';
  return (
    <>
      {colorsOf(kind).map((color, i) => (
        <Pressable
          key={color}
          accessibilityRole="button"
          accessibilityLabel={`${name} 색 ${i + 1}`}
          accessibilityState={{ selected: selected === i }}
          onPress={() => onPick(i)}
          style={[styles.swatch, { backgroundColor: shownColor(color, mode), borderColor: selected === i ? theme.ink : 'transparent' }]}
        />
      ))}
    </>
  );
}

type LayerProps = {
  page: string;
  color: number;
  mode: Mode;
  paperWidth: number;
  onDraw: (tape: Tape) => void;
  /** 긋는 동안 화면이 스크롤되지 않게 알린다. */
  onDrawing: (drawing: boolean) => void;
};

/** 형광펜을 켰을 때 종이를 덮는 층. 가로로 그으면 한 줄이 칠해진다. */
export function MarkerLayer(props: LayerProps) {
  const [draft, setDraft] = useState<Tape | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [responder] = useState(() => {
    let start = { x: 0, y: 0 };
    let stroke: Tape | null = null;
    const line = (dx: number) => {
      const { page, color, paperWidth } = latest.current;
      return newHighlight(page, color, start.x / paperWidth, (start.x + dx) / paperWidth, start.y / paperWidth);
    };
    const finish = (tape: Tape | null) => {
      setDraft(null);
      latest.current.onDrawing(false);
      if (tape) latest.current.onDraw(tape);
    };
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (e) => {
        start = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
        stroke = null;
        latest.current.onDrawing(true);
      },
      onPanResponderMove: (_, g) => {
        stroke = line(g.dx);
        setDraft(stroke);
      },
      onPanResponderRelease: (_, g) => finish(g.dx ? line(g.dx) : stroke),
      onPanResponderTerminate: () => finish(null),
    });
  });
  // 종이 위에서 시작한 손동작은 브라우저 스크롤에 넘기지 않는다.
  const web = Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', cursor: 'crosshair' } as unknown as ViewStyle) : null;

  return (
    <View {...responder.panHandlers} accessibilityLabel="형광펜 칠하는 자리" style={[StyleSheet.absoluteFill, styles.layer, web]}>
      {draft && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: draft.layout.x * props.paperWidth,
            top: draft.layout.y * props.paperWidth,
            width: draft.layout.width * props.paperWidth,
          }}
        >
          <TapeStrip tape={draft} mode={props.mode} />
        </View>
      )}
    </View>
  );
}

type BarProps = { color: number; mode: Mode; onColor: (color: number) => void; onUndo: (() => void) | null; onDone: () => void };

/** 형광펜으로 칠하는 동안 화면 아래에 두는 도구 모음 */
export function MarkerBar({ color, mode, onColor, onUndo, onDone }: BarProps) {
  const theme = useTheme();
  return (
    <View style={[styles.toolbar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
      <View style={styles.line}>
        <Swatches kind="highlight" mode={mode} selected={color % markerColors.length} onPick={onColor} />
        {onUndo && <Chip label="방금 칠한 것 지우기" selected={false} onPress={onUndo} />}
        <Chip label="칠하기 끝" selected onPress={onDone} />
      </View>
      <Ink muted style={receipt.center}>영수증 위를 가로로 그으세요</Ink>
    </View>
  );
}

type ToolbarProps = { tape: Tape; mode: Mode; onChange: (tape: Tape) => void; onRemove: () => void; onDone: () => void };

/** 선택한 테이프나 형광펜 줄을 편집하는 화면 아래 도구 모음 */
export function TapeToolbar({ tape, mode, onChange, onRemove, onDone }: ToolbarProps) {
  const theme = useTheme();
  const { layout } = tape;
  const isTapeKind = tape.kind === 'tape';
  return (
    <View style={[styles.toolbar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
      <View style={styles.line}>
        <Swatches kind={tape.kind} mode={mode} selected={tape.color} onPick={(color) => onChange({ ...tape, color })} />
        {isTapeKind &&
          tapePatterns.map((p) => (
            <Chip key={p} label={patternNames[p]} selected={tape.pattern === p} onPress={() => onChange({ ...tape, pattern: p })} />
          ))}
      </View>
      <View style={styles.line}>
        <Chip label="짧게" selected={false} onPress={() => onChange({ ...tape, layout: stretch(layout, -0.05) })} />
        <Chip label="길게" selected={false} onPress={() => onChange({ ...tape, layout: stretch(layout, 0.05) })} />
        <Chip label="↺ 기울기" selected={false} onPress={() => onChange({ ...tape, layout: rotateTape(layout, -3) })} />
        <Chip label="↻ 기울기" selected={false} onPress={() => onChange({ ...tape, layout: rotateTape(layout, 3) })} />
        <Chip label="똑바로" selected={false} onPress={() => onChange({ ...tape, layout: { ...layout, rotation: 0 } })} />
      </View>
      <View style={styles.line}>
        <Chip label={isTapeKind ? '테이프 떼기' : '형광펜 지우기'} selected={false} onPress={onRemove} />
        <Chip label="완료" selected onPress={onDone} />
      </View>
      <Ink muted style={receipt.center}>끌어서 옮기세요</Ink>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { width: '100%', aspectRatio: 4.5, opacity: 0.72, overflow: 'hidden' },
  marker: { width: '100%', opacity: 0.42, borderRadius: 2 },
  stripe: { position: 'absolute', top: 0, bottom: 0, width: '7%', backgroundColor: 'rgba(255,255,255,0.65)' },
  dot: { position: 'absolute', width: '4%', aspectRatio: 1, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.8)' },
  // 붙인 사진과 테이프보다 앞에서 손가락을 받는다.
  layer: { zIndex: 10 },
  toolbar: { borderTopWidth: 2, padding: space.lg, gap: space.sm },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: space.sm },
  swatch: { width: 30, height: 30, borderRadius: radius.lg, borderWidth: 3 },
});
