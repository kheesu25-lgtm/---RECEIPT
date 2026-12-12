/** 친구와 나눠 내기. 서버 없이 이름만 등록한 친구와 같이 계산한 지출을 정산한다. */
import { countries, formatMoney, parseAmount, unitProblem } from './countries.ts';
import type { Split, WalletEvent } from './types.ts';

/** 지갑의 주인 */
export const ME = 'me';

export type Member = { id: string; name: string };

type Spend = Extract<WalletEvent, { kind: 'spend' }>;

/** me는 직접 정한 내 이름이다. 정하지 않았으면 '나'다. */
export const nameOf = (members: readonly Member[], id: string, me = '') =>
  id === ME ? me || '나' : (members.find((m) => m.id === id)?.name ?? '알 수 없음');

/** 친구가 낸 지출. 내 지갑에서 현금이 나가지 않는다. */
export const paidByOther = (event: WalletEvent) => event.kind === 'spend' && !!event.split && event.split.payer !== ME;

export const isMember = (value: unknown): value is Member => {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return typeof m.id === 'string' && !!m.id && m.id !== ME && typeof m.name === 'string' && !!m.name;
};

export const isSplit = (value: unknown): value is Split => {
  if (typeof value !== 'object' || value === null) return false;
  const s = value as Record<string, unknown>;
  if (typeof s.payer !== 'string' || !s.payer || typeof s.shares !== 'object' || s.shares === null) return false;
  const weights = Object.values(s.shares);
  return weights.length > 0 && weights.every((w) => typeof w === 'number' && Number.isFinite(w) && w > 0);
};

/** 새 친구 이름을 쓸 수 없는 까닭. 쓸 수 있으면 빈 글자 */
export function nameProblem(members: readonly Member[], name: string, me = ''): string {
  if (!name.trim()) return '이름을 입력하세요';
  if (['나', me, ...members.map((m) => m.name)].includes(name.trim())) return '이미 있는 이름입니다';
  return '';
}

/** 내 이름을 쓸 수 없는 까닭. 비우면 '나'로 돌아간다. */
export const myNameProblem = (members: readonly Member[], name: string) =>
  members.some((m) => m.name === name.trim()) ? '친구와 같은 이름은 쓸 수 없습니다' : '';

/** 지출에 이름이 올라 있는 친구는 지우지 않는다. */
export const isInUse = (events: readonly WalletEvent[], id: string) =>
  events.some((e) => e.kind === 'spend' && !!e.split && (e.split.payer === id || id in e.split.shares));

const scaleOf = (currency: string) => 10 ** (countries.find((c) => c.currency === currency)?.digits ?? 0);

/** 통화의 가장 작은 단위로 센 각자의 몫. 나누어떨어지지 않는 나머지는 낸 사람부터 하나씩 맡는다. */
function unitShares(event: Spend, split: Split): [string, number][] {
  const total = Math.round(Math.abs(event.amount) * scaleOf(event.currency));
  const sign = Math.sign(event.amount);
  const entries = Object.entries(split.shares).sort(([a], [b]) => Number(b === split.payer) - Number(a === split.payer));
  const weight = entries.reduce((sum, [, w]) => sum + w, 0);
  const shares = entries.map(([id, w]): [string, number] => [id, Math.floor((total * w) / weight + 1e-9)]);
  let rest = total - shares.reduce((sum, [, units]) => sum + units, 0);
  for (let i = 0; rest > 0; i++, rest--) shares[i % shares.length][1] += 1;
  return shares.map(([id, units]) => [id, units * sign]);
}

export function sharesOf(event: Spend): Record<string, number> {
  if (!event.split) return {};
  const scale = scaleOf(event.currency);
  return Object.fromEntries(unitShares(event, event.split).map(([id, units]) => [id, units / scale]));
}

/** 그 지출에서 내가 쓴 몫. 나누지 않은 지출은 전부 내 것이다. */
export function myShareOf(event: WalletEvent): number {
  return event.kind === 'spend' && event.split ? (sharesOf(event)[ME] ?? 0) : event.amount;
}

export type Transfer = { from: string; to: string; amount: number };

export type Settlement = {
  currency: string;
  /** 같이 계산한 지출의 합 */
  total: number;
  /** 그 가운데 내 몫 */
  mine: number;
  /** 누가 누구에게 얼마를 주면 끝나는지 */
  transfers: Transfer[];
};

