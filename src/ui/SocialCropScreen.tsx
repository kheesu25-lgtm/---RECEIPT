import { useRef, useState, type ComponentRef } from 'react';
import { Image, PanResponder, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';

import { fullRange, moveCrop, socialFormats, socialInset, socialPieces, type CropRange, type SocialFormat } from '../domain/socialCrop.ts';
import { Chip } from './Chip.tsx';
import { CUT_EDGE, CutZigzag } from './CutZigzag.tsx';
import { Ink, styles as receipt } from './Receipt.tsx';
import { saveImage } from './saveImage';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';

export type SocialSource = { uri: string; ratio: number };
const TRACK_HEIGHT = 180;
const TOUCH_PADDING = 24;
const noTouchScroll = Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none' } as ViewStyle) : undefined;

function RangePicker({ source, range, change, onDrag }: {
  source: SocialSource;
  range: CropRange;
  change: (range: CropRange) => void;
  onDrag: (dragging: boolean) => void;
}) {
  const theme = useTheme();
  const latest = useRef({ range, change, onDrag });
  latest.current = { range, change, onDrag };
  const drag = useRef<{ edge: keyof CropRange; initial: CropRange } | null>(null);
  const [responder] = useState(() => {
    const finish = () => {
      drag.current = null;
      latest.current.onDrag(false);
    };
    const move = (dy: number) => {
      if (!drag.current || !dy) return;
      const { edge, initial } = drag.current;
      latest.current.change(moveCrop(initial, edge, initial[edge] + dy / TRACK_HEIGHT));
    };
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: ({ nativeEvent }) => {
        const { range: initial } = latest.current;
        const y = (nativeEvent.locationY - TOUCH_PADDING) / TRACK_HEIGHT;
        const edge = y <= (initial.start + initial.end) / 2 ? 'start' : 'end';
        drag.current = { edge, initial };
        latest.current.onDrag(true);
      },
      onPanResponderMove: (_, { dy }) => move(dy),
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderRelease: (_, { dy }) => { move(dy); finish(); },
      onPanResponderTerminate: finish,
    });
  });
  const grip = (edge: keyof CropRange) => {
    const position = range[edge];
    return (
      <View
        key={edge}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={edge === 'start' ? '위 절취선' : '아래 절취선'}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(position * 100) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => change(moveCrop(range, edge, position + (nativeEvent.actionName === 'increment' ? 0.02 : -0.02)))}
        style={[styles.grip, { top: position * TRACK_HEIGHT - 12 }]}
      >
        <View style={[styles.perforation, { borderColor: theme.accent }]} />
        <View style={[styles.knob, edge === 'start' ? styles.leftKnob : styles.rightKnob, { backgroundColor: theme.accent }]} />
      </View>
    );
  };
  return (
    <View style={styles.rangeTarget}>
      <View style={styles.range}>
        <Image source={{ uri: source.uri }} resizeMode="stretch" style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={[styles.shade, { top: 0, height: range.start * TRACK_HEIGHT }]} />
        <View pointerEvents="none" style={[styles.shade, { top: range.end * TRACK_HEIGHT, bottom: 0 }]} />
        {grip('start')}
        {grip('end')}
      </View>
      <View accessible={false} style={[StyleSheet.absoluteFill, noTouchScroll]} {...responder.panHandlers} />
    </View>
  );
}

