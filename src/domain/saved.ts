import { normalizeHex } from './color.ts';
import { countries } from './countries.ts';
import { isCut, type Cut } from './cut.ts';
import { isLayout, type PhotoLayout } from './layout.ts';
import { isPlan, type Plan } from './plan.ts';
import { isTape, type Tape } from './tape.ts';
import { isDate, type Trip } from './trip.ts';
import type { WalletEvent } from './types.ts';
import { runWallet } from './wallet.ts';

export const modes = ['color', 'mono', 'halftone'] as const;
export const dotCells = [6, 9, 13] as const;

export type Mode = (typeof modes)[number];
export type DotCell = (typeof dotCells)[number];

export type SavedState = {
  countryCode: string;
  mode: Mode;
  dotCell: DotCell;
  /** 컬러 모드에서 직접 지정한 색. null이면 기본 색을 쓴다. */
  accentColor: string | null;
  paperColor: string | null;
  /** null이면 종이 밝기에 맞춰 정한다. */
  inkColor: string | null;
  events: WalletEvent[];
  trip: Trip;
  /** 카드 결제를 기록 목록에서 떼어 따로 보여줄지 */
  separateCard: boolean;
  /** 사진 id별 배치. 없는 사진은 처음 배치를 쓴다. */
  photoLayouts: Record<string, PhotoLayout>;
  /** 지출 id별 영수증 조각 */
  cuts: Record<string, Cut>;
  /** 마스킹 테이프 id별 모양과 배치 */
  tapes: Record<string, Tape>;
  plans: Plan[];
};

export const initialState: SavedState = {
  countryCode: 'JP',
  mode: 'color',
  dotCell: 9,
  accentColor: null,
  paperColor: null,
  inkColor: null,
  events: [],
  trip: { startDate: '', endDate: '' },
  separateCard: false,
  photoLayouts: {},
  cuts: {},
  tapes: {},
  plans: [],
};

const VERSION = 1;

export function serialize(state: SavedState): string {
  return JSON.stringify({ version: VERSION, ...state });
}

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

/** 저장한 글자를 되살린다. 읽을 수 없는 내용이면 null. 설정 값만 이상하면 처음 값을 쓴다. */
export function deserialize(text: string): SavedState | null {
  try {
    const data = JSON.parse(text);
    if (data?.version !== VERSION || !Array.isArray(data.events) || !data.events.every(isEvent)) return null;
    runWallet(data.events); // 금액이 계산 규칙에 맞지 않으면 예외가 난다.
    return {
      countryCode: countries.some((c) => c.code === data.countryCode) ? data.countryCode : initialState.countryCode,
      mode: modes.includes(data.mode) ? data.mode : initialState.mode,
      dotCell: dotCells.includes(data.dotCell) ? data.dotCell : initialState.dotCell,
      accentColor: typeof data.accentColor === 'string' ? normalizeHex(data.accentColor) : null,
      paperColor: typeof data.paperColor === 'string' ? normalizeHex(data.paperColor) : null,
      inkColor: typeof data.inkColor === 'string' ? normalizeHex(data.inkColor) : null,
      // 예전에 저장한 기록에는 id가 없어 붙여 준다.
      events: data.events.map((e: WalletEvent, i: number) => (typeof e.id === 'string' ? e : { ...e, id: `saved-${i}` })),
      trip: {
        startDate: isDate(String(data.trip?.startDate)) ? data.trip.startDate : '',
        endDate: isDate(String(data.trip?.endDate)) ? data.trip.endDate : '',
        ...(typeof data.trip?.label === 'string' && data.trip.label ? { label: data.trip.label } : {}),
      },
      separateCard: data.separateCard === true,
      photoLayouts: Object.fromEntries(
        Object.entries(data.photoLayouts ?? {}).filter((entry): entry is [string, PhotoLayout] => isLayout(entry[1])),
      ),
      cuts: Object.fromEntries(
        Object.entries(data.cuts ?? {}).filter((entry): entry is [string, Cut] => isCut(entry[1])),
      ),
      tapes: Object.fromEntries(
        Object.entries(data.tapes ?? {}).filter((entry): entry is [string, Tape] => isTape(entry[1])),
      ),
      plans: Array.isArray(data.plans) ? data.plans.filter(isPlan) : [],
    };
  } catch {
    return null;
  }
}
