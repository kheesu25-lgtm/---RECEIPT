import { defaultLayout } from './layout.ts';
import { initialState, type SavedState, type ShelvedTrip, type TripRecord } from './saved.ts';
import { spentOf, tripDays } from './trip.ts';
import { runWallet } from './wallet.ts';

/** 지금 펼친 여행의 기록만 떼어 낸다. */
export function recordOf(state: TripRecord): TripRecord {
  const { events, trip, dayNames, separateCard, photoLayouts, cuts, receiptPhotos, receiptPages, visitPoints, inbox, inboxFrames, tapes, plans, stamps, members, myName, packing, memories } = state;
  return { events, trip, dayNames, separateCard, photoLayouts, cuts, receiptPhotos, receiptPages, visitPoints, inbox, inboxFrames, tapes, plans, stamps, members, myName, packing, memories };
}

const blank = recordOf(initialState);

export const photoIdsOf = (record: TripRecord) =>
  [
    ...Object.keys(record.photoLayouts), ...Object.values(record.cuts).flatMap((cut) => cut.totalPhotoId ? [cut.photoId, cut.totalPhotoId] : [cut.photoId]),
    ...Object.values(record.receiptPhotos).flat(), ...record.inbox,
  ];

/** 지금 여행의 사진. 사진은 한곳에 저장하므로, 보관한 여행이 가져간 것을 뺀다. */
export function tripPhotoIds(state: SavedState, allIds: readonly string[]): string[] {
  const kept = new Set(state.shelf.flatMap(photoIdsOf));
  const active = new Set(photoIdsOf(state));
  // 복원 중 앱이 닫히면 아직 여행에 연결되지 않은 사진이 남을 수 있다.
  return allIds.filter((id) => !kept.has(id) && (!/^\d+-restore-/.test(id) || active.has(id)));
}

/** 아무것도 적거나 넣지 않은 여행 */
export function isBlank(record: TripRecord, photoCount: number): boolean {
  const { trip } = record;
  return photoCount === 0 && !trip.title && !trip.region && !trip.startDate && !trip.endDate &&
    record.events.length === 0 && record.plans.length === 0 && record.members.length === 0 && record.packing.length === 0 && record.memories.length === 0 && !trip.review && !trip.rating && !trip.barcodeText &&
    [record.dayNames, record.cuts, record.tapes, record.stamps].every((map) => Object.keys(map).length === 0);
}

/** 지금 여행을 보관한 목록. 빈 여행은 남기지 않는다. */
export function putAway(state: SavedState, allIds: readonly string[]): ShelvedTrip[] {
  const own = tripPhotoIds(state, allIds);
  const record = recordOf(state);
  if (isBlank(record, own.length)) return state.shelf;
  // 배치를 적지 않은 사진도 이 여행의 것으로 남게 처음 배치를 적어 둔다.
  const archived = new Set(Object.values(record.receiptPhotos).flat());
  const unplaced = own.filter((id) => !record.photoLayouts[id] && !archived.has(id));
  const photoLayouts = { ...record.photoLayouts, ...Object.fromEntries(unplaced.map((id) => [id, { ...defaultLayout }])) };
  return [...state.shelf, { ...record, photoLayouts, id: state.tripId }];
}

/** 지금 여행으로 등록한 여행이 남아 있는지. 비어 있어 목록에 없는 여행은 치지 않는다. */
function hasCurrent(state: SavedState, allIds: readonly string[]): boolean {
  if (state.currentId === state.tripId) return !isBlank(recordOf(state), tripPhotoIds(state, allIds).length);
  return state.shelf.some((t) => t.id === state.currentId);
}

/** 새 여행을 펼친다. 펼친 여행이 비어 있으면 그대로 쓴다. 등록한 지금 여행이 없으면 새 여행을 등록한다. */
export function startTrip(state: SavedState, allIds: readonly string[], newId: string): Partial<SavedState> {
  const reuse = isBlank(recordOf(state), tripPhotoIds(state, allIds).length);
  const target = reuse ? state.tripId : newId;
  const registered = hasCurrent(state, allIds) || state.currentId === target ? {} : { currentId: target };
  return reuse ? registered : { ...blank, tripId: newId, shelf: putAway(state, allIds), ...registered };
}

/** 앱을 열 때 바로 갈 고정한 여행. 고정하지 않았거나 없어졌으면 null. */
export function pinnedTrip(state: SavedState): string | null {
  const { pinnedId } = state;
  return pinnedId && (pinnedId === state.tripId || state.shelf.some((t) => t.id === pinnedId)) ? pinnedId : null;
}

/** 보관한 여행을 펼치고 펼쳐 둔 여행은 보관한다. 지금 여행 등록은 바뀌지 않는다. */
export function openTrip(state: SavedState, id: string, allIds: readonly string[]): Partial<SavedState> {
  const found = state.shelf.find((t) => t.id === id);
  if (!found) return {};
  return { ...recordOf(found), tripId: id, shelf: putAway(state, allIds).filter((t) => t.id !== id) };
}

/**
 * 여행을 지우는 변경과, 함께 지워야 할 사진.
 * 사진을 남기면 지금 여행의 것으로 보이므로 먼저 지운 뒤에 변경을 적용한다.
 * 펼쳐 둔 여행을 지우면 등록한 지금 여행을 펼치고, 없으면 newId의 빈 여행을 둔다.
 */
export function dropTrip(
  state: SavedState, id: string, allIds: readonly string[], newId: string,
): { change: Partial<SavedState>; photoIds: string[] } {
  const pinnedId = state.pinnedId === id ? null : state.pinnedId;
  const currentId = state.currentId === id ? null : state.currentId;
  if (id === state.tripId) {
    const next = state.shelf.find((t) => t.id === currentId);
    const opened = next
      ? { ...recordOf(next), tripId: next.id, shelf: state.shelf.filter((t) => t !== next) }
      : { ...blank, tripId: newId };
    return { change: { ...opened, pinnedId, currentId }, photoIds: tripPhotoIds(state, allIds) };
  }
  const found = state.shelf.find((t) => t.id === id);
  if (!found) return { change: {}, photoIds: [] };
  const shelf = state.shelf.filter((t) => t.id !== id);
  const kept = new Set([state, ...shelf].flatMap(photoIdsOf));
  return {
    change: { shelf, pinnedId, currentId },
    photoIds: [...new Set(photoIdsOf(found))].filter((photo) => !kept.has(photo)),
  };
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

/**
 * 앞 화면의 목록. current는 지금 여행으로 등록한 것이고, past는 나머지다.
 * past는 날짜가 늦은 것부터, 날짜가 없는 것은 맨 앞에 둔다.
 */
export function listTrips(state: SavedState, allIds: readonly string[]): { current: TripCard | null; past: TripCard[] } {
  const empty = isBlank(recordOf(state), tripPhotoIds(state, allIds).length);
  const cards = [...(empty ? [] : [cardOf(state.tripId, state)]), ...state.shelf.map((t) => cardOf(t.id, t))];
  const order = (card: TripCard) => card.first || '9999';
  return {
    current: cards.find((card) => card.id === state.currentId) ?? null,
    past: cards.filter((card) => card.id !== state.currentId).sort((a, b) => order(b).localeCompare(order(a))),
  };
}
