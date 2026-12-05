import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ROLLCUT } from '../domain/rollcut.ts';
import { Barcode } from './Barcode.tsx';
import { mono } from './Chip.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { TornEdge } from './TornEdge.tsx';

/** 시작 화면이 저절로 넘어가기까지의 시간 */
const SHOWN_FOR = 2600;

/** 앱을 켤 때마다 잠깐 보이는 화면. 롤컷이 담긴 영수증이 출력구에서 내려온다. 누르면 바로 넘어간다. */
export function Splash({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const printed = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(printed, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' }).start();
    const timer = setTimeout(onDone, SHOWN_FOR);
    return () => clearTimeout(timer);
  }, []);

  const slide = printed.interpolate({ inputRange: [0, 1], outputRange: [-360, 0] });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="시작 화면 넘기기"
      onPress={onDone}
      style={[styles.screen, { backgroundColor: theme.screen }]}
    >
      <View style={styles.printer}>
        <View style={[styles.slot, { backgroundColor: theme.accent }]} />
        <View style={styles.outlet}>
          <Animated.View style={{ transform: [{ translateY: slide }] }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            <View style={[styles.paper, { backgroundColor: theme.paper }]}>
              <Ink style={[receipt.title, { color: theme.accent }]}>RECEIPT CUT</Ink>
              <Ink muted style={receipt.center}>영수증을 오려 붙이는 여행일지</Ink>
              <Rule />
              <Ink style={styles.rollcut}>{ROLLCUT}</Ink>
              <Rule />
              <Barcode />
            </View>
            <TornEdge width={width} color={theme.paper} />
          </Animated.View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, justifyContent: 'center', padding: 32, zIndex: 100 },
  printer: { width: '100%', maxWidth: 320, alignSelf: 'center' },
  slot: { height: 14, borderRadius: 7 },
  // 종이는 막대 가운데에서 나와 아래쪽 절반을 덮는다. 그보다 위로 올라가 있는 부분은 보이지 않는다.
  outlet: { overflow: 'hidden', marginHorizontal: 14, marginTop: -7, zIndex: 1 },
  paper: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 18, gap: 8 },
  rollcut: { alignSelf: 'center', fontFamily: mono, fontSize: 30, lineHeight: 40, marginVertical: 24 },
});
