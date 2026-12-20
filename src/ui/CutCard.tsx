import { useContext } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Cut, Rect } from '../domain/cut.ts';
import { ROLLCUT_FACE } from '../domain/rollcut.ts';
import type { DotCell, Mode } from '../domain/saved.ts';
import { CutPiece } from './CutPiece.tsx';
import { useShown } from './Photos.tsx';
import type { Photo } from './photoTypes.ts';
import { HideMoney, Ink, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { space, palette } from './tokens.ts';

type Props = {
  photo: Photo;
  /** 합계가 다른 장에 있는 긴 영수증이면 그 장의 사진 */
  totalPhoto?: Photo;
  cut: Cut;
  mode: Mode;
  cell: DotCell;
  /** 상호 표기. 없으면 빈 글자. */
  label: string;
  amount: string;
  about: string | null;
  /** 미리보기에서는 누를 수 없다. */
  readOnly: boolean;
  onOpen: () => void;
};

/** 일본어 활자가 남은 상호·합계 조각 옆에 한글 표기와 확인한 엔화 금액을 붙인다. */
export function CutCard({ photo, totalPhoto, cut, mode, cell, label, amount, about, readOnly, onOpen }: Props) {
  const theme = useTheme();
  // 하프톤은 작은 활자를 뭉개므로 조각은 흑백으로 보여준다.
  const { shown, error } = useShown(photo, mode === 'color' ? 'color' : 'mono', cell);
  const { shown: totalShown } = useShown(totalPhoto ?? photo, mode === 'color' ? 'color' : 'mono', cell);

  const hidden = useContext(HideMoney);

  const line = (rect: Rect, note: React.ReactNode, covered?: boolean, other?: boolean) => (
    <View style={styles.line}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label || '영수증'} 전체 사진 보기`}
        disabled={readOnly}
        onPress={onOpen}
        style={[styles.piece, { borderColor: theme.muted }]}
      >
        {other
          ? <CutPiece shown={totalShown} rect={rect} maxHeight={90} covered={covered} />
          : <CutPiece shown={shown} rect={rect} frame={cut.local ? cut.frame : undefined} angle={cut.frame?.angle} maxHeight={90} covered={covered} />}
      </Pressable>
      <View style={styles.note}>{note}</View>
    </View>
  );

  return (
    <View style={styles.card}>
      {!!error && <Ink style={receipt.center}>{error}</Ink>}
      {line(cut.store, <Ink style={receipt.text}>{label || ROLLCUT_FACE}</Ink>)}
      {(cut.items ?? []).map((it, i) => <View key={i}>{line(it.rect, <Ink style={receipt.text}>{it.name || '품목'}</Ink>)}</View>)}
      {line(
        cut.total,
        <>
          <Ink style={[receipt.text, receipt.bold, { color: theme.accent }]}>{amount}</Ink>
          {!!about && <Ink muted style={[receipt.about, styles.about]}>{about}</Ink>}
        </>,
        hidden,
        !!totalPhoto,
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs, paddingBottom: space.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  piece: { flex: 3, borderWidth: 1, borderStyle: 'dashed', padding: 2, backgroundColor: palette.white },
  note: { flex: 2, minWidth: 0 },
  about: { textAlign: 'left' },
});
