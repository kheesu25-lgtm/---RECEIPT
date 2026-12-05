import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { WHOLE, type ReceiptFrame } from '../domain/cut.ts';
import { boldFace } from './Chip.tsx';
import { CutPiece } from './CutPiece.tsx';
import { useShown } from './Photos.tsx';
import type { Photo } from './photoTypes.ts';
import { Ink, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';

type Props = {
  photo: Photo;
  /** 영수증 범위. 없으면 사진 전체를 보여준다. */
  frame?: ReceiptFrame;
  title: string;
  /** 닫기 앞에 놓는 단추 */
  actions: readonly { label: string; onPress: () => void }[];
  onClose: () => void;
};

/** 오려 붙인 영수증의 원본 사진을 통째로 보는 창 */
export function ReceiptViewer({ photo, frame, title, actions, onClose }: Props) {
  const theme = useTheme();
  // 글자를 읽으려고 여는 화면이라 테마와 상관없이 원본 색으로 보여준다.
  const { shown, error } = useShown(photo, 'color', 9);
  const button = (label: string, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" onPress={onPress} style={[styles.button, { borderColor: theme.accent }]}>
      <Ink style={styles.buttonText}>{label}</Ink>
    </Pressable>
  );

  return (
    <View style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: theme.screen }]}>
      <View style={[styles.head, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink style={[styles.title, { color: theme.accent }]} numberOfLines={1}>{title}</Ink>
      </View>
      {/* 아이폰은 두 손가락으로 벌려 크게 볼 수 있다. */}
      <ScrollView contentContainerStyle={styles.content} maximumZoomScale={4} minimumZoomScale={1}>
        {!!error && <Ink style={receipt.center}>{error}</Ink>}
        {!error && !shown && <Ink style={receipt.center}>불러오는 중…</Ink>}
        {!!shown && (
          <View accessibilityLabel="영수증 전체 사진">
            <CutPiece shown={shown} rect={frame ?? WHOLE} />
          </View>
        )}
      </ScrollView>
      <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        {actions.map((a) => button(a.label, a.onPress))}
        {button('사진 닫기', onClose)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { zIndex: 20 },
  head: { borderBottomWidth: 2, paddingTop: topPad(10), paddingBottom: 10, paddingHorizontal: 16 },
  title: { ...boldFace, fontSize: 16, textAlign: 'center' },
  content: { padding: 12 },
  bar: { flexDirection: 'row', gap: 8, borderTopWidth: 2, paddingTop: 6, paddingHorizontal: 12, paddingBottom: Platform.OS === 'web' ? 6 : 18 },
  button: { flex: 1, minWidth: 0, minHeight: 44, padding: 4, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  buttonText: { ...boldFace, fontSize: 14, lineHeight: 19, textAlign: 'center' },
});
