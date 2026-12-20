import { useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { WHOLE, type ReceiptFrame } from '../domain/cut.ts';
import { boldFace, Chip } from './Chip.tsx';
import { CutPiece } from './CutPiece.tsx';
import { useShown } from './Photos.tsx';
import type { Photo } from './photoTypes.ts';
import { Ink, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { fontSize, space, palette } from './tokens.ts';

type Props = {
  photo: Photo;
  /** 영수증 범위. 없으면 사진 전체를 보여준다. */
  frame?: ReceiptFrame;
  title: string;
  /** 갤러리의 정리할 영수증에서 앞면에 이어 찍기 도구를 보여 준다. */
  continueFromFront?: boolean;
  /** 닫기 앞에 놓는 단추 */
  actions: readonly { label: string; onPress: () => void }[];
  archive?: {
    photos: readonly { photo: Photo; attached: boolean; /** 긴 영수증의 이어진 장 */ page?: boolean; original?: boolean }[];
    error: string;
    onAdd: (source?: 'camera' | 'photos') => Promise<void>;
    /** 이어진 장이 있을 때만. 한 장으로 합치는 화면을 연다. */
    onMerge?: () => void;
    onRemove: (photo: Photo) => Promise<boolean>;
    onToggleMain?: (photo: Photo, attached: boolean) => void;
  };
  onClose: () => void;
};

/** 긴 영수증에서 이어 찍은 장. 위에서 아래로 이어 보이게 하며, 겹친 부분은 줄이거나 자르지 않는다. */
function ReceiptPage({ photo, number, total }: { photo: Photo; number: number; total: number }) {
  const { shown, error } = useShown(photo, 'color', 9);
  return (
    <View accessibilityLabel={`영수증 ${total}장 중 ${number}번째`}>
      {!!error && <Ink style={receipt.center}>{error}</Ink>}
      {!error && !shown && <Ink style={receipt.center}>불러오는 중…</Ink>}
      {!!shown && <CutPiece shown={shown} rect={WHOLE} />}
    </View>
  );
}

/** 오려 붙인 영수증의 원본 사진을 통째로 보는 창 */
export function ReceiptViewer({ photo, frame, title, continueFromFront, actions, archive, onClose }: Props) {
  const theme = useTheme();
  const [back, setBack] = useState(false);
  const [picking, setPicking] = useState(false);
  const [flipping, setFlipping] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const angle = useRef(new Animated.Value(0)).current;
  const pages = (archive?.photos ?? []).filter((entry) => entry.page).map((entry) => entry.photo);
  const selected = archive?.photos.find(({ photo: item }) => item.id === selectedId);
  const closePhoto = () => {
    if (deleting) return;
    setSelectedId(undefined);
    setConfirmDelete(false);
  };
  const deletePhoto = async () => {
    if (!archive || !selected || deleting) return;
    setDeleting(true);
    try {
      if (await archive.onRemove(selected.photo)) {
        setSelectedId(undefined);
        setConfirmDelete(false);
      }
    } finally {
      setDeleting(false);
    }
  };
  const flip = async () => {
    if (picking || flipping) return;
    setFlipping(true);
    const target = back ? 0 : 180;
    if (await AccessibilityInfo.isReduceMotionEnabled().catch(() => false)) {
      angle.setValue(target);
      setBack(!back);
      setFlipping(false);
      return;
    }
    Animated.timing(angle, {
      toValue: target, duration: 330, easing: Easing.inOut(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    }).start(({ finished }) => {
      if (finished) setBack(!back);
      else angle.setValue(back ? 180 : 0);
      setFlipping(false);
    });
  };
  const faceStyle = (reverse: boolean) => ({
    backgroundColor: theme.paper,
    opacity: angle.interpolate({ inputRange: [0, 89.9, 90.1, 180], outputRange: reverse ? [0, 0, 1, 1] : [1, 1, 0, 0] }),
    transform: [{ perspective: 1000 }, { rotateY: angle.interpolate({
      inputRange: [0, 180], outputRange: reverse ? ['-180deg', '0deg'] : ['0deg', '180deg'],
    }) }],
  });
  // 글자를 읽으려고 여는 화면이라 테마와 상관없이 원본 색으로 보여준다.
  const { shown, error } = useShown(photo, 'color', 9);
  const button = (label: string, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" onPress={onPress} style={[styles.button, { borderColor: theme.accent }]}>
      <Ink style={styles.buttonText}>{label}</Ink>
    </Pressable>
  );
  const add = async (source?: 'camera' | 'photos') => {
    if (!archive || picking) return;
    setPicking(true);
    try {
      await archive.onAdd(source);
    } finally {
      setPicking(false);
    }
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: theme.screen }]}>
      <View style={[styles.head, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink style={[styles.title, { color: theme.accent }]} numberOfLines={1}>{title}</Ink>
        {archive && <View style={styles.flip}>
          <Chip label={back ? '↺ 앞면 보기' : '↻ 뒷면 보기'} selected={back} onPress={flip} tall />
        </View>}
      </View>
      <View style={styles.sheet}>
      {archive && <Animated.View pointerEvents={back && !flipping ? 'auto' : 'none'}
        accessibilityElementsHidden={!back || flipping} importantForAccessibility={back && !flipping ? 'auto' : 'no-hide-descendants'}
        aria-hidden={!back || flipping} style={[styles.face, faceStyle(true)]}>
        <ScrollView key="back" contentContainerStyle={[styles.content, styles.back]}>
          <Ink accessibilityRole="header" style={styles.title}>관련 사진</Ink>
          {!!archive.onToggleMain && archive.photos.some((entry) => !entry.original) && <Ink muted style={receipt.center}>관련 사진을 탭하면 메인 영수증에 붙일 수 있어요.</Ink>}
          {!!archive.error && <Ink style={[receipt.center, { color: theme.error }]}>{archive.error}</Ink>}
          {archive.photos.map(({ photo: item }, index) => (
            <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`관련 사진 ${index + 1} 보기`}
              onPress={() => { if (!picking) setSelectedId(item.id); }}
              style={[styles.archiveCard, { transform: [{ rotate: index % 2 === 0 ? '-3deg' : '3deg' }] }]}>
              <View pointerEvents="none" style={[styles.tape, { backgroundColor: theme.accent }]} />
              <Image source={{ uri: item.uri }} resizeMode="cover" style={styles.archiveImage} />
              {pages.some((page) => page.id === item.id) && <Ink muted style={receipt.center}>{`이어진 장 ${pages.findIndex((page) => page.id === item.id) + 2}/${pages.length + 1}`}</Ink>}
            </Pressable>
          ))}
          <Chip label={picking ? '사진 보관 중…' : '+ 사진 붙이기'} selected onPress={() => { void add('photos'); }} tall />
          <Chip label="+ 이어서 찍기 (긴 영수증)" selected={false} onPress={() => { void add('camera'); }} tall />
          {!!archive.onMerge && <Chip label="영수증 합치기" selected={false} onPress={() => { if (!picking) archive.onMerge?.(); }} tall />}
        </ScrollView>
      </Animated.View>}
      <Animated.View pointerEvents={!back && !flipping ? 'auto' : 'none'}
        accessibilityElementsHidden={back || flipping} importantForAccessibility={!back && !flipping ? 'auto' : 'no-hide-descendants'}
        aria-hidden={back || flipping} style={[styles.face, faceStyle(false)]}>
      <ScrollView key="front" contentContainerStyle={styles.content} maximumZoomScale={4} minimumZoomScale={1}>
        {!!error && <Ink style={receipt.center}>{error}</Ink>}
        {continueFromFront && !!archive?.error && <Ink style={receipt.center}>{archive.error}</Ink>}
        {!error && !shown && <Ink style={receipt.center}>불러오는 중…</Ink>}
        {!!shown && (
          <View accessibilityLabel="영수증 전체 사진">
            <CutPiece shown={shown} rect={frame ?? WHOLE} />
          </View>
        )}
        {pages.map((item, index) => <ReceiptPage key={item.id} photo={item} number={index + 2} total={pages.length + 1} />)}
      </ScrollView>
      </Animated.View>
      </View>
      <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        {!back && continueFromFront && archive && (
          <View style={styles.barRow}>
            {button(picking ? '사진 저장 중…' : '이어서 찍기', () => { if (!flipping) void add('camera'); })}
            {!!archive.onMerge && button('영수증 합치기', () => { if (!picking && !flipping) archive.onMerge?.(); })}
          </View>
        )}
        <View style={styles.barRow}>
          {!back && actions.map((a) => button(a.label, () => { if (!picking && !flipping) a.onPress(); }))}
          {button(!back && continueFromFront && pages.length > 0 ? '저장하고 닫기' : '사진 닫기', () => { if (!picking && !flipping) onClose(); })}
        </View>
      </View>
      {selected && (
        <Modal transparent visible animationType="fade" onRequestClose={closePhoto}>
          <View style={styles.scrim}>
            <View accessibilityViewIsModal style={[styles.prompt, { backgroundColor: theme.paper }]}>
              <Image source={{ uri: selected.photo.uri }} resizeMode="contain" style={styles.archiveImage} />
              {confirmDelete ? <Ink style={receipt.center}>{selected.attached
                ? '이 사진을 삭제할까요? 뒷면과 메인 영수증에서 모두 사라져요.'
                : '뒷면에 보관한 이 사진을 삭제할까요?'}</Ink> : !selected.original && archive?.onToggleMain && <Ink style={receipt.center}>{selected.attached
                ? '메인 영수증에서 뺄까요? 뒷면에는 그대로 남아요.'
                : '이 사진을 메인 영수증에 붙일까요?'}</Ink>}
              {confirmDelete ? <View style={styles.promptActions}>
                {button('취소', () => { if (!deleting) setConfirmDelete(false); })}
                {button(deleting ? '삭제 중…' : '삭제', deletePhoto)}
              </View> : <>
              <View style={styles.promptActions}>
                {button('닫기', closePhoto)}
                {!selected.original && archive?.onToggleMain && button(selected.attached ? '메인에서 빼기' : '메인에 추가', () => {
                  archive.onToggleMain?.(selected.photo, selected.attached);
                  closePhoto();
                })}
              </View>
              {button('사진 삭제', () => setConfirmDelete(true))}
              </>}
              {confirmDelete && !!archive?.error && <Ink style={[receipt.center, { color: theme.error }]}>{archive.error}</Ink>}
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { zIndex: 20 },
  head: { borderBottomWidth: 2, paddingTop: topPad(10), paddingBottom: space.lg, paddingHorizontal: space.xl },
  title: { ...boldFace, fontSize: fontSize.strong, textAlign: 'center' },
  sheet: { flex: 1, width: '94%', maxWidth: 480, alignSelf: 'center', marginVertical: space.lg },
  face: { ...StyleSheet.absoluteFill, backfaceVisibility: 'hidden', overflow: 'hidden' },
  content: { padding: space.lg, gap: space.lg },
  back: { padding: space.xl, gap: space.xxl },
  flip: { marginTop: space.md, alignItems: 'center' },
  archiveCard: { width: '90%', maxWidth: 330, alignSelf: 'center', backgroundColor: palette.archive, padding: space.md, paddingBottom: space.xl, marginTop: space.md, shadowColor: palette.archiveShadow, shadowOpacity: 0.24, shadowRadius: 4, shadowOffset: { width: 1, height: 3 }, elevation: 3 },
  tape: { position: 'absolute', width: 64, height: 20, top: -10, alignSelf: 'center', zIndex: 1, opacity: 0.46, transform: [{ rotate: '-8deg' }] },
  archiveImage: { width: '100%', height: 180 },
  scrim: { flex: 1, backgroundColor: palette.scrim, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  prompt: { width: '100%', maxWidth: 360, padding: space.xl, gap: space.lg },
  promptActions: { flexDirection: 'row', gap: space.md },
  bar: { gap: space.md, borderTopWidth: 2, paddingTop: space.sm, paddingHorizontal: space.lg, paddingBottom: Platform.OS === 'web' ? 6 : 18 },
  barRow: { flexDirection: 'row', gap: space.md },
  button: { flex: 1, minWidth: 0, minHeight: 44, padding: space.xs, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  buttonText: { ...boldFace, fontSize: fontSize.body, lineHeight: 19, textAlign: 'center' },
});
