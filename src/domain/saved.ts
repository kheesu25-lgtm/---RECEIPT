import { normalizeHex } from './color.ts';
import { isBarcodeText } from './barcode.ts';
import { countries } from './countries.ts';
import { isCut, isReceiptFrame, type Cut, type ReceiptFrame } from './cut.ts';
import { isEmoticon, isStamp, type Emoticon, type Stamp } from './emoticon.ts';
import { isLayout, type PhotoLayout } from './layout.ts';
import { isPlan, parseTime, type Plan } from './plan.ts';
import { isMember, isSplit, type Member } from './split.ts';
import { isTape, type Tape } from './tape.ts';
import { cleanTopicName, isSpendTopic, MAX_MY_TOPICS } from './topics.ts';
import { MAX_STARS } from './rating.ts';
import { isDate, MAX_REVIEW, type Trip } from './trip.ts';
import type { WalletEvent } from './types.ts';
import { isVisitPoint, type VisitPoint } from './visits.ts';
import { runWallet } from './wallet.ts';

export const modes = ['color', 'mono', 'halftone'] as const;
export const dotCells = [6, 9, 13] as const;

/** 컬러 모드에서 사진에 포인트 색을 입히는 정도: 없음, 은은하게, 강하게 */
export const photoTints = [0, 1, 2] as const;

export type Mode = (typeof modes)[number];
export type DotCell = (typeof dotCells)[number];
export type PhotoTint = (typeof photoTints)[number];

export type SavedState = {
  mode: Mode;
  dotCell: DotCell;
  photoTint: PhotoTint;
  /** 컬러 모드에서 직접 지정한 색. null이면 기본 색을 쓴다. */
  accentColor: string | null;
  paperColor: string | null;
  /** null이면 종이 밝기에 맞춰 정한다. */
  inkColor: string | null;
  /** 지금 펼쳐 둔 여행 */
  tripId: string;
  /** 보관해 둔 다른 여행들 */
  shelf: ShelvedTrip[];
  /** 지금 여행으로 등록한 여행. 열어 보는 여행(tripId)과 따로 두고, 등록할 때만 바뀐다. */
  currentId: string | null;
  /** 고정한 여행. 앱을 열면 목록 대신 이 여행의 메인 페이지로 간다. */
  pinnedId: string | null;
  /** 직접 등록한 이모티콘과 단축어 */
  myEmoticons: Emoticon[];
  /** 직접 적어 둔 지출 항목 이름. 새 지출에서 다시 고를 수 있다. */
  myTopics: string[];
  favorites: string[];
  recent: string[];
} & TripRecord;

/** 여행 한 번의 기록. 테마와 내 이모티콘 같은 설정은 모든 여행이 함께 쓴다. */
export type TripRecord = {
  events: WalletEvent[];
  trip: Trip;
  /** 날짜별로 직접 적은 일자 표기 */
  dayNames: Record<string, string>;
  /** 카드 결제를 기록 목록에서 떼어 따로 보여줄지 */
  separateCard: boolean;
  /** 사진 id별 배치. 없는 사진은 처음 배치를 쓴다. */
  photoLayouts: Record<string, PhotoLayout>;
  /** 지출 id별 영수증 조각 */
  cuts: Record<string, Cut>;
  /** 원본 영수증 사진 id별로 뒷면에 보관한 사진 id. */
  receiptPhotos: Record<string, string[]>;
  /** receiptPhotos 가운데 긴 영수증의 이어진 장. 원본 사진 id별로 찍은 순서대로 둔다. */
  receiptPages: Record<string, string[]>;
  visitPoints: Record<string, VisitPoint>;
  /** 불러오거나 찍어 두고 아직 정리하지 않은 영수증 사진 id. 영수증 본문에는 놓지 않는다. */
  inbox: string[];
  /** 정리 전 사진에서 미리 잡아 둔 영수증 범위 */
  inboxFrames: Record<string, ReceiptFrame>;
  /** 마스킹 테이프 id별 모양과 배치 */
  tapes: Record<string, Tape>;
  plans: Plan[];
  /** 영수증에 붙인 텍스트 이모티콘 */
  stamps: Record<string, Stamp>;
  /** 이름만 등록한 동행 */
  members: Member[];
  /** 나눠 내기에 보이는 내 이름. 여행마다 따로 두고 백업에도 들어간다. 비어 있으면 '나' */
  myName: string;
  /** 사전 설정의 준비물 체크리스트. 적은 순서대로 둔다. */
  packing: PackItem[];
  /** 추억 품목. 경비에는 더하지 않는다. */
  memories: Memory[];
};

