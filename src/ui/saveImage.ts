import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Platform, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** 화면의 영수증을 PNG로 만든다. 웹은 파일로 내려받고, 휴대폰은 저장·공유 메뉴를 연다. */
export async function saveImage(view: RefObject<ComponentRef<typeof View> | null>, name: string): Promise<void> {
  if (Platform.OS === 'web') {
    const uri = await captureRef(view, { format: 'png', result: 'data-uri' });
    const link = document.createElement('a');
    link.href = uri;
    link.download = `${name}.png`;
    link.click();
    return;
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('이 기기에서는 공유 메뉴를 열 수 없습니다');
  const uri = await captureRef(view, { format: 'png', result: 'tmpfile', fileName: name });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
}
