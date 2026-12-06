import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { Keyboard, Platform, ScrollView, TextInput } from 'react-native';

const GAP = 12;

/** 키보드 위로 줄어든 스크롤 영역 안에 포커스된 입력칸을 넣는다. */
export function useInputScroll() {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const focused = useRef(false);
  const frame = useRef<number | undefined>(undefined);
  const reveal = useCallback(() => {
    if (Platform.OS === 'web' || !focused.current) return;
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined;
      const scroll = ref.current;
      const viewport = scroll?.getNativeScrollRef();
      const content = scroll?.getInnerViewRef();
      const field = TextInput.State.currentlyFocusedInput();
      if (!scroll || !viewport || !content || !field) return;
      viewport.measureInWindow((_x, top, _width, height) => {
        field.measureInWindow((_x, y, _width, fieldHeight) => {
          if (!height || !fieldHeight || !focused.current || field !== TextInput.State.currentlyFocusedInput()) return;
          const below = y + fieldHeight + GAP > top + height;
          if (!below && y >= top + GAP) return;
          field.measureLayout(content, (_x, offset) => {
            if (!focused.current || field !== TextInput.State.currentlyFocusedInput()) return;
            const target = below ? offset + fieldHeight + GAP - height : offset - GAP;
            scroll.scrollTo({ y: Math.max(0, target), animated: false });
          }, () => {});
        });
      });
    });
  }, []);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const shown = Keyboard.addListener('keyboardDidShow', reveal);
    return () => {
      shown.remove();
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
  }, [reveal]);
  return {
    ref,
    reveal,
    onFocus: () => { focused.current = true; reveal(); },
    onBlur: () => { focused.current = false; },
  };
}
