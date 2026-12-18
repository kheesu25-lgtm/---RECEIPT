import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, StyleSheet, View, type ViewStyle } from 'react-native';

import { ROLLCUT } from '../domain/rollcut.ts';
import { TextBarcode } from './Barcode.tsx';
import { DEFAULT_BARCODE_TEXT } from '../domain/barcode.ts';
import { mono } from './Chip.tsx';
import { Ink, Rule, styles as receipt } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { TornEdge } from './TornEdge.tsx';
import { fontSize, space, radius } from './tokens.ts';

const OPEN_DISTANCE = 72;
const webDragStyle = Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none' } as ViewStyle : undefined;

/** 롤컷 영수증을 당겨 앱을 연다. */
export function Splash({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [torn, setTorn] = useState(false);
  const printed = useRef(new Animated.Value(0)).current;
  const pull = useRef(new Animated.Value(0)).current;
  const falling = useRef(new Animated.Value(0)).current;
  const opening = useRef(false);

  useEffect(() => {
    const print = Animated.timing(printed, { toValue: 1, duration: 700, useNativeDriver: false });
    print.start();
    return () => print.stop();
  }, [printed]);

  const slide = printed.interpolate({ inputRange: [0, 1], outputRange: [-360, 0] });
  const tear = () => {
    if (opening.current) return;
    opening.current = true;
    setTorn(true);
    Animated.timing(falling, { toValue: 1, duration: 510, easing: Easing.in(Easing.quad), useNativeDriver: false })
      .start(({ finished }) => { if (finished) onDone(); });
  };
  const resetPull = () => Animated.spring(pull, { toValue: 0, useNativeDriver: false }).start();
  const drag = PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dy }) => !opening.current && dy > 6,
    onPanResponderGrant: () => pull.stopAnimation(),
    onPanResponderMove: (_, { dy }) => pull.setValue(Math.max(0, Math.min(96, dy))),
    onPanResponderRelease: (_, { dy }) => {
      if (dy < OPEN_DISTANCE) {
        resetPull();
        return;
      }
      tear();
    },
    onPanResponderTerminate: resetPull,
  });

  return (
    <View style={[styles.screen, { backgroundColor: theme.screen }]}>
      <View style={styles.printer}>
        <View style={[styles.slot, { backgroundColor: theme.accent }]} />
        <View style={[styles.outlet, webDragStyle]} {...drag.panHandlers}
          accessible accessibilityRole="adjustable" accessibilityLabel="영수증을 아래로 당겨 앱 열기"
          accessibilityActions={[{ name: 'increment', label: '앱 열기' }]}
          onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === 'increment') tear(); }}>
          <Animated.View pointerEvents="none" style={[styles.feed, { backgroundColor: theme.paper, height: torn ? 8 : pull }]} />
          {torn && <View pointerEvents="none" style={styles.feedEdge}><TornEdge width={width} color={theme.paper} /></View>}
          <Animated.View style={{
            opacity: falling.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: Animated.add(Animated.add(slide, pull), Animated.multiply(falling, 280)) },
            ],
          }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            {torn && <View pointerEvents="none" style={styles.topEdge}><TornEdge width={width} color={theme.paper} /></View>}
            <View style={[styles.paper, { backgroundColor: theme.paper }]}>
              <Ink style={[receipt.title, { color: theme.accent }]}>RECEIPT CUT</Ink>
              <Ink muted style={receipt.center}>영수증을 오려 붙이는 여행일지</Ink>
              <Rule />
              <Ink style={styles.rollcut}>{ROLLCUT}</Ink>
              <Ink muted style={receipt.center}>영수증을 아래로 당겨 시작</Ink>
              <Rule />
              <TextBarcode text={DEFAULT_BARCODE_TEXT} availableWidth={width - PAPER_PADDING * 2} />
            </View>
            <TornEdge width={width} color={theme.paper} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const PAPER_PADDING = 20;

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, justifyContent: 'center', padding: space.huge, zIndex: 100 },
  printer: { width: '100%', maxWidth: 320, alignSelf: 'center' },
  slot: { height: 14, borderRadius: radius.sm },
  // 종이는 막대 가운데에서 나와 아래쪽 절반을 덮는다. 그보다 위로 올라가 있는 부분은 보이지 않는다.
  outlet: { overflow: 'hidden', marginTop: -7, marginHorizontal: space.xl, paddingBottom: 376, marginBottom: -376, zIndex: 1 },
  feed: { position: 'absolute', top: 0, left: 0, right: 0 },
  feedEdge: { position: 'absolute', top: 8, left: 0, right: 0 },
  topEdge: { position: 'absolute', top: -7, left: 0, right: 0, transform: [{ scaleY: -1 }] },
  paper: { paddingHorizontal: PAPER_PADDING, paddingTop: space.xxl, paddingBottom: space.huge, gap: space.md },
  rollcut: { alignSelf: 'center', fontFamily: mono, fontSize: fontSize.display, lineHeight: 40, marginVertical: space.xxl },
});