/** 추억 품목 한 줄. 예: 라멘 3그릇 */
export type Memory = { id: string; text: string };
export const MAX_MEMORIES = 100;
export const MAX_MEMORY_TEXT = 40;

const isMemory = (value: unknown): value is Memory => {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return typeof m.id === 'string' && !!m.id && typeof m.text === 'string' && !!m.text.trim() && m.text.length <= MAX_MEMORY_TEXT;
};

/** 준비물 한 줄 */
export type PackItem = { id: string; text: string; done: boolean };
export const MAX_PACKING = 100;
export const MAX_PACK_TEXT = 60;

const isPackItem = (value: unknown): value is PackItem => {
  if (typeof value !== 'object' || value === null) return false;
  const i = value as Record<string, unknown>;
  return typeof i.id === 'string' && !!i.id && typeof i.text === 'string' && !!i.text.trim() && i.text.length <= MAX_PACK_TEXT && typeof i.done === 'boolean';
};

export type ShelvedTrip = TripRecord & { id: string };

export const initialState: SavedState = {
  mode: 'color',
  dotCell: 9,
  photoTint: 0,
  accentColor: null,
  paperColor: null,
  inkColor: null,
  tripId: 'first',
  currentId: 'first',
  shelf: [],
  pinnedId: null,
  events: [],
  trip: { startDate: '', endDate: '' },
  dayNames: {},
  separateCard: false,
  photoLayouts: {},
  cuts: {},
  receiptPhotos: {},
  receiptPages: {},
  visitPoints: {},
  inbox: [],
  inboxFrames: {},
  tapes: {},
  plans: [],
  stamps: {},
  members: [],
  packing: [],
  memories: [],
  myName: '',
  myEmoticons: [],
  myTopics: [],
  favorites: [],
  recent: [],
};

const VERSION = 1;

export function serialize(state: SavedState): string {
  return JSON.stringify({ version: VERSION, ...state });
}

const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((t): t is string => typeof t === 'string' && !!t) : [];

function isEvent(value: unknown): value is WalletEvent {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  if (typeof e.date !== 'string' || typeof e.amount !== 'number') return false;
  if (!countries.some((c) => c.currency === e.currency)) return false;
  switch (e.kind) {
    case 'openingCash':
      return true;
    case 'exchange':
    case 'reexchange':
      return typeof e.krw === 'number';
    case 'spend':
      return (e.method === 'cash' || e.method === 'card') &&
        (e.memo === undefined || typeof e.memo === 'string');
    default:
      return false;
  }
}

