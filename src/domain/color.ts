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

/** 흰 배경에서 일반 글자가 읽히는 명암 대비(WCAG AA) */
export const AA_CONTRAST = 4.5;

/** 흰 배경 위에 글자나 포인트로 써도 WCAG AA 대비(4.5 이상)를 지키는 색인지. 입력은 `#aabbcc` 형식이다. */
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

/** 흰 배경에서 목표 대비를 지키는 가장 밝은 색. 색상 코드로 바꾼 뒤에도 기준을 지킨다. */
function lightestOnWhite(hue: number, saturation: number, target: number): string {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (contrastRatio(hslToHex(hue, saturation, mid), '#ffffff') >= target) low = mid;
    else high = mid;
  }
  return hslToHex(hue, saturation, low);
}

/** 포인트 색·글씨 색용 색상표. 모든 색이 흰 배경에서 AA 대비를 지키고, 바깥 고리로 갈수록 진하다. */
export function aaColorWheel(): WheelDot[] {
  const dots: WheelDot[] = [{ color: '#111111', x: 0, y: 0 }];
  [5, 9].forEach((target, index) => {
    const ring = index + 1;
    const count = ring * 6;
    for (let i = 0; i < count; i++) {
      const hue = (360 / count) * i;
      const angle = (hue * Math.PI) / 180;
      dots.push({ color: lightestOnWhite(hue, 0.78, target), x: Math.sin(angle) * ring, y: -Math.cos(angle) * ring });
    }
  });
  return dots;
}

/** 포인트 색·글씨 색용 회색 (모두 AA 이상) */
export const aaGrays = ['#767676', '#444444', '#111111'];

/** 배경색 위에서 더 잘 읽히는 글자색. 입력은 `#aabbcc` 형식이다. */
export function readableInk(background: string): '#000000' | '#ffffff' {
  const l = relativeLuminance(background);
  return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? '#000000' : '#ffffff';
}
