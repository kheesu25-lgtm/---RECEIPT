import type { ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

/** 앱 화면 크기. PC 브라우저에서도 휴대폰과 같은 크기로 본다. */
export const APP_WIDTH = 390;
export const APP_HEIGHT = 844;

/** 휴대폰에서는 화면 전체를 쓰고, 넓은 웹 창에서는 가운데에 앱 크기로 고정한다. */
export function AppFrame({ children }: { children: ReactNode }) {
  const window = useWindowDimensions();
  if (Platform.OS !== 'web' || window.width <= APP_WIDTH) return <View style={styles.fill}>{children}</View>;
  return (
    <View style={styles.desk}>
      <View style={[styles.device, { height: Math.min(APP_HEIGHT, window.height) }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  desk: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#3a3a38' },
  device: { width: APP_WIDTH, overflow: 'hidden' },
});
