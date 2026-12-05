// 휴대폰. 웹은 saveImage.web.ts를 쓴다.
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Image, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

export async function captureImage(view: RefObject<ComponentRef<typeof View> | null>) {
  const uri = await captureRef(view, { format: 'png', result: 'data-uri' });
  const { width, height } = await Image.getSize(uri);
  return { uri, width, height };
}

/** 화면의 영수증을 PNG로 만들어 저장·공유 메뉴를 연다. 배경색이 없는 종이 바깥은 투명하게 남는다. */
export async function saveImage(view: RefObject<ComponentRef<typeof View> | null>, name: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('이 기기에서는 공유 메뉴를 열 수 없습니다');
  const uri = await captureRef(view, { format: 'png', result: 'tmpfile', fileName: name });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
}
