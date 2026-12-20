import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { framedRect, rotatedCropBox, rotatedRatio, type ReceiptFrame } from '../domain/cut.ts';
import type { Shown } from './photoTypes.ts';
import { palette } from './tokens.ts';

type Props = {
  shown: Shown | undefined;
  rect: ReceiptFrame;
  angle?: number;
  frame?: ReceiptFrame;
  maxHeight?: number;
  /** 조각에 인쇄된 금액을 가린다. 그림을 아예 그리지 않아 저장한 이미지에도 남지 않는다. */
  covered?: boolean;
};

/** 원본에서 rect 자리만 칸의 폭에 맞춰 보여준다. maxHeight를 넘으면 폭을 줄인다. */
export function CutPiece({ shown, rect, frame, angle = frame?.angle ?? rect.angle ?? 0, maxHeight, covered }: Props) {
  const [room, setRoom] = useState(0);
  const target = shown && frame ? framedRect(rect, frame, rotatedRatio(shown.ratio, angle)) : rect;
  const full = shown && room > 0 ? rotatedCropBox(target, shown.ratio, room, angle) : null;
  const width = full && maxHeight && full.height > maxHeight ? (room * maxHeight) / full.height : room;
  const box = shown && width > 0 ? rotatedCropBox(target, shown.ratio, width, angle) : null;

  return (
    <View style={styles.room} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
      {box && shown && (
        <View style={[styles.window, { width, height: box.height }, covered && styles.covered]}>
          {!covered && (
            <Image
              source={{ uri: shown.uri }}
              style={{ position: 'absolute', left: box.left, top: box.top, width: box.imageWidth, height: box.imageHeight, transform: [{ rotate: `${box.rotation}deg` }] }}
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
  covered: { backgroundColor: palette.cover },
});
