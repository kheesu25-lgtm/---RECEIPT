// OCR.space(독일)에 사용자가 그린 네모 부분만 보내 글자를 읽는다. 사용자가 동의한 뒤에만 보낸다.
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Rect } from '../domain/cut.ts';
import { readRows, type TextRow } from '../domain/ocr.ts';
import { sendImage } from './ocrImage';

const ENDPOINT = 'https://api.ocr.space/parse/image';
const CONSENT = 'travel-receipt.ocr-consent';
const TIMEOUT = 40_000;

// 키는 저장소에 올리지 않는 .env.local에 둔다.
const key = () => process.env.EXPO_PUBLIC_OCR_SPACE_KEY?.trim() ?? '';

export const NO_KEY = '자동 인식 키가 없습니다. .env.local에 EXPO_PUBLIC_OCR_SPACE_KEY를 적고 앱 서버를 다시 시작하세요';
export const hasKey = () => !!key();

export const hasConsent = async () => (await AsyncStorage.getItem(CONSENT)) === 'yes';
export const giveConsent = () => AsyncStorage.setItem(CONSENT, 'yes');

async function post(data: string): Promise<unknown> {
  const body = new FormData();
  body.append('base64Image', data);
  body.append('OCREngine', '2');
  body.append('isOverlayRequired', 'true');
  body.append('isTable', 'true');
  body.append('scale', 'true');
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT);
  try {
    const response = await fetch(ENDPOINT, { method: 'POST', headers: { apikey: key() }, body, signal: abort.signal });
    if (response.status === 401 || response.status === 403) {
      throw new Error('자동 인식 키가 거절되었거나 사용 한도를 넘었습니다');
    }
    if (response.status === 429) throw new Error('자동 인식 사용 한도를 넘었습니다. 잠시 뒤에 다시 해 보세요');
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`글자를 읽지 못했습니다 (응답 ${response.status})`);
    }
  } catch (error) {
    if (abort.signal.aborted) throw new Error('응답이 늦어 멈췄습니다. 인터넷을 확인하고 다시 해 보세요');
    if (error instanceof TypeError) throw new Error('인터넷에 연결할 수 없습니다');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/** 사진에서 region 부분만 보내 그 안의 글자 줄을 돌려준다. */
export async function recognize(uri: string, region: Rect): Promise<TextRow[]> {
  if (!hasKey()) throw new Error(NO_KEY);
  const image = await sendImage(uri, region);
  return readRows(await post(image.data));
}