/** 시각이나 나누기만 이상하면 그 값만 버리고 기록은 살린다. */
function tidy(event: WalletEvent): WalletEvent {
  const next: Record<string, unknown> = { ...event };
  if ('time' in next && !(typeof next.time === 'string' && next.time && parseTime(next.time) === next.time)) delete next.time;
  // 일정과 지출을 연결하던 값은 이제 쓰지 않는다. 지출은 따로 한 줄로 보인다.
  delete next.planId;
  if ('split' in next && !isSplit(next.split)) delete next.split;
  if ('settled' in next && (typeof next.settled !== 'boolean' || !('split' in next))) delete next.settled;
  if ('topic' in next && !(event.kind === 'spend' && isSpendTopic(next.topic))) delete next.topic;
  if ('taxFree' in next && !(event.kind === 'spend' && !event.prepaid && next.taxFree === true)) delete next.taxFree;
  if ('billed' in next &&!(typeof next.billed === 'number' && Number.isInteger(next.billed) && next.billed > 0)) delete next.billed;
  if ('rate' in next && !(typeof next.rate === 'number' && Number.isFinite(next.rate) && next.rate > 0)) delete next.rate;
  if (event.kind === 'spend' && event.gacha !== undefined) {
    const gacha = event.gacha;
    if (!gacha || !Number.isFinite(gacha.unitPrice) || gacha.unitPrice <= 0
      || !Number.isSafeInteger(gacha.count) || gacha.count < 1
      || Math.round(gacha.unitPrice * 1000) * gacha.count !== Math.round(event.amount * 1000)
      || (gacha.result !== undefined && typeof gacha.result !== 'string')
      || (gacha.crane !== undefined && gacha.crane !== true)) delete next.gacha;
  }
  return next as WalletEvent;
}

