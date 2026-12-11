import { StyleSheet, View } from 'react-native';

import type { Cut } from '../domain/cut.ts';
import type { Mode } from '../domain/saved.ts';
import { CutPiece } from './CutPiece.tsx';
import { useShown } from './Photos.tsx';
import type { Photo } from './photoTypes.ts';

/** 오려 둔 영수증의 상호 부분. 일정 영수증에서 상호명 아래에 붙인다. */
export function StoreCutImage({ photo, cut, mode }: { photo: Photo; cut: Cut; mode: Mode }) {
  // 하프톤은 작은 활자를 뭉개므로 조각은 흑백으로 보여준다.
  const { shown } = useShown(photo, mode === 'color' ? 'color' : 'mono', 9);
  return (
    <View style={styles.piece}>
      <CutPiece shown={shown} rect={cut.store} frame={cut.local ? cut.frame : undefined} angle={cut.frame?.angle} />
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { alignSelf: 'stretch', marginTop: 2 },
});
