// 휴대폰: 영수증 범위만 잘라 크기 제한 안의 JPEG로 만든다.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import type { Rect } from '../domain/cut.ts';
import { MAX_BASE64, pixelCrop, SEND_SIZES, type SendImage } from '../domain/ocr.ts';

export async function sendImage(uri: string, frame: Rect): Promise<SendImage> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const crop = pixelCrop(frame, original.width, original.height);
  for (const [width, compress] of SEND_SIZES) {
    const context = ImageManipulator.manipulate(uri).crop(crop);
    const image = await (crop.width > width ? context.resize({ width }) : context).renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    if (saved.base64 && saved.base64.length <= MAX_BASE64) {
      return { data: `data:image/jpeg;base64,${saved.base64}`, width: saved.width, height: saved.height };
    }
  }
  throw new Error('사진이 너무 커서 보낼 수 없습니다. 영수증 범위를 더 좁게 잡아 주세요');
}