export function SocialCropScreen({ source, name, dailyFeed, hideMoney, refreshing, refreshError, onHideMoney, onClose }: {
  source: SocialSource;
  name: string;
  dailyFeed?: { selected: string; days: readonly string[]; onDay: (date: string) => void };
  hideMoney: boolean;
  refreshing: boolean;
  refreshError: string;
  onHideMoney: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const window = useWindowDimensions();
  const width = Math.min(288, Math.max(72, Math.floor((window.width - 24) / 36) * 36));
  const [chosenFormat, setFormat] = useState<SocialFormat>('story');
  const format = dailyFeed ? 'feed' : chosenFormat;
  const [range, setRange] = useState(fullRange);
  const [split, setSplit] = useState(false);
  const [tilted, setTilted] = useState(false);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [draggingRange, setDraggingRange] = useState(false);
  const [readySource, setReadySource] = useState<string>();
  const [notice, setNotice] = useState('');
  const frame = useRef<ComponentRef<typeof View>>(null);
  const pieces = socialPieces(range, source.ratio, width, format, split);
  const active = Math.min(index, pieces.length - 1);
  const piece = pieces[active];
  const ratio = socialFormats[format].ratio;
  const pieceRatio = source.ratio / (piece.end - piece.start);
  const height = ratio ? width / ratio : Math.min(620, width / pieceRatio);
  const inset = ratio ? socialInset : 0;
  const stripWidth = Math.min(width - 2 * inset, (height - 2 * inset) * pieceRatio);
  const stripHeight = stripWidth / pieceRatio;
  const sourceHeight = stripWidth / source.ratio;
  const cutBottom = piece.end < 0.999;

  const save = async () => {
    if (saving || refreshing || readySource !== source.uri) return;
    setSaving(true);
    setNotice('');
    try {
      await saveImage(frame, `${name}-${format}-${active + 1}`);
    } catch {
      setNotice('이미지를 저장하지 못했습니다');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <ScrollView contentContainerStyle={styles.body} scrollEnabled={!saving && !draggingRange}>
        <Ink accessibilityRole="header" style={receipt.title}>{dailyFeed ? '일자별 피드 만들기' : 'SNS용으로 자르기'}</Ink>
        {dailyFeed ? (
          <View style={styles.datePicker} pointerEvents={saving || refreshing ? 'none' : 'auto'}>
            <Ink muted style={receipt.center}>피드 4:5 · 하루에 한 장</Ink>
            <ScrollView horizontal contentContainerStyle={styles.dateTabs} showsHorizontalScrollIndicator={false}>
              {dailyFeed.days.map((day, i) => (
                <Chip key={day} label={`${i + 1}일차`} selected={day === dailyFeed.selected} tall onPress={() => {
                  if (!saving && !refreshing && day !== dailyFeed.selected) dailyFeed.onDay(day);
                }} />
              ))}
            </ScrollView>
          </View>
        ) : <View pointerEvents={saving || refreshing ? 'none' : 'auto'} style={styles.controls}>
          <View style={styles.chips}>
            {(Object.keys(socialFormats) as SocialFormat[]).map((key) => (
              <Chip key={key} label={socialFormats[key].label} selected={key === format} onPress={() => {
                setFormat(key);
                setSplit(key === 'feed');
                setIndex(0);
              }} />
            ))}
          </View>
          <Ink muted style={receipt.center}>절취선을 움직여 남길 범위를 고르세요</Ink>
          {!refreshing && <RangePicker source={source} range={range} onDrag={setDraggingRange} change={(next) => { setRange(next); setIndex(0); }} />}
          <View style={styles.chips}>
            {(['start', 'end'] as const).map((edge) => (
              <View key={edge} style={styles.steps}>
                <Ink style={receipt.center}>{edge === 'start' ? '위 절취선' : '아래 절취선'}</Ink>
                <Chip label="↑" accessibilityLabel={edge === 'start' ? '위 절취선 위로' : '아래 절취선 위로'} selected={false} onPress={() => {
                  setRange((current) => moveCrop(current, edge, current[edge] - 0.02)); setIndex(0);
                }} />
                <Chip label="↓" accessibilityLabel={edge === 'start' ? '위 절취선 아래로' : '아래 절취선 아래로'} selected={false} onPress={() => {
                  setRange((current) => moveCrop(current, edge, current[edge] + 0.02)); setIndex(0);
                }} />
              </View>
            ))}
          </View>
          <View style={styles.chips}>
            <Chip label="범위 초기화" selected={false} onPress={() => { setRange(fullRange); setIndex(0); }} />
            <Chip label="여러 장으로 나누기" selected={split} onPress={() => { setSplit(!split); setIndex(0); }} />
            {ratio && <Chip label="기울이기" selected={tilted} onPress={() => setTilted(!tilted)} />}
          </View>
          {pieces.length > 1 && (
            <View style={styles.chips}>
              <Chip label="이전 조각" selected={false} onPress={() => setIndex(Math.max(0, active - 1))} />
              <Ink style={receipt.center}>{active + 1} / {pieces.length}</Ink>
              <Chip label="다음 조각" selected={false} onPress={() => setIndex(Math.min(pieces.length - 1, active + 1))} />
            </View>
          )}
        </View>}
        {refreshing ? <Ink muted style={receipt.center}>미리보기 갱신 중…</Ink> : <View ref={frame} collapsable={false} style={[styles.output, {
          width: ratio ? width : stripWidth, height, backgroundColor: ratio ? theme.paper : 'transparent',
        }]}>
          <View style={[styles.strip, {
            width: stripWidth, height: stripHeight, transform: [{ rotate: ratio && tilted ? '-4deg' : '0deg' }],
          }]}>
            {/* 원본 맨 끝은 이미 톱니라서, 중간에서 잘린 조각만 아래를 톱니로 자른다. */}
            <View style={{ width: stripWidth, height: cutBottom ? stripHeight - CUT_EDGE : stripHeight, overflow: 'hidden' }}>
              <Image source={{ uri: source.uri }} onLoad={() => setReadySource(source.uri)} resizeMode="stretch" style={{
                position: 'absolute', width: stripWidth, height: sourceHeight, top: -piece.start * sourceHeight,
              }} />
            </View>
            {cutBottom && (
              <CutZigzag
                uri={source.uri}
                width={stripWidth}
                top={stripHeight - CUT_EDGE}
                imageTop={-piece.start * sourceHeight}
                imageWidth={stripWidth}
                imageHeight={sourceHeight}
              />
            )}
          </View>
        </View>}
      </ScrollView>
      <View style={[styles.footer, { backgroundColor: theme.paper }]}>
        {!!(notice || refreshError) && <Ink style={{ color: theme.error }}>{notice || refreshError}</Ink>}
        {hideMoney && <Ink muted style={receipt.center}>사진에 찍힌 금액은 저장 전에 확인하세요.</Ink>}
        <View style={styles.chips}>
          <Chip label="금액 숨기기" selected={hideMoney} onPress={() => { if (!saving && !refreshing) onHideMoney(); }} />
          {!refreshing && readySource === source.uri && <Chip label={saving ? '저장 중…' : dailyFeed ? '이 일차 피드 저장' : pieces.length > 1 ? '이 조각 저장' : '이미지 저장'} selected onPress={save} />}
          <Chip label="돌아가기" selected={false} onPress={() => { if (!saving && !refreshing) onClose(); }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { alignItems: 'center', paddingTop: topPad(40), paddingBottom: 20, gap: 12 },
  controls: { alignItems: 'center', gap: 12 },
  datePicker: { width: '100%', maxWidth: 360, gap: 6 },
  dateTabs: { gap: 6, paddingHorizontal: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8, gap: 6 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rangeTarget: { width: 240, height: TRACK_HEIGHT + 2 * TOUCH_PADDING, alignItems: 'center', justifyContent: 'center' },
  range: { width: 144, height: TRACK_HEIGHT },
  shade: { position: 'absolute', left: 0, right: 0, backgroundColor: '#0006' },
  grip: { position: 'absolute', left: -12, right: -12, height: 24, justifyContent: 'center' },
  perforation: { borderTopWidth: 2, borderStyle: 'dashed' },
  knob: { position: 'absolute', width: 14, height: 14, borderRadius: 7 },
  leftKnob: { left: 0 },
  rightKnob: { right: 0 },
  output: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  strip: { overflow: 'hidden' },
  footer: { padding: 10, gap: 6, alignItems: 'center' },
});
