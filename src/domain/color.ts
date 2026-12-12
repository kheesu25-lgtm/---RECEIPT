/** `#abc`, `abc`, `#aabbcc` 같은 색상 코드를 `#aabbcc`로 맞춘다. 색상 코드가 아니면 null. */
export function normalizeHex(text: string): string | null {
  const body = text.trim().replace(/^#/, '').toLowerCase();
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/.test(body)) return null;
  return `#${body.length === 3 ? [...body].map((c) => c + c).join('') : body}`;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 흑백 모드에서 쓰는 같은 밝기의 회색. 입력은 `#aabbcc` 형식이다. */
export function grayHex(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const value = Math.round(0.299 * r + 0.587 * g + 0.114 * b).toString(16).padStart(2, '0');
  return `#${value}${value}${value}`;
}

/** 두 색의 명암 대비 (1~21). */
export function contrastRatio(a: string, b: string): number {
  const [low, high] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** 흰 배경에서 큰 글씨·아이콘이 읽히는 명암 대비(WCAG AA 큰 글씨·UI 기준) */
export const AA_CONTRAST = 3;

/** 흰 배경 위에 포인트 색으로 써도 대비(3 이상)를 지키는 색인지. 입력은 `#aabbcc` 형식이다. */
export function meetsAAOnWhite(color: string): boolean {
  return contrastRatio(color, '#ffffff') >= AA_CONTRAST;
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value = lightness - saturation * Math.min(lightness, 1 - lightness) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

export type WheelDot = { color: string; x: number; y: number };

/** 원형 색상표의 점들. 가운데는 흰색이고 바깥 고리로 갈수록 진해진다. x, y는 중심에서의 칸 수. */
export function colorWheel(): WheelDot[] {
  const dots: WheelDot[] = [{ color: '#ffffff', x: 0, y: 0 }];
  [0.93, 0.74, 0.5, 0.25].forEach((lightness, index) => {
    const ring = index + 1;
    const count = ring * 6;
    for (let i = 0; i < count; i++) {
      const hue = (360 / count) * i;
      const angle = (hue * Math.PI) / 180;
      dots.push({ color: hslToHex(hue, 0.78, lightness), x: Math.sin(angle) * ring, y: -Math.cos(angle) * ring });
    }
  });
  return dots;
}

/** 포인트 색 색상환의 두 고리(가운데는 비움). 귀여운 느낌의 색으로, 모두 흰 배경에서 대비 3:1 이상이다. */
const cuteRings = [
  // 안쪽 고리는 진한 색, 바깥 고리는 밝은 색. 각 고리 안은 맨 위 빨강에서 시계 방향 무지개 순서다.
  ['#d6336c', '#e8506e', '#8b5e3c', '#4c6ef5', '#6c78e8', '#9a6fe0', '#8e44ad'],
  ['#ea6552', '#e2692b', '#d97706', '#b8860b', '#5f9e1f', '#1fa57a', '#2a9d8f', '#1a9aa0', '#1f94c9', '#3b8fe0', '#b565d9', '#e0509f'],
];

/** 포인트 색 색상환의 점들. x, y는 중심에서의 칸 수. */
export function cuteWheel(): WheelDot[] {
  const dots: WheelDot[] = [];
  cuteRings.forEach((colors, index) => {
    const ring = index + 1;
    colors.forEach((color, i) => {
      const angle = (2 * Math.PI * i) / colors.length;
      dots.push({ color, x: Math.sin(angle) * ring, y: -Math.cos(angle) * ring });
    });
  });
  return dots;
}

/** 색상환 아래의 흑백 3가지 (모두 대비 3:1 이상) */
export const cuteGrays = ['#949494', '#595959', '#111111'];

/** 배경색 위에서 더 잘 읽히는 글자색. 입력은 `#aabbcc` 형식이다. */
export function readableInk(background: string): '#000000' | '#ffffff' {
  const l = relativeLuminance(background);
  return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? '#000000' : '#ffffff';
}
