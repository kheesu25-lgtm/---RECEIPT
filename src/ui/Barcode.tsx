import { StyleSheet, View } from 'react-native';

import { useTheme } from './theme.ts';

// 장식이라 읽히는 내용은 없다. 굵기를 정해 두어 화면과 저장 이미지가 같다.
const bars = '3112141123121311412112313112411213211143121132114';

/** 영수증 끝의 바코드 장식 */
export function Barcode() {
  const theme = useTheme();
  return (
    <View style={styles.line} aria-hidden>
      {[...bars].map((width, i) => (
        <View key={i} style={{ width: Number(width), backgroundColor: i % 2 ? 'transparent' : theme.ink }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignSelf: 'center', height: 36, marginTop: 4 },
});
