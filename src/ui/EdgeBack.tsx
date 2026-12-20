import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Platform, StyleSheet, View } from 'react-native';

import { boldFace } from './Chip.tsx';
import { Ink } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { fontSize } from './tokens.ts';

const EDGE = 18;
const START = 12;
const FINISH = 64;

/** 세로 스크롤은 넘겨주고 양쪽 가장자리에서 가로로 들어오는 제스처만 받는다. */
export function EdgeBack({ enabled = true, onBack, onForward, children }: {
  enabled?: boolean;
  onBack?: () => void;
  onForward?: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const frame = useRef<ComponentRef<typeof View>>(null);
  const bounds = useRef({ left: 0, width: 0 });
  const translation = useRef(new Animated.Value(0)).current;
  const transitioning = useRef(false);
  const options = useRef({ enabled, onBack, onForward });
  options.current = { enabled, onBack, onForward };
  const [responder] = useState(() => {
    let side = 0;
    let offsetX = 0;
    let offsetY = 0;
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: ({ nativeEvent }) => {
        side = 0;
        const { left, width } = bounds.current;
        const x = nativeEvent.pageX - left;
        if (width > EDGE * 2 && x >= 0 && x <= width) {
          if (x <= EDGE && options.current.onBack) side = 1;
          else if (x >= width - EDGE && options.current.onForward) side = -1;
        }
        return false;
      },
      onMoveShouldSetPanResponderCapture: (_, { dx, dy, numberActiveTouches }) => {
        if (!options.current.enabled || transitioning.current || !side || numberActiveTouches !== 1) return false;
        if (Math.abs(dy) >= START && Math.abs(dy) >= Math.abs(dx)) side = 0;
        if (dx * side < START || Math.abs(dx) < Math.abs(dy) * 1.5) return false;
        offsetX = dx;
        offsetY = dy;
        return true;
      },
      onPanResponderGrant: () => {
        translation.stopAnimation();
        translation.setValue(offsetX);
      },
      onPanResponderMove: (_, { dx }) => {
        translation.setValue(side * Math.min(bounds.current.width, Math.max(0, (dx + offsetX) * side)));
      },
      onPanResponderRelease: (_, { dx, dy }) => {
        const horizontal = (dx + offsetX) * side;
        const vertical = Math.abs(dy + offsetY);
        const direction = side;
        side = 0;
        const committed = options.current.enabled && horizontal >= FINISH && horizontal >= vertical * 1.5;
        transitioning.current = true;
        Animated.timing(translation, {
          toValue: committed ? direction * bounds.current.width : 0,
          duration: committed ? 170 : 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: Platform.OS !== 'web',
        }).start(({ finished }) => {
          const action = direction === 1 ? options.current.onBack : options.current.onForward;
          if (!finished || !committed || !options.current.enabled || !action) {
            translation.setValue(0);
            transitioning.current = false;
            return;
          }
          // 화면이 바뀌기 전에 이전 화면을 제자리로 돌리면 한 프레임 다시 보일 수 있다.
          action();
          requestAnimationFrame(() => {
            if (!frame.current) return;
            translation.setValue(0);
            transitioning.current = false;
          });
        });
      },
      onPanResponderTerminate: () => { side = 0; translation.setValue(0); },
    });
  });

  return (
    <View ref={frame} collapsable={false} style={[styles.screen, { backgroundColor: theme.screen }]}
      onLayout={() => frame.current?.measureInWindow((left, _y, width) => { bounds.current = { left, width }; })}
      {...(enabled ? responder.panHandlers : undefined)}>
      {enabled && onBack && (
        <Animated.View pointerEvents="none" aria-hidden style={[styles.rollcut, styles.left, {
          opacity: translation.interpolate({ inputRange: [24, 92], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [{ translateX: translation.interpolate({ inputRange: [0, 150], outputRange: [56, 0], extrapolate: 'clamp' }) }],
        }]}>
          <Ink style={[styles.face, { color: theme.accent }]}>{"(・ω・@)=33"}</Ink>
        </Animated.View>
      )}
      {enabled && onForward && (
        <Animated.View pointerEvents="none" aria-hidden style={[styles.rollcut, styles.right, {
          opacity: translation.interpolate({ inputRange: [-92, -24], outputRange: [1, 0], extrapolate: 'clamp' }),
          transform: [{ translateX: translation.interpolate({ inputRange: [-150, 0], outputRange: [0, -56], extrapolate: 'clamp' }) }],
        }]}>
          <Ink style={[styles.face, { color: theme.accent }]}>{"=33(@・ω・)"}</Ink>
        </Animated.View>
      )}
      <Animated.View style={[styles.page, { backgroundColor: theme.screen, transform: [{ translateX: translation }] }]}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  page: { flex: 1 },
  rollcut: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  left: { left: 14 },
  right: { right: 14 },
  face: { ...boldFace, fontSize: fontSize.strong },
});
