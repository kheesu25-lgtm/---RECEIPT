// 웹: 캔버스로 영수증 범위만 잘라 크기 제한 안의 JPEG로 만든다.
import type { Rect } from '../domain/cut.ts';
import { MAX_BASE64, pixelCrop, SEND_SIZES, type SendImage } from '../domain/ocr.ts';

function load(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('이미지를 읽을 수 없습니다'));
    image.src = uri;
  });
}

export async function sendImage(uri: string, frame: Rect): Promise<SendImage> {
  const image = await load(uri);
  const crop = pixelCrop(frame, image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  for (const [width, quality] of SEND_SIZES) {
    canvas.width = Math.min(crop.width, width);
    canvas.height = Math.max(1, Math.round((canvas.width * crop.height) / crop.width));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('이미지를 변환할 수 없습니다');
    // 투명한 부분이 검게 변하지 않게 흰 바탕을 깐다.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, crop.originX, crop.originY, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', quality);
    if (data.length <= MAX_BASE64) return { data, width: canvas.width, height: canvas.height };
  }
  throw new Error('사진이 너무 커서 보낼 수 없습니다. 영수증 범위를 더 좁게 잡아 주세요');
}