/** 통화별로 나눠 낸 지출을 모아 주고받을 돈을 계산한다. */
export function settleSplits(events: readonly WalletEvent[]): Settlement[] {
  const books = new Map<string, { total: number; mine: number; balance: Map<string, number> }>();
  for (const event of events) {
    if (event.kind !== 'spend' || !event.split) continue;
    const book = books.get(event.currency) ?? { total: 0, mine: 0, balance: new Map<string, number>() };
    books.set(event.currency, book);
    const add = (id: string, units: number) => book.balance.set(id, (book.balance.get(id) ?? 0) + units);
    const units = Math.round(event.amount * scaleOf(event.currency));
    book.total += units;
    // 정산을 마친 지출은 더 주고받을 돈이 없다.
    if (!event.settled) add(event.split.payer, units);
    for (const [id, share] of unitShares(event, event.split)) {
      if (!event.settled) add(id, -share);
      if (id === ME) book.mine += share;
    }
  }
  return [...books].map(([currency, book]) => {
    const scale = scaleOf(currency);
    const side = (sign: 1 | -1) =>
      [...book.balance].filter(([, v]) => v * sign > 0).map(([id, v]) => ({ id, left: v * sign })).sort((a, b) => b.left - a.left);
    const owed = side(1);
    const owing = side(-1);
    const transfers: Transfer[] = [];
    for (let i = 0, j = 0; i < owing.length && j < owed.length;) {
      const units = Math.min(owing[i].left, owed[j].left);
      transfers.push({ from: owing[i].id, to: owed[j].id, amount: units / scale });
      owing[i].left -= units;
      owed[j].left -= units;
      if (!owing[i].left) i++;
      if (!owed[j].left) j++;
    }
    return { currency, total: book.total / scale, mine: book.mine / scale, transfers };
  });
}

/** 그 지출에서 주고받을 돈. 내가 냈으면 받을 돈(친구 몫), 친구가 냈으면 줄 돈(내 몫). 환불은 반대다. 주고받을 것이 없으면 null */
export function settleInfo(event: WalletEvent): { direction: 'receive' | 'pay'; amount: number } | null {
  if (event.kind !== 'spend' || !event.split) return null;
  const mine = Math.abs(myShareOf(event));
  // 환불(음수)은 돈이 거꾸로 오가서, 내가 돌려받았으면 친구 몫을 내가 주고, 친구가 돌려받았으면 내 몫을 받는다.
  const refund = event.amount < 0;
  if (event.split.payer === ME) {
    const others = Math.abs(event.amount) - mine;
    return others > 0 ? { direction: refund ? 'pay' : 'receive', amount: Math.round(others * 1000) / 1000 } : null;
  }
  return mine > 0 ? { direction: refund ? 'receive' : 'pay', amount: mine } : null;
}

/** 영수증 줄 아래에 적는 말 */
export function splitNote(members: readonly Member[], event: WalletEvent, me = ''): string | null {
  if (event.kind !== 'spend' || !event.split) return null;
  const among = Object.keys(event.split.shares).map((id) => nameOf(members, id, me));
  return `${nameOf(members, event.split.payer, me)} 결제 · ${among.join(', ')} 나눔`;
}

/** 화면에서 고르는 중인 나누기. fixed가 null이면 똑같이 나눈다. */
export type SplitDraft = { payer: string; among: string[]; fixed: Record<string, string> | null };

export function draftOf(members: readonly Member[], event?: Spend): SplitDraft {
  const split = event?.split;
  if (!event || !split) return { payer: ME, among: [ME, ...members.map((m) => m.id)], fixed: null };
  const weights = Object.values(split.shares);
  const equal = weights.every((w) => w === weights[0]);
  return {
    payer: split.payer,
    among: Object.keys(split.shares),
    fixed: equal ? null : Object.fromEntries(Object.entries(sharesOf(event)).map(([id, v]) => [id, String(v)])),
  };
}

/** 고른 대로 나누기를 만든다. 나 혼자 내고 나 혼자 쓴 것은 나누기가 없다. */
export function buildSplit(draft: SplitDraft, amount: number, currency: string): { split?: Split } | { error: string } {
  if (!draft.among.length) return { error: '나눠 낼 사람을 고르세요' };
  const shares: Record<string, number> = {};
  if (draft.fixed) {
    const scale = scaleOf(currency);
    let sum = 0;
    for (const id of draft.among) {
      const text = (draft.fixed[id] ?? '').trim();
      if (!text || text === '0') continue;
      const value = parseAmount(text, currency);
      if (value === null || Math.sign(value) !== Math.sign(amount)) return { error: unitProblem(text, currency) ?? '각자의 금액을 확인하세요' };
      sum += Math.round(value * scale);
      shares[id] = Math.abs(value);
    }
    if (sum !== Math.round(amount * scale)) {
      return { error: `나눈 금액의 합이 ${formatMoney(amount, currency)}이어야 합니다\n(지금 ${formatMoney(sum / scale, currency)})` };
    }
  } else {
    for (const id of draft.among) shares[id] = 1;
  }
  const alone = draft.payer === ME && Object.keys(shares).join() === ME;
  return { split: alone ? undefined : { payer: draft.payer, shares } };
}
