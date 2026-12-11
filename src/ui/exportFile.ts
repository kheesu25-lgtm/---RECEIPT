// 휴대폰. 웹은 exportFile.web.ts를 쓴다.
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

async function share(uri: string, mimeType: string, UTI: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('이 기기에서는 공유 메뉴를 열 수 없습니다');
  await Sharing.shareAsync(uri, { mimeType, UTI });
}

/** 파일로 만들어 저장·공유 메뉴를 연다. */
export async function exportBytes(name: string, bytes: Uint8Array, mimeType: string, UTI: string): Promise<void> {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  await file.write(bytes);
  await share(file.uri, mimeType, UTI);
}

/** HTML 문서를 PDF 파일로 만들어 저장·공유 메뉴를 연다. */
export async function exportPdf(_name: string, html: string, _statement?: unknown): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html });
  await share(uri, 'application/pdf', 'com.adobe.pdf');
}
