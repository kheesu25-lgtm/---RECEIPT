// 공유 미리보기의 저장·스티커 단추 동작. 화면 상태는 App.tsx가 갖고, 여기서는 그 상태를 바꾸는 동작만 만든다.
import type { ComponentRef, RefObject } from 'react';
import { Platform, type View } from 'react-native';

import type { Margins } from '../domain/frame.ts';
import { captureImage, saveImage, savePdf, type PaperBox, type SliceClip } from './saveImage';

export type ReceiptSaveContext = {
  /** 저장할 영수증(종이와 여백을 담은 틀) */
  frame: RefObject<ComponentRef<typeof View> | null>;
  /** 폰에서 PDF 조각을 찍을 때 영수증을 덮는 틀 */
  clipBox: RefObject<ComponentRef<typeof View> | null>;
  setClipView: (clip: { top: number; height: number } | null) => void;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  setSaveError: (message: string) => void;
  /** 공유 범위('all', 'total', 'day:<날짜>' …). 파일 이름에 쓴다. */
  share: string | null;
  scheduleReceipt: boolean;
  /** 종이 둘레에 둔 여백. 여백이 없으면 null */
  margins: Margins | null;
  /** 미리보기 종이의 너비 */
  previewPaperWidth: number;
  setScheduleSticker: (sticker: { name: string; uri: string; ratio: number }) => void;
  setStickering: (on: boolean) => void;
};

const fileName = (share: string | null) => `receipt-cut-${(share ?? 'all').replace('day:', '')}`;
const reasonOf = (error: unknown) => (error instanceof Error && error.message ? ` (${error.message.slice(0, 80)})` : '');

/** 이미지 저장, PDF 저장, 사진에 스티커로 붙이기 동작을 만든다. */
export function receiptSaveActions(c: ReceiptSaveContext) {
  /** 일정 영수증은 그림으로 만들어 스티커 화면으로 넘기고, 그 밖에는 곧바로 스티커 화면을 연다. */
  const openSticker = async () => {
    if (c.saving) return;
    if (!c.scheduleReceipt) { c.setStickering(true); return; }
    c.setSaving(true);
    c.setSaveError('');
    try {
      const { uri, width, height } = await captureImage(c.frame);
      if (!(width > 0 && height > 0)) throw new Error('일정 영수증의 크기를 확인하지 못했습니다.');
      c.setScheduleSticker({ name: '일정 영수증', uri, ratio: width / height });
      c.setStickering(true);
    } catch (problem) {
      c.setSaveError(problem instanceof Error ? `사진에 붙일 이미지를 만들지 못했습니다 (${problem.message.slice(0, 80)})` : '사진에 붙일 이미지를 만들지 못했습니다');
    } finally {
      c.setSaving(false);
    }
  };

  const save = async () => {
    c.setSaving(true);
    c.setSaveError('');
    try {
      await saveImage(c.frame, fileName(c.share));
    } catch (error) {
      // 원인을 알 수 있게 오류 내용을 짧게 붙인다.
      c.setSaveError(`이미지를 저장하지 못했습니다${reasonOf(error)}`);
    }
    c.setSaving(false);
  };

  const savePdfFile = async () => {
    c.setSaving(true);
    c.setSaveError('');
    try {
      const height = await new Promise<number>((resolve) => {
        const frame = c.frame.current;
        if (!frame) resolve(0);
        else frame.measure((_x, _y, _width, h) => resolve(h));
      });
      // 덮개가 화면에 반영될 때까지 기다린다.
      const settle = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 60))));
      const clip: SliceClip | undefined = Platform.OS === 'web' ? undefined : {
        box: c.clipBox,
        height,
        show: async (top, h) => { c.setClipView({ top, height: h }); await settle(); },
        reset: async () => { c.setClipView(null); await settle(); },
      };
      // 종이 둘레의 여백(삐져나온 사진 자리)은 빼고 종이 모양만 남긴다.
      const m = c.margins;
      const paper: PaperBox | undefined = m && height > 0
        ? {
            left: m.left / (1 + m.left + m.right),
            right: (1 + m.left) / (1 + m.left + m.right),
            top: (c.previewPaperWidth * m.top) / height,
            bottom: 1 - (c.previewPaperWidth * m.bottom) / height,
          }
        : undefined;
      await savePdf(c.frame, fileName(c.share), clip, paper);
    } catch (error) {
      c.setSaveError(`PDF를 저장하지 못했습니다${reasonOf(error)}`);
    }
    c.setSaving(false);
  };

  return { openSticker, save, savePdfFile };
}
