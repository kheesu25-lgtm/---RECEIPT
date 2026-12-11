import { saveBlob } from './webSave.ts';

/** 지도 그림(PNG data URI)을 저장한다. 휴대폰은 공유 메뉴, PC는 저장 위치 창을 먼저 띄운다. */
export async function shareMapImage(dataUri: string, name: string): Promise<void> {
  const blob = await (await fetch(dataUri)).blob();
  await saveBlob(blob, `${name}.png`);
}
