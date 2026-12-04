const grayOf = (data: Uint8ClampedArray, i: number) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

/** 하프톤 점 크기를 정할 밝기 (0~255). 투명한 부분은 흰 종이로 본다. */
function luminance(data: Uint8ClampedArray, i: number): number {
  const alpha = data[i + 3] / 255;
  return grayOf(data, i) * alpha + 255 * (1 - alpha);
}

/** 투명도는 원본을 따라 배경을 지운 스티커의 모양이 남게 한다. */
function paint(data: Uint8ClampedArray, i: number, value: number, alpha: number) {
  data[i] = data[i + 1] = data[i + 2] = value;
  data[i + 3] = alpha;
}

/** 원본을 바꾸지 않고 흑백으로 변환한 새 배열을 돌려준다. */
export function toGrayscale(source: Uint8ClampedArray): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(source.length);
  for (let i = 0; i < source.length; i += 4) paint(out, i, grayOf(source, i), source[i + 3]);
  return out;
}

/** 칸마다 평균 어두움에 비례하는 크기의 검은 점을 찍는다. 원본은 바꾸지 않는다. */
export function toHalftone(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  cell: number,
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(source.length);
  for (let top = 0; top < height; top += cell) {
    for (let left = 0; left < width; left += cell) {
      const right = Math.min(left + cell, width);
      const bottom = Math.min(top + cell, height);
      let sum = 0;
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) sum += luminance(source, (y * width + x) * 4);
      }
      const darkness = 1 - sum / ((right - left) * (bottom - top)) / 255;
      // 가장 어두우면 칸의 모서리까지 덮는 반지름
      const radius = Math.sqrt(darkness / 2) * cell;
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const distance = Math.hypot(x + 0.5 - left - cell / 2, y + 0.5 - top - cell / 2);
          const i = (y * width + x) * 4;
          paint(out, i, darkness > 0.01 && distance <= radius ? 17 : 255, source[i + 3]);
        }
      }
    }
  }
  return out;
}
