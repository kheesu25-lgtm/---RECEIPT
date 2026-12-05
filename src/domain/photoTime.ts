/** 사진에 적힌 찍은 시각(EXIF, 예: 2026:12:05 14:07:33)을 기기 시각의 밀리초로 바꾼다. 읽을 수 없으면 null. */
export function exifTime(value: unknown): number | null {
  const found = typeof value === 'string' && /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(value);
  if (!found) return null;
  const [year, month, day, hour, minute, second] = found.slice(1).map(Number);
  const time = new Date(year, month - 1, day, hour, minute, second);
  return year > 1970 && time.getMonth() === month - 1 && time.getDate() === day ? time.getTime() : null;
}

/**
 * 갤러리에 적는 사진의 날짜와 시각. 찍은 때를 알면 '2026-12-05 14:07 찍음',
 * 모르면 앱에 넣은 때를 '2026-12-05 14:07 저장'으로 적는다. 사진 id에서 읽는다.
 */
export function photoStamp(id: string): string | null {
  const taken = /-t(\d{12,14})(?=\.|$)/.exec(id)?.[1];
  const added = /^(\d{12,14})-/.exec(id)?.[1];
  const ms = Number(taken ?? added);
  if (!ms) return null;
  const at = new Date(ms);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())} ${taken ? '찍음' : '저장'}`;
}
