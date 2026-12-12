// 휴대폰. 웹은 saveImage.web.ts를 쓴다.
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { decode } from 'fast-png';
import type { ComponentRef, RefObject } from 'react';
import { Image, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ImagePdf } from '../domain/imagePdf.ts';
import { toRgba } from '../domain/pngFilter.ts';
import { exportBytes } from './exportFile';

export async function captureImage(view: RefObject<ComponentRef<typeof View> | null>) {
  const uri = await captureRef(view, { format: 'png', result: 'data-uri' });
  const { width, height } = await Image.getSize(uri);
  return { uri, width, height };
}

/** 영수증을 한 조각씩 보이게 하는 장치. 앱이 영수증 둘레의 덮개를 조절한다. */
export type SliceClip = {
  /** 덮개를 이 조각 크기로 줄이고 영수증을 top만큼 올려, 덮개 안에 그 조각만 보이게 한다. 화면에 반영된 뒤 끝난다. */
  show: (top: number, height: number) => Promise<void>;
  /** 원래대로 돌린다. */
  reset: () => Promise<void>;
  /** 조각을 찍을 덮개 */
  box: RefObject<ComponentRef<typeof View> | null>;
  /** 영수증 전체 높이 */
  height: number;
};

/** 영수증 종이가 차지하는 곳(영수증 둘레 여백을 뺀 부분). 영수증 전체 대비 비율(0~1)이다. */
export type PaperBox = { left: number; right: number; top: number; bottom: number };

/** 조각 하나의 높이(dp). 폰 메모리에 한 번에 올릴 그림이 너무 크지 않게 한다. */
const SLICE = 1200;

/** 긴 영수증을 위에서부터 같은 해상도로 잘라 찍어 PDF 한 파일로 만들어 저장·공유 메뉴를 연다. 종이 모양만 남기고 삐져나온 사진과 여백은 자른다. */
export async function savePdf(_view: RefObject<ComponentRef<typeof View> | null>, name: string, clip?: SliceClip, paper?: PaperBox): Promise<void> {
  if (!clip) throw new Error('영수증을 나눠 찍을 수 없습니다');
  const pdf = new ImagePdf();
  try {
    for (let top = 0; top < clip.height; top += SLICE) {
      await clip.show(top, Math.min(SLICE, clip.height - top));
      const uri = await captureRef(clip.box, { format: 'png', result: 'tmpfile' });
      const file = new File(uri);
      const png = decode(await file.bytes());
      if (file.exists) file.delete();
      pdf.add(png.width, png.height, toRgba(png));
    }
  } finally {
    await clip.reset();
  }
  await exportBytes(`${name}.pdf`, pdf.build(paper), 'application/pdf', 'com.adobe.pdf');
}

/** 화면의 영수증을 PNG로 만들어 저장·공유 메뉴를 연다. 배경색이 없는 종이 바깥은 투명하게 남는다. */
export async function saveImage(view: RefObject<ComponentRef<typeof View> | null>, name: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('이 기기에서는 공유 메뉴를 열 수 없습니다');
  const uri = await captureRef(view, { format: 'png', result: 'tmpfile', fileName: name });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
}
