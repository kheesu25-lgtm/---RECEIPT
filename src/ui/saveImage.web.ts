import html2canvas from 'html2canvas-pro';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

/**
 * 화면의 영수증을 PNG 파일로 내려받는다. 종이 바깥은 투명하게 남긴다.
 * react-native-view-shot의 웹 구현은 바탕을 흰색으로 채워서 직접 그린다.
 */
export async function saveImage(view: RefObject<ComponentRef<typeof View> | null>, name: string): Promise<void> {
  const element = view.current as unknown as HTMLElement | null;
  if (!element) throw new Error('저장할 영수증이 없습니다');
  // SNS에 올려도 글자가 뭉개지지 않게 폭이 1200px은 되도록 그린다.
  // 긴 여행 영수증은 브라우저가 그릴 수 있는 캔버스 높이를 넘지 않게 줄인다.
  const scale = Math.min(Math.max(window.devicePixelRatio, 1200 / element.offsetWidth), 16000 / element.offsetHeight);
  const canvas = await html2canvas(element, { useCORS: true, backgroundColor: null, scale });
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `${name}.png`;
  link.click();
}
