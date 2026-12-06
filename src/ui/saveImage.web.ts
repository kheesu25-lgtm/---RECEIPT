import html2canvas from 'html2canvas-pro';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

/**
 * 화면의 영수증을 PNG 파일로 내려받는다. 종이 바깥은 투명하게 남긴다.
 * react-native-view-shot의 웹 구현은 바탕을 흰색으로 채워서 직접 그린다.
 */
async function renderImage(view: RefObject<ComponentRef<typeof View> | null>) {
  const element = view.current as unknown as HTMLElement | null;
  if (!element) throw new Error('저장할 영수증이 없습니다');
  // SNS에 올려도 글자가 뭉개지지 않게 폭이 1200px은 되도록 그린다.
  // 긴 여행 영수증은 브라우저가 그릴 수 있는 캔버스 높이를 넘지 않게 줄인다.
  // 사파리 등은 캔버스 넓이도 제한하므로(약 1600만 화소) 넓이까지 함께 넘지 않게 한다.
  const fit = Math.min(16000 / element.offsetHeight, Math.sqrt(16_000_000 / (element.offsetWidth * element.offsetHeight)));
  const scale = Math.min(Math.max(window.devicePixelRatio, 1200 / element.offsetWidth), fit);
  return html2canvas(element, { useCORS: true, backgroundColor: null, scale });
}

export async function captureImage(view: RefObject<ComponentRef<typeof View> | null>) {
  const canvas = await renderImage(view);
  return { uri: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

export async function saveImage(view: RefObject<ComponentRef<typeof View> | null>, name: string): Promise<void> {
  const canvas = await renderImage(view);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error('PNG를 만들지 못했습니다')), 'image/png');
  });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = `${name}.png`;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
