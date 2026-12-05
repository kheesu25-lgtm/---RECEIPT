/**
 * 앱에 넣은 D2Coding에 없는 글자를 폭이 같은 비슷한 글자로 바꿔 그린다.
 * 없는 글자는 기기의 다른 글꼴로 그려져 이모티콘의 모양과 간격이 흐트러진다. 저장한 글자는 바꾸지 않는다.
 */
const SUBSTITUTE: Record<string, string> = {
  // 넓은 글자는 넓은 글자로
  '・': 'ㆍ',
  'ヽ': '＼',
  'ヾ': '〃',
  // 위에 붙는 작은 동그라미는 위치가 맞는 글자로 (폭은 좁아진다)
  '゜': '°',
  // 좁은(반각) 글자는 좁은 글자로
  '･': '·',
  'ﾟ': '°',
  '｡': '°',
  '､': ',',
  // 반각 ﾉ는 빗금보다 전각 ノ가 모양이 가깝다.
  'ﾉ': 'ノ',
};

const MISSING = new RegExp(`[${Object.keys(SUBSTITUTE).join('')}]`, 'g');

export const printable = (text: string) => text.replace(MISSING, (ch) => SUBSTITUTE[ch]);