/** 여행 한 번의 기록을 읽는다. 지출 기록을 믿을 수 없으면 null. */
function readRecord(data: any, inheritedName = ''): TripRecord | null {
  if (!Array.isArray(data?.events) || !data.events.every(isEvent)) return null;
  runWallet(data.events.map(tidy)); // 금액이 계산 규칙에 맞지 않으면 예외가 난다.
  // 예전의 '기간 표기'는 여행 제목으로 옮긴다.
  const title = data.trip?.title ?? data.trip?.label;
  const region = typeof data.trip?.region === 'string' ? data.trip.region.trim() : '';
  return {
    // 예전에 저장한 기록에는 id가 없어 붙여 준다.
    events: data.events.map((e: WalletEvent, i: number) => tidy(typeof e.id === 'string' ? e : { ...e, id: `saved-${i}` })),
    trip: {
      startDate: isDate(String(data.trip?.startDate)) ? data.trip.startDate : '',
      endDate: isDate(String(data.trip?.endDate)) ? data.trip.endDate : '',
      ...(typeof title === 'string' && title ? { title } : {}),
      ...(region ? { region } : {}),
      ...(typeof data.trip?.barcodeText === 'string' && isBarcodeText(data.trip.barcodeText) ? { barcodeText: data.trip.barcodeText } : {}),
      ...(typeof data.trip?.review === 'string' && data.trip.review.trim() ? { review: data.trip.review.trim().slice(0, MAX_REVIEW) } : {}),
      ...(Number.isInteger(data.trip?.rating) && data.trip.rating >= 1 && data.trip.rating <= MAX_STARS ? { rating: data.trip.rating } : {}),
    },
    dayNames: Object.fromEntries(
      Object.entries(data.dayNames ?? {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && !!entry[1]),
    ),
    separateCard: data.separateCard === true,
    photoLayouts: Object.fromEntries(
      Object.entries(data.photoLayouts ?? {}).filter((entry): entry is [string, PhotoLayout] => isLayout(entry[1])),
    ),
    cuts: Object.fromEntries(
      Object.entries(data.cuts ?? {}).filter((entry): entry is [string, Cut] => isCut(entry[1])),
    ),
    receiptPhotos: Object.fromEntries(
      Object.entries(data.receiptPhotos ?? {}).flatMap(([id, value]) => {
        const photos = [...new Set(texts(value))].filter((photo) => photo !== id);
        return photos.length ? [[id, photos]] : [];
      }),
    ),
    receiptPages: Object.fromEntries(
      Object.entries(data.receiptPages ?? {}).flatMap(([id, value]) => {
        const archived = new Set(texts((data.receiptPhotos ?? {})[id]));
        const pages = [...new Set(texts(value))].filter((photo) => photo !== id && archived.has(photo));
        return pages.length ? [[id, pages]] : [];
      }),
    ),
    visitPoints: Object.fromEntries(
      Object.entries(data.visitPoints ?? {}).filter((entry): entry is [string, VisitPoint] => isVisitPoint(entry[1])),
    ),
    tapes: Object.fromEntries(
      Object.entries(data.tapes ?? {}).filter((entry): entry is [string, Tape] => isTape(entry[1])),
    ),
    inbox: texts(data.inbox),
    inboxFrames: Object.fromEntries(
      Object.entries(data.inboxFrames ?? {}).filter((entry): entry is [string, ReceiptFrame] => isReceiptFrame(entry[1])),
    ),
    plans: Array.isArray(data.plans) ? data.plans.filter(isPlan) : [],
    members: Array.isArray(data.members) ? data.members.filter(isMember) : [],
    // 내 이름이 여행마다 따로 저장되기 전의 기록에는 없어, 그때 앱 전체로 쓰던 이름을 이어받는다.
    myName: typeof data.myName === 'string' ? data.myName.trim() : inheritedName,
    packing: Array.isArray(data.packing) ? data.packing.filter(isPackItem).slice(0, MAX_PACKING) : [],
    memories: Array.isArray(data.memories) ? data.memories.filter(isMemory).slice(0, MAX_MEMORIES) : [],
    stamps: Object.fromEntries(
      Object.entries(data.stamps ?? {}).filter((entry): entry is [string, Stamp] => isStamp(entry[1])),
    ),
  };
}

/** 저장한 글자를 되살린다. 읽을 수 없는 내용이면 null. 설정 값만 이상하면 처음 값을 쓴다. */
export function deserialize(text: string): SavedState | null {
  try {
    const data = JSON.parse(text);
    const record = data?.version === VERSION ? readRecord(data) : null;
    if (!record) return null;
    // 보관한 여행 하나라도 읽지 못하면 조용히 버리지 않고 전체를 따로 보관하게 한다.
    const shelf: ShelvedTrip[] = [];
    const oldName = typeof data.myName === 'string' ? data.myName.trim() : '';
    for (const item of data.shelf ?? []) {
      const past = readRecord(item, oldName);
      if (!past || typeof item.id !== 'string') return null;
      shelf.push({ id: item.id, ...past });
    }
    const tripId = typeof data.tripId === 'string' && data.tripId ? data.tripId : initialState.tripId;
    return {
      mode: modes.includes(data.mode) ? data.mode : initialState.mode,
      dotCell: dotCells.includes(data.dotCell) ? data.dotCell : initialState.dotCell,
      photoTint: photoTints.includes(data.photoTint) ? data.photoTint : initialState.photoTint,
      accentColor: typeof data.accentColor === 'string' ? normalizeHex(data.accentColor) : null,
      paperColor: typeof data.paperColor === 'string' ? normalizeHex(data.paperColor) : null,
      inkColor: typeof data.inkColor === 'string' ? normalizeHex(data.inkColor) : null,
      tripId,
      // 등록값이 없던 때의 기록은 그때 펼쳐 둔 여행이 지금 여행이었다.
      currentId: data.currentId === null ? null : typeof data.currentId === 'string' && data.currentId ? data.currentId : tripId,
      shelf,
      pinnedId: typeof data.pinnedId === 'string' && data.pinnedId ? data.pinnedId : null,
      myEmoticons: Array.isArray(data.myEmoticons) ? data.myEmoticons.filter(isEmoticon) : [],
      myTopics: Array.isArray(data.myTopics)
        ? [...new Set<string>((data.myTopics as unknown[]).flatMap((name) => (typeof name === 'string' ? cleanTopicName(name) ?? [] : [])))].slice(0, MAX_MY_TOPICS)
        : [],
      favorites: texts(data.favorites),
      recent: texts(data.recent),
      ...record,
    };
  } catch {
    return null;
  }
}
