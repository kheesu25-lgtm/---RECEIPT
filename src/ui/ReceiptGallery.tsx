import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { WHOLE, type ReceiptFrame } from '../domain/cut.ts';
import { photoStamp } from '../domain/photoTime.ts';
import { boldFace } from './Chip.tsx';
import { CutPiece } from './CutPiece.tsx';
import { useShown } from './Photos.tsx';
import type { Photo } from './photoTypes.ts';
import { Ink, styles as receipt } from './Receipt.tsx';
import { topPad } from './safeTop.ts';
import { useTheme } from './theme.ts';
import { fontSize, space, palette } from './tokens.ts';

export type GalleryItem = { id: string; photo: Photo; frame?: ReceiptFrame; title: string; date: string; amount: string };

type Props = {
  /** 불러오거나 찍어 두고 아직 정리하지 않은 사진 */
  pending: readonly { photo: Photo; frame?: ReceiptFrame }[];
  items: readonly GalleryItem[];
  onOpenPending: (id: string) => void;
  onOpen: (id: string) => void;
  onImport: () => void;
  onShoot: () => void;
  /** 사진을 저장하지 못한 까닭 */
  error: string;
  onClose: () => void;
};

function Frame({ photo, frame }: { photo: Photo; frame?: ReceiptFrame }) {
  const { shown, error } = useShown(photo, 'color', 9);
  return (
    <View style={styles.frame}>
      {shown ? (
        <CutPiece shown={shown} rect={frame ?? WHOLE} maxHeight={170} />
      ) : (
        <Ink muted style={receipt.center}>{error || '불러오는 중…'}</Ink>
      )}
    </View>
  );
}

/** 사진을 찍은 날짜와 시각. 알 수 없으면 저장한 때 */
function Stamp({ photo, centered }: { photo: Photo; centered?: boolean }) {
  const stamp = photoStamp(photo.id);
  return stamp ? <Ink muted style={[styles.date, centered && styles.centered]}>{stamp}</Ink> : null;
}

function Thumb({ item, onOpen }: { item: GalleryItem; onOpen: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.date} ${item.title} 전체 사진 보기`}
      onPress={onOpen}
      style={[styles.card, { backgroundColor: theme.paper, borderColor: theme.accent }]}
    >
      <Frame photo={item.photo} frame={item.frame} />
      <Ink muted style={styles.date}>{`지출일 ${item.date}`}</Ink>
      <Stamp photo={item.photo} />
      <Ink style={styles.title} numberOfLines={1}>{item.title}</Ink>
      <Ink style={[styles.amount, { color: theme.accent }]}>{item.amount}</Ink>
    </Pressable>
  );
}

/** 사진으로 남긴 영수증만 모아 보고, 불러와 둔 것을 정리하는 창 */
export function ReceiptGallery({ pending, items, onOpenPending, onOpen, onImport, onShoot, error, onClose }: Props) {
  const theme = useTheme();
  const button = (label: string, onPress: () => void, strong?: boolean) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.button, { borderColor: theme.accent }, strong && { backgroundColor: theme.accent }]}
    >
      <Ink style={[styles.title, strong && { color: theme.onAccent }]}>{label}</Ink>
    </Pressable>
  );
  const heading = (text: string) => <Ink style={[styles.section, { color: theme.accent }]}>{text}</Ink>;

  return (
    <View style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: theme.screen }]}>
      <View style={[styles.head, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <Ink style={[styles.heading, { color: theme.accent }]}>영수증 갤러리</Ink>
        <Ink muted style={receipt.center}>{`정리할 것 ${pending.length}장 · 정리한 것 ${items.length}장`}</Ink>
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        {!!error && <Ink style={[receipt.center, styles.wide, { color: theme.error }]}>{error}</Ink>}
        {pending.length === 0 && items.length === 0 && (
          <Ink style={[receipt.center, styles.wide, styles.empty]}>
            아직 영수증이 없습니다. 낮에는 찍어 두거나 불러오고, 저녁에 눌러서 정리하세요.
          </Ink>
        )}
        {pending.length > 0 && heading('정리할 영수증 · 눌러서 편집')}
        {pending.map(({ photo, frame }, i) => (
          <Pressable
            key={photo.id}
            accessibilityRole="button"
            accessibilityLabel={`정리할 영수증 ${i + 1}`}
            onPress={() => onOpenPending(photo.id)}
            style={[styles.card, styles.waiting, { backgroundColor: theme.paper, borderColor: theme.accent }]}
          >
            <Frame photo={photo} frame={frame} />
            <Ink style={[styles.title, styles.centered]}>{`정리할 것 ${i + 1}`}</Ink>
            <Stamp photo={photo} centered />
          </Pressable>
        ))}
        {items.length > 0 && heading('정리한 영수증')}
        {items.map((item) => (
          <Thumb key={item.id} item={item} onOpen={() => onOpen(item.id)} />
        ))}
      </ScrollView>
      <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
        <View style={styles.row}>
          {button('영수증 불러오기', onImport, true)}
          {button('찍어 두기', onShoot)}
        </View>
        <View style={styles.row}>{button('영수증으로 돌아가기', onClose)}</View>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  cover: { zIndex: 19 },
  head: { borderBottomWidth: 2, paddingTop: topPad(10), paddingBottom: space.lg, gap: 2 },
  heading: { ...boldFace, fontSize: fontSize.strong, textAlign: 'center' },
  list: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.lg, padding: space.lg },
  wide: { width: '100%' },
  empty: { marginTop: 40 },
  section: { ...boldFace, width: '100%', fontSize: fontSize.body },
  waiting: { borderStyle: 'dashed' },
  centered: { textAlign: 'center' },
  card: { width: '48%', borderWidth: 1, padding: space.md, gap: 2 },
  frame: { height: 170, backgroundColor: palette.white, justifyContent: 'center' },
  date: { fontSize: fontSize.small },
  title: { ...boldFace, fontSize: fontSize.body },
  amount: { ...boldFace, fontSize: fontSize.body, textAlign: 'right' },
  bar: { borderTopWidth: 2, gap: space.sm, paddingTop: space.sm, paddingHorizontal: space.lg, paddingBottom: Platform.OS === 'web' ? 6 : 18 },
  row: { flexDirection: 'row', gap: space.md },
  button: { flex: 1, minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
