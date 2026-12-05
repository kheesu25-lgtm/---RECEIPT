/** 일정 한 줄. time은 'HH:MM'이고 정하지 않았으면 빈 글자다. */
export type Plan = { id: string; date: string; time: string; title: string; done?: boolean };

/** '9:30', '0930', '21:05'를 'HH:MM'으로 맞춘다. 빈 글자는 그대로, 시각이 아니면 null. */
export function parseTime(text: string): string | null {
  const body = text.trim();
  if (!body) return '';
  const match = /^(\d{1,2}):?(\d{2})$/.exec(body);
  if (!match) return null;
  const [hour, minute] = [Number(match[1]), Number(match[2])];
  return hour < 24 && minute < 60 ? `${String(hour).padStart(2, '0')}:${match[2]}` : null;
}

/** 시각 순서로 늘어놓는다. 시각이 없는 일정은 뒤에 넣은 순서대로 둔다. */
export function sortPlans(plans: readonly Plan[]): Plan[] {
  const key = (p: Plan) => `${p.date} ${p.time || '99:99'}`;
  return [...plans].sort((a, b) => key(a).localeCompare(key(b)));
}

export function isPlan(value: unknown): value is Plan {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Record<string, unknown>;
  return [p.id, p.date, p.time, p.title].every((v) => typeof v === 'string') && p.title !== '' &&
    parseTime(p.time as string) === p.time && (p.done === undefined || typeof p.done === 'boolean');
}
