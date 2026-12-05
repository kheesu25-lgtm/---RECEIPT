/**
 * 글에서 일본어 덩어리를 찾는다. 앱 글꼴(D2Coding)에는 일본 한자 일부와 반각 가타카나가 없어 일본어 글꼴로 그린다.
 * 이모티콘에 낱자로 쓰인 ノ, 益 같은 글자는 모양이 바뀌지 않게, 두 글자 이상 이어진 곳이 있는 글만 일본어로 본다.
 */
// 히라가나, 가타카나(가운뎃점 제외), 반각 가타카나, 々〆, 한자와 호환 한자
const LETTER = '[\\u3041-\\u3096\\u309d\\u309e\\u30a1-\\u30fa\\u30fc\\uff66-\\uff9f\\u3005\\u3006\\u3400-\\u9fff\\uf900-\\ufaff]';
// ドン・キホーテ처럼 가운뎃점으로 이은 이름은 한 덩어리다.
const RUN = new RegExp(`${LETTER}+(?:[\\u30fb\\uff65]${LETTER}+)*`, 'g');

export type Part = { text: string; japanese: boolean };

export function splitJapanese(text: string): Part[] {
  const runs = [...text.matchAll(RUN)];
  if (!runs.some((run) => run[0].length >= 2)) return [{ text, japanese: false }];
  const parts: Part[] = [];
  let end = 0;
  for (const run of runs) {
    if (run.index > end) parts.push({ text: text.slice(end, run.index), japanese: false });
    parts.push({ text: run[0], japanese: true });
    end = run.index + run[0].length;
  }
  if (end < text.length) parts.push({ text: text.slice(end), japanese: false });
  return parts;
}

export const hasJapanese = (text: string) => splitJapanese(text).some((part) => part.japanese);
