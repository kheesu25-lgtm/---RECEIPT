import type { ReactNode } from 'react';

import { approxKrw } from '../domain/approx.ts';
import { formatMoney } from '../domain/countries.ts';
import type { SavedState } from '../domain/saved.ts';
import { myShareOf } from '../domain/split.ts';
import { dayText, daySummary, isPrepaid, spentOf } from '../domain/trip.ts';
import type { Photo } from './photoTypes.ts';
import { CutSticker, DaySticker } from './ReceiptSticker.tsx';

const MAX_ROWS = 6;

/** 스티커로 저장할 수 있는 영수증 하나 */
export type StickerChoice = { source: string; name: string; render: () => ReactNode };

/** 하루 영수증과 오린 영수증 조각의 목록. 지금 보는 날짜의 것을 앞에 둔다. */
export function stickerChoices(
  state: SavedState, photos: readonly Photo[], days: readonly string[], currency: string, focusDate: string,
): StickerChoice[] {
  const yen = (value: number) => formatMoney(value, currency);
  const about = (value: number) => {
    const krw = value === 0 ? null : approxKrw(state.events, currency, value);
    return krw === null ? null : `약 ${formatMoney(krw, 'KRW')}`;
  };
  const spends = state.events.flatMap((e) =>
    e.kind === 'spend' && !isPrepaid(e) && e.currency === currency ? [e] : []);
  const first = <T extends { date: string }>(list: T[]) =>
    [...list].sort((a, b) => Number(b.date === focusDate) - Number(a.date === focusDate) || a.date.localeCompare(b.date));

  const cuts = first(spends).flatMap((e): StickerChoice[] => {
    const cut = e.id ? state.cuts[e.id] : undefined;
    const original = photos.find((p) => p.id === cut?.photoId);
    if (!cut || !original) return [];
    return [{
      source: `cut:${e.id}`,
      name: `${e.memo || '오린 영수증'} ${yen(myShareOf(e))}`,
      render: () => (
        <CutSticker photo={original} cut={cut} mode={state.mode} label={e.memo ?? ''} amount={yen(myShareOf(e))} about={about(myShareOf(e))} />
      ),
    }];
  });

  const dates = first([...new Set(spends.map((e) => e.date))].filter((d) => days.includes(d)).map((date) => ({ date })));
  const daily = dates.map(({ date }): StickerChoice => {
    const list = spends.filter((e) => e.date === date && myShareOf(e) !== 0);
    const total = spentOf(daySummary(state.events, currency, date).today);
    const title = dayText(state.dayNames, days, date);
    return {
      source: `day:${date}`,
      name: `${days.indexOf(date) + 1}일차 하루 영수증`,
      render: () => (
        <DaySticker
          title={title}
          rows={list.slice(0, MAX_ROWS).map((e) => [e.memo || '지출', yen(myShareOf(e))] as const)}
          more={Math.max(0, list.length - MAX_ROWS)}
          total={yen(total)}
          about={about(total)}
        />
      ),
    };
  });

  return [...daily, ...cuts];
}
