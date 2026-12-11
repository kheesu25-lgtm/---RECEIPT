import type { ReactNode } from 'react';

import { totalNote, wonNote } from '../domain/billed.ts';
import { formatMoney } from '../domain/countries.ts';
import type { SavedState } from '../domain/saved.ts';
import { myShareOf } from '../domain/split.ts';
import { dayText, daySummary, isPrepaid, spentOf } from '../domain/trip.ts';
import { runWallet } from '../domain/wallet.ts';
import type { Photo } from './photoTypes.ts';
import { CutSticker, DaySticker } from './ReceiptSticker.tsx';

const MAX_ROWS = 6;

/** 사진에 스티커로 붙일 수 있는 영수증 하나 */
export type StickerChoice = { source: string; name: string; render: () => ReactNode };

/** 전체 여행 요약, 하루 영수증과 오린 영수증 조각의 목록. */
export function stickerChoices(
  state: SavedState, photos: readonly Photo[], days: readonly string[], currency: string, focusDate: string, scope: 'whole' | 'day' | 'any',
): StickerChoice[] {
  const yen = (value: number) => formatMoney(value, currency);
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
        <CutSticker photo={original} totalPhoto={photos.find((p) => p.id === cut.totalPhotoId)} cut={cut} mode={state.mode} label={e.memo ?? ''} amount={yen(myShareOf(e))} about={wonNote(state.events, e)} />
      ),
    }];
  });

  const spendDates = spends.map((e) => e.date);
  if (scope === 'day') spendDates.push(focusDate);
  const dates = first([...new Set(spendDates)].filter((d) => days.includes(d)).map((date) => ({ date })));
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
          about={totalNote(state.events, currency, total, list)}
        />
      ),
    };
  });
  if (scope === 'day') return [...daily, ...cuts];

  const totals = runWallet(state.events);
  const wallet = totals.get(currency);
  const prepaidYen = wallet?.prepaidSpent ?? 0;
  const rows: [string, string][] = days.slice(0, MAX_ROWS).map((date, index) => [
    `${index + 1}일차`,
    yen(spentOf(daySummary(state.events, currency, date).today)),
  ]);
  if (prepaidYen) rows.push(['사전비용', yen(prepaidYen)]);
  const prepaidWon = totals.get('KRW')?.prepaidSpent ?? 0;
  const whole: StickerChoice = {
    source: 'whole',
    name: '전체 여행 영수증',
    render: () => (
      <DaySticker
        title={state.trip.title || '전체 여행'}
        rows={rows}
        more={Math.max(0, days.length - MAX_ROWS)}
        moreUnit="일"
        total={yen((wallet ? spentOf(wallet) : 0) + prepaidYen)}
        totalLabel="총지출"
        about={prepaidWon ? `사전비용 ${formatMoney(prepaidWon, 'KRW')}` : null}
      />
    ),
  };

  return scope === 'whole' ? [whole] : [...daily, whole, ...cuts];
}
