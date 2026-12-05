import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useTheme } from './theme.ts';

/**
 * 웹의 스크롤바를 영수증 모양으로 바꾼다: 점선 절취선 위를 포인트 색 막대가 따라 움직인다.
 * 휴대폰은 운영체제의 스크롤 표시를 그대로 쓴다.
 * 웹의 한글이 낱말 중간에서 끊기지 않게 하는 설정도 여기서 넣는다.
 */
export function ScrollStyle() {
  const { screen, muted, accent } = useTheme();

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const style = document.createElement('style');
    style.textContent = `
      body { word-break: keep-all; overflow-wrap: break-word; }
      ::-webkit-scrollbar { width: 12px; height: 0; }
      ::-webkit-scrollbar-button { display: none; }
      ::-webkit-scrollbar-track {
        background: repeating-linear-gradient(to bottom, ${muted} 0 4px, transparent 4px 8px) center / 1px 100% no-repeat ${screen};
      }
      ::-webkit-scrollbar-thumb {
        min-height: 40px; background: ${accent}; border-left: 4px solid ${screen}; border-right: 4px solid ${screen};
      }
      @supports not selector(::-webkit-scrollbar) {
        * { scrollbar-width: thin; scrollbar-color: ${accent} ${screen}; }
      }
    `;
    document.head.appendChild(style);
    return () => style.remove();
  }, [screen, muted, accent]);

  return null;
}
