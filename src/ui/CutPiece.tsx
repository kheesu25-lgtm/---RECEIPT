import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { cropBox, type Rect } from '../domain/cut.ts';
import type { Shown } from './photoTypes.ts';

type Props = {
  shown: Shown | undefined;
  rect: Rect;
  maxHeight?: number;
  /** 조각에 인쇄된 금액을 가린다. 그림을 아예 그리지 않아 저장한 이미지에도 남지 않는다. */
  covered?: boolean;
};

/** 원본에서 rect 자리만 칸의 폭에 맞춰 보여준다. maxHeight를 넘으면 폭을 줄인다. */
export function CutPiece({ shown, rect, maxHeight, covered }: Props) {
  const [room, setRoom] = useState(0);
  const full = shown && room > 0 ? cropBox(rect, shown.ratio, room) : null;
  const width = full && maxHeight && full.height > maxHeight ? (room * maxHeight) / full.height : room;
  const box = shown && width > 0 ? cropBox(rect, shown.ratio, width) : null;

  return (
    <View style={styles.room} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
      {box && shown && (
        <View style={[styles.window, { width, height: box.height }, covered && styles.covered]}>
          {!covered && (
            <Image
              source={{ uri: shown.uri }}
              style={{ position: 'absolute', left: box.left, top: box.top, width: box.imageWidth, height: box.imageHeight }}
            />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  room: { alignSelf: 'stretch', alignItems: 'center' },
  window: { overflow: 'hidden' },
  covered: { backgroundColor: '#222' },
});
