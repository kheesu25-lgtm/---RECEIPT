import type { Cut } from './cut.ts';
import type { WalletEvent } from './types.ts';

export type Receipt = { event: Extract<WalletEvent, { kind: 'spend' }> & { id: string }; cut: Cut };

/** 아직 정리하지 않은 영수증 가운데 원본 사진이 남은 것. 불러온 순서를 지킨다. */
export const pendingOf = (inbox: readonly string[], photoIds: readonly string[]) =>
  inbox.filter((id) => photoIds.includes(id));

/** 사진에서 오려 낸 지출만 날짜와 시각 순으로 모은다. 원본 사진이 없는 것은 뺀다. 시각이 없으면 그날의 뒤에 둔다. */
export function receiptsOf(events: readonly WalletEvent[], cuts: Record<string, Cut>, photoIds: readonly string[]): Receipt[] {
  const found = events.flatMap((event) => {
    if (event.kind !== 'spend' || !event.id) return [];
    const cut = cuts[event.id];
    return cut && photoIds.includes(cut.photoId) ? [{ event: event as Receipt['event'], cut }] : [];
  });
  const key = ({ event }: Receipt) => `${event.date} ${event.time || '99:99'}`;
  return found.sort((a, b) => key(a).localeCompare(key(b)));
}
