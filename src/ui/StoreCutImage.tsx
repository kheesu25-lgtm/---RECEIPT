import { StyleSheet, View } from 'react-native';

import type { Cut } from '../domain/cut.ts';
import type { Mode } from '../domain/saved.ts';
import { CutPiece } from './CutPiece.tsx';
import { useShown } from './Photos.tsx';
import type { Photo } from './photoTypes.ts';
import { useTheme } from './theme.ts';
import { space, palette } from './tokens.ts';

/**
 * 오려 둔 영수증의 상호 부분. 일정 영수증에서 상호명 아래에 붙인다.
 * 크기와 테두리는 메인 영수증의 조각(CutCard)과 같다: 폭 3/5, 점선 테두리, 흰 바탕, 높이 90까지.
 */
export function StoreCutImage({ photo, cut, mode }: { photo: Photo; cut: Cut; mode: Mode }) {
  const theme = useTheme();
  // 하프톤은 작은 활자를 뭉개므로 조각은 흑백으로 보여준다.
  const { shown } = useShown(photo, mode === 'color' ? 'color' : 'mono', 9);
  return (
    <View style={styles.line}>
      <View style={[styles.piece, { borderColor: theme.muted }]}>
        <CutPiece shown={shown} rect={cut.store} frame={cut.local ? cut.frame : undefined} angle={cut.frame?.angle} maxHeight={90} />
      </View>
      {/* 메인 영수증에서 조각 옆 글자가 차지하는 2/5 자리를 비워, 조각의 폭을 똑같이 맞춘다. */}
      <View style={styles.note} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: 2 },
  piece: { flex: 3, borderWidth: 1, borderStyle: 'dashed', padding: 2, backgroundColor: palette.white },
  note: { flex: 2, minWidth: 0 },
});
