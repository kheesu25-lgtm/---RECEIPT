// 휴대폰. 웹은 mapImage.web.ts를 쓴다.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** 지도 그림(PNG data URI)을 파일로 만들어 저장·공유 메뉴를 연다. */
export async function shareMapImage(dataUri: string, name: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('이 기기에서는 공유 메뉴를 열 수 없습니다');
  const base64 = dataUri.slice(dataUri.indexOf(',') + 1);
  const file = new File(Paths.cache, `${name}.png`);
  if (file.exists) file.delete();
  await file.write(Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)));
  await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' });
}
