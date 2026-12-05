import { defaultLayout } from './layout.ts';
import { initialState, type SavedState, type ShelvedTrip, type TripRecord } from './saved.ts';
import { spentOf, tripDays } from './trip.ts';
import { runWallet } from './wallet.ts';

/** 지금 펼친 여행의 기록만 떼어 낸다. */
export function recordOf(state: TripRecord): TripRecord {
  const { events, trip, dayNames, separateCard, photoLayouts, cuts, tapes, plans, stamps, members } = state;
  return { events, trip, dayNames, separateCard, photoLayouts, cuts, tapes, plans, stamps, members };
}

const blank = recordOf(initialState);

const photoIdsOf = (record: TripRecord) =>
  [...Object.keys(record.photoLayouts), ...Object.values(record.cuts).map((cut) => cut.photoId)];

/** 지금 여행의 사진. 사진은 한곳에 저장하므로, 보관한 여행이 가져간 것을 뺀다. */
export function tripPhotoIds(state: SavedState, allIds: readonly string[]): string[] {
  const kept = new Set(state.shelf.flatMap(photoIdsOf));
  return allIds.filter((id) => !kept.has(id));
}

/** 아무것도 적거나 넣지 않은 여행 */
export function isBlank(record: TripRecord, photoCount: number): boolean {
  const { trip } = record;
  return photoCount === 0 && !trip.title && !trip.startDate && !trip.endDate &&
    record.events.length === 0 && record.plans.length === 0 && record.members.length === 0 &&
    [record.dayNames, record.cuts, record.tapes, record.stamps].every((map) => Object.keys(map).length === 0);
}

/** 지금 여행을 보관한 목록. 빈 여행은 남기지 않는다. */
function putAway(state: SavedState, allIds: readonly string[]): ShelvedTrip[] {
  const own = tripPhotoIds(state, allIds);
  const record = recordOf(state);
  if (isBlank(record, own.length)) return state.shelf;
  // 배치를 적지 않은 사진도 이 여행의 것으로 남게 처음 배치를 적어 둔다.
  const unplaced = own.filter((id) => !record.photoLayouts[id]);
  const photoLayouts = { ...record.photoLayouts, ...Object.fromEntries(unplaced.map((id) => [id, { ...defaultLayout }])) };
  return [...state.shelf, { ...record, photoLayouts, id: state.tripId }];
}

/** 새 여행을 펼친다. 지금 여행이 비어 있으면 그대로 쓴다. */
export function startTrip(state: SavedState, allIds: readonly string[], newId: string): Partial<SavedState> {
  if (isBlank(recordOf(state), tripPhotoIds(state, allIds).length)) return {};
  return { ...blank, tripId: newId, shelf: putAway(state, allIds) };
}

/** 앱을 열 때 바로 갈 고정한 여행. 고정하지 않았거나 없어졌으면 null. */
export function pinnedTrip(state: SavedState): string | null {
  const { pinnedId } = state;
  return pinnedId && (pinnedId === state.tripId || state.shelf.some((t) => t.id === pinnedId)) ? pinnedId : null;
}

/** 보관한 여행을 펼치고 지금 여행은 보관한다. */
export function openTrip(state: SavedState, id: string, allIds: readonly string[]): Partial<SavedState> {
  const found = state.shelf.find((t) => t.id === id);
  if (!found) return {};
  return { ...recordOf(found), tripId: id, shelf: putAway(state, allIds).filter((t) => t.id !== id) };
}

export type TripCard = {
  id: string;
  title: string;
  /** 첫날과 마지막 날. 날짜가 없으면 빈 글자 */
  first: string;
  last: string;
  dayCount: number;
  /** 사전비용을 합친 엔화 지출 */
  yen: number;
  /** 원화로 낸 사전비용 */
  won: number;
};

function cardOf(id: string, record: TripRecord): TripCard {
  const days = tripDays(record.events, record.trip, 'JPY', record.plans.map((p) => p.date));
  const wallets = runWallet(record.events);
  const jpy = wallets.get('JPY');
  return {
    id,
    title: record.trip.title ?? '',
    first: days[0] ?? '',
    last: days.at(-1) ?? '',
    dayCount: days.length,
    yen: jpy ? spentOf(jpy) + jpy.prepaidSpent : 0,
    won: wallets.get('KRW')?.prepaidSpent ?? 0,
  };
}

/** 앞 화면의 목록. 지난 여행은 날짜가 늦은 것부터, 날짜가 없는 것은 맨 앞에 둔다. */
export function listTrips(state: SavedState, allIds: readonly string[]): { current: TripCard | null; past: TripCard[] } {
  const empty = isBlank(recordOf(state), tripPhotoIds(state, allIds).length);
  const order = (card: TripCard) => card.first || '9999';
  return {
    current: empty ? null : cardOf(state.tripId, state),
    past: state.shelf.map((t) => cardOf(t.id, t)).sort((a, b) => order(b).localeCompare(order(a))),
  };
}
