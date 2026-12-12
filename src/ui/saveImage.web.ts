import html2canvas from 'html2canvas-pro';

import { ImagePdf } from '../domain/imagePdf.ts';
import { saveBlob } from './webSave.ts';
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

/** 휴대폰에서 쓰는 값. 웹은 쓰지 않는다. */
export type SliceClip = unknown;

/** 영수증 종이가 차지하는 곳(영수증 둘레 여백을 뺀 부분). 영수증 전체 대비 비율(0~1)이다. */
export type PaperBox = { left: number; right: number; top: number; bottom: number };

/**
 * 긴 영수증을 위에서부터 같은 해상도로 잘라 찍어 PDF 한 파일로 저장한다. 종이 바깥의 투명한 가장자리는 잘라 낸다.
 * 조각 하나는 브라우저가 그릴 수 있는 캔버스 크기 안에 들어오게 한다. 종이 모양만 남기고 삐져나온 사진과 여백은 자른다.
 */
export async function savePdf(view: RefObject<ComponentRef<typeof View> | null>, name: string, _clip?: SliceClip, paper?: PaperBox): Promise<void> {
  const element = view.current as unknown as HTMLElement | null;
  if (!element) throw new Error('저장할 영수증이 없습니다');
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  // 조각의 높이(화면 화소)와 배율을 모두 4의 배수·4분의 1 단위로 맞춰 조각 사이에 틈이 생기지 않게 한다.
  const scale = Math.ceil(Math.max(window.devicePixelRatio, 1200 / width) * 4) / 4;
  const slice = Math.max(200, Math.floor(Math.min(12000 / scale, 10_000_000 / (width * scale * scale)) / 4) * 4);
  const pdf = new ImagePdf();
  for (let top = 0; top < height; top += slice) {
    const canvas = await html2canvas(element, { useCORS: true, backgroundColor: null, scale, y: top, height: Math.min(slice, height - top) });
    const context = canvas.getContext('2d');
    if (!context) throw new Error('그림을 만들지 못했습니다');
    pdf.add(canvas.width, canvas.height, context.getImageData(0, 0, canvas.width, canvas.height).data);
  }
  await saveBlob(new Blob([pdf.build(paper) as BlobPart], { type: 'application/pdf' }), `${name}.pdf`);
}

export async function saveImage(view: RefObject<ComponentRef<typeof View> | null>, name: string): Promise<void> {
  const canvas = await renderImage(view);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error('PNG를 만들지 못했습니다')), 'image/png');
  });
  await saveBlob(blob, `${name}.png`);
}
