import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Image, PanResponder, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';

import { Chip } from './Chip.tsx';
import { pickBackground } from './photoStore';
import type { BackgroundPhoto } from './photoTypes.ts';
import { HideMoney, Ink, styles as receipt } from './Receipt.tsx';
// 확장자를 빼야 웹에서 saveImage.web.ts가 선택된다.
import { saveImage } from './saveImage';
import type { StickerChoice } from './stickerChoices.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { space } from './tokens.ts';

const STICKER_WIDTH = 160;
const CENTER = { x: 0.5, y: 0.5 };
const noTouchScroll = Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none' } as ViewStyle) : undefined;
const bound = (value: number) => Math.min(1, Math.max(0, value));

type Props = {
  choices: readonly StickerChoice[];
  fixedChoice?: boolean;
  fixedImage?: BackgroundPhoto & { name: string };
  paperWidth?: number;
  hideMoney: boolean;
  onHideMoney?: () => void;
  onClose: () => void;
};

/** 갤러리 사진과 고른 영수증을 한 장의 이미지로 합성한다. */
export function StickerScreen({ choices, fixedChoice, fixedImage, paperWidth: artWidth = STICKER_WIDTH, hideMoney, onHideMoney, onClose }: Props) {
  const theme = useTheme();
  const window = useWindowDimensions();
  const [source, setSource] = useState<string>();
  const [photo, setPhoto] = useState<BackgroundPhoto>();
  const [loaded, setLoaded] = useState(false);
  const [picking, setPicking] = useState<'background' | 'receipt'>();
  const [galleryReceipt, setGalleryReceipt] = useState<BackgroundPhoto>();
  const [receiptLoaded, setReceiptLoaded] = useState(false);
  const [position, setPosition] = useState(CENTER);
  const [size, setSize] = useState(0.52);
  const [angle, setAngle] = useState(0);
  const [stickerHeight, setStickerHeight] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const frame = useRef<ComponentRef<typeof View>>(null);
  const mounted = useRef(false);
  const fromGallery = !fixedChoice && source === 'gallery' && !!galleryReceipt;
  const receiptImage = fixedImage ?? (fromGallery ? galleryReceipt : undefined);
  const chosen = receiptImage ? undefined : choices.find((c) => c.source === source) ?? choices[0];
  const hasSticker = !!receiptImage || !!chosen;
  const artKey = receiptImage?.uri ?? chosen?.source;
  const width = photo ? Math.min(320, window.width - 24, 580 * photo.ratio) : 0;
  const height = photo ? width / photo.ratio : 0;
  const radians = angle * Math.PI / 180;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));
  const paperWidth = artWidth * cos + stickerHeight * sin;
  const paperHeight = artWidth * sin + stickerHeight * cos;
  const scale = stickerHeight ? Math.min(width * size / STICKER_WIDTH, width / paperWidth, height * 0.92 / paperHeight) : 1;
  const stickerWidth = paperWidth * scale;
  const stickerDisplayHeight = paperHeight * scale;
  // 사진 밖까지 보낼 수 있지만, 다시 잡을 수 있는 영역은 사진 안에 남긴다.
  const gripWidth = Math.min(44, stickerWidth / 2, width / 2);
  const gripHeight = Math.min(44, stickerDisplayHeight / 2, height / 2);
  const origin = { x: gripWidth - stickerWidth, y: gripHeight - stickerDisplayHeight };
  const travel = {
    x: Math.max(0, width - gripWidth - origin.x),
    y: Math.max(0, height - gripHeight - origin.y),
  };
  const dragStart = useRef<typeof CENTER | null>(null);
  const latest = useRef({ position, travel, saving });
  latest.current = { position, travel, saving };

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => () => photo?.release?.(), [photo]);
  useEffect(() => () => galleryReceipt?.release?.(), [galleryReceipt]);

  const [responder] = useState(() => {
    const move = (dx: number, dy: number) => {
      const start = dragStart.current;
      if (!start || (!dx && !dy)) return;
      const room = latest.current.travel;
      setPosition({
        x: room.x ? bound(start.x + dx / room.x) : start.x,
        y: room.y ? bound(start.y + dy / room.y) : start.y,
      });
    };
    const finish = () => {
      dragStart.current = null;
      setDragging(false);
    };
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: () => !latest.current.saving,
      onMoveShouldSetPanResponderCapture: () => !latest.current.saving,
      onPanResponderGrant: () => {
        dragStart.current = latest.current.position;
        setDragging(true);
      },
      onPanResponderMove: (_, { dx, dy }) => move(dx, dy),
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderRelease: (_, { dx, dy }) => { move(dx, dy); finish(); },
      onPanResponderTerminate: finish,
    });
  });

  const choosePhoto = async (target: 'background' | 'receipt') => {
    if (picking || saving || ((fixedChoice || fixedImage) && target === 'receipt')) return;
    setPicking(target);
    setSaveError('');
    try {
      const next = await pickBackground();
      if (!mounted.current) { next?.release?.(); return; }
      if (next && target === 'background') {
        setLoaded(false);
        setPhoto(next);
        setPosition(CENTER);
      } else if (next) {
        setReceiptLoaded(false);
        setStickerHeight(0);
        setGalleryReceipt(next);
        setSource('gallery');
      }
    } catch {
      if (mounted.current) setSaveError('사진을 불러오지 못했습니다');
    } finally {
      if (mounted.current) setPicking(undefined);
    }
  };

  const save = async () => {
    if (!loaded || !hasSticker || !stickerHeight || (receiptImage && !receiptLoaded) || saving || picking) return;
    setSaving(true);
    setSaveError('');
    try {
      await saveImage(frame, 'receipt-cut-photo');
    } catch {
      setSaveError('이미지를 저장하지 못했습니다');
    }
    setSaving(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} scrollEnabled={!dragging && !saving}>
        <Ink accessibilityRole="header" style={receipt.title}>스티커로 붙여넣기</Ink>
        <View style={styles.sources}>
          <View style={[styles.sourceGroup, { backgroundColor: theme.paper, borderColor: theme.muted }]}>
            <Ink accessibilityRole="header" style={receipt.text}>배경 사진</Ink>
            <Chip
              label={picking === 'background' ? '사진 불러오는 중…' : photo ? '배경 사진 바꾸기' : '갤러리에서 배경 사진 선택'}
              selected={!photo}
              onPress={() => choosePhoto('background')}
              tall
            />
          </View>
          <View style={[styles.sourceGroup, { backgroundColor: theme.paper, borderColor: theme.muted }]}>
            <Ink accessibilityRole="header" style={receipt.text}>붙일 내용</Ink>
            {fixedChoice || fixedImage ? <Ink style={receipt.text}>{fixedImage?.name ?? chosen?.name}</Ink> : (
              <>
                <Chip
                  label={picking === 'receipt' ? '영수증 불러오는 중…' : '갤러리에서 영수증 선택'}
                  selected={fromGallery}
                  onPress={() => choosePhoto('receipt')}
                  tall
                />
                {choices.length > 0 && (
                  <View style={styles.choices}>
                    {choices.map((c) => (
                      <Chip key={c.source} label={c.name} selected={c === chosen} onPress={() => {
                        if (saving || source === c.source || c === chosen) return;
                        setStickerHeight(0);
                        setSource(c.source);
                      }} />
                    ))}
                  </View>
                )}
              </>
            )}
          </View>
        </View>
        {photo && (
          <View ref={frame} collapsable={false} style={[styles.canvas, { width, height }]}>
            <Image
              key={photo.uri}
              source={{ uri: photo.uri }}
              resizeMode="stretch"
              style={StyleSheet.absoluteFill}
              onLoad={() => setLoaded(true)}
              onError={() => setSaveError('사진을 표시하지 못했습니다')}
            />
            {hasSticker && <View style={[
              styles.sticker,
              {
                width: stickerWidth, height: stickerDisplayHeight,
                left: origin.x + position.x * travel.x, top: origin.y + position.y * travel.y,
                opacity: stickerHeight ? 1 : 0,
              },
            ]}>
              <View
                key={artKey}
                pointerEvents="none"
                onLayout={(event) => setStickerHeight(event.nativeEvent.layout.height)}
                style={[styles.art, {
                  width: artWidth,
                  left: (stickerWidth - artWidth) / 2,
                  top: (stickerDisplayHeight - stickerHeight) / 2,
                  transform: [{ rotate: `${angle}deg` }, { scale }],
                }]}
              >
                {receiptImage ? (
                  <Image
                    source={{ uri: receiptImage.uri }}
                    style={{ width: artWidth, height: artWidth / receiptImage.ratio }}
                    resizeMode="stretch"
                    onLoad={() => setReceiptLoaded(true)}
                    onError={() => setSaveError('영수증 이미지를 표시하지 못했습니다')}
                  />
                ) : (
                  <HideMoney.Provider value={hideMoney}>{chosen?.render()}</HideMoney.Provider>
                )}
              </View>
              <View
                accessibilityLabel="영수증 스티커 이동"
                style={[StyleSheet.absoluteFill, noTouchScroll]}
                {...responder.panHandlers}
              />
            </View>}
          </View>
        )}
        {photo && hasSticker && (
          <>
            <Ink muted style={receipt.center}>영수증을 끌어서 옮기세요. 사진 바깥은 잘려요.</Ink>
            <View style={styles.toolbar}>
              <View style={styles.tools}>
                <Chip label="작게" selected={false} onPress={() => { if (!saving) setSize((current) => Math.max(0.22, current - 0.08)); }} tall />
                <Chip label="크게" selected={false} onPress={() => { if (!saving) setSize((current) => Math.min(0.88, current + 0.08)); }} tall />
              </View>
              <View style={styles.tools}>
                <Chip label="↺" accessibilityLabel="영수증 왼쪽으로 돌리기" selected={false} onPress={() => { if (!saving) setAngle((current) => (current - 5) % 360); }} tall />
                <Chip label="↻" accessibilityLabel="영수증 오른쪽으로 돌리기" selected={false} onPress={() => { if (!saving) setAngle((current) => (current + 5) % 360); }} tall />
              </View>
              <Chip label="위치·각도 초기화" selected={false} onPress={() => { if (!saving) { setPosition(CENTER); setAngle(0); } }} tall />
            </View>
          </>
        )}
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        {hideMoney && photo && <Ink muted style={receipt.center}>배경 사진이나 영수증 이미지에 찍힌 금액은 저장 전에 확인하세요.</Ink>}
        {!!saveError && <Ink style={[receipt.center, { color: theme.error }]}>{saveError}</Ink>}
        <View style={styles.chips}>
          {onHideMoney && <Chip label="금액 숨기기" selected={hideMoney} onPress={() => { if (!saving) onHideMoney(); }} />}
          {loaded && hasSticker && stickerHeight > 0 && (!receiptImage || receiptLoaded) && (
            <Chip label={saving ? '저장 중…' : '사진에 붙여 저장'} selected onPress={save} />
          )}
          <Chip label="돌아가기" selected={false} onPress={() => { if (!saving) onClose(); }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', paddingTop: topPad(40), paddingBottom: space.xxl, paddingHorizontal: space.lg, gap: space.lg },
  sources: { width: '100%', maxWidth: 320, gap: space.md },
  sourceGroup: { padding: space.lg, gap: space.md, borderWidth: 1 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.md },
  tools: { flexDirection: 'row', gap: space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.lg },
  canvas: { position: 'relative', overflow: 'hidden' },
  sticker: { position: 'absolute' },
  art: { position: 'absolute' },
  bar: { borderTopWidth: 2, padding: space.lg, gap: space.sm },
});
