import JsBarcode from 'jsbarcode';
import { createContext, useContext, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DEFAULT_BARCODE_TEXT, isBarcodeText } from '../domain/barcode.ts';
import { space, palette } from './tokens.ts';

export const TripBarcode = createContext(DEFAULT_BARCODE_TEXT);

/** 여행 바코드가 있으면 그 값을 그리고, 없으면 시작 화면의 기본값을 쓴다. */
export function Barcode() {
  const text = useContext(TripBarcode) || DEFAULT_BARCODE_TEXT;
  const [width, setWidth] = useState(0);
  return (
    <View style={styles.fullWidth} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <TextBarcode text={text} availableWidth={width} />
    </View>
  );
}

/** CODE128 바코드. 스캔에 필요한 흰 배경과 양쪽 여백을 이미지에도 함께 담는다. */
export function TextBarcode({ text, availableWidth }: { text: string; availableWidth: number }) {
  if (!(availableWidth > 0) || !isBarcodeText(text)) return null;
  const target: { encodings?: { data: string }[] } = {};
  JsBarcode(target, text, { format: 'CODE128', displayValue: false });
  const data = target.encodings?.map((part) => part.data).join('') ?? '';
  if (!data) return null;
  const unit = Math.min(2, availableWidth / (data.length + 20));
  return (
    <View accessibilityLabel="CODE128 바코드" style={[styles.line, { height: 30, backgroundColor: palette.white, paddingHorizontal: unit * 10, paddingVertical: 2 }]}>
      {data.match(/1+|0+/g)?.map((run, index) => (
        <View key={index} style={{ width: run.length * unit, backgroundColor: run.startsWith('1') ? palette.black : palette.white }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignSelf: 'center', marginTop: space.xs },
  fullWidth: { alignSelf: 'stretch' },
});
