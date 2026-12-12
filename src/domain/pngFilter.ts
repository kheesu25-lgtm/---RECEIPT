import { decode, encode, type DecodedPng } from 'fast-png';

import { toGrayscale, toHalftone } from './imageFilter.ts';

/** 해석한 PNG를 8비트 RGBA 배열로 맞춘다. */
export function toRgba({ width, height, data, channels, depth, palette }: DecodedPng): Uint8ClampedArray {
  if (depth !== 8 && depth !== 16) throw new RangeError('지원하지 않는 이미지 형식입니다');
  // 폰에서 찍은 큰 그림은 대부분 8비트 RGBA(또는 RGB)라, 화소마다 배열을 만들지 않고 바로 옮긴다.
  if (depth === 8 && !palette && channels === 4) return new Uint8ClampedArray(data.buffer, data.byteOffset, width * height * 4);
  if (depth === 8 && !palette && channels === 3) {
    const rgb = new Uint8ClampedArray(width * height * 4);
    for (let i = 0, from = 0, to = 0; i < width * height; i++, from += 3, to += 4) {
      rgb[to] = data[from];
      rgb[to + 1] = data[from + 1];
      rgb[to + 2] = data[from + 2];
      rgb[to + 3] = 255;
    }
    return rgb;
  }
  const shift = depth === 16 ? 8 : 0;
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const at = i * channels;
    let pixel: number[];
    if (palette) {
      const [r, g, b, a = 255] = palette[data[at]];
      pixel = [r, g, b, a];
    } else if (channels >= 3) {
      pixel = [data[at] >> shift, data[at + 1] >> shift, data[at + 2] >> shift, channels === 4 ? data[at + 3] >> shift : 255];
    } else {
      const gray = data[at] >> shift;
      pixel = [gray, gray, gray, channels === 2 ? data[at + 1] >> shift : 255];
    }
    out.set(pixel, i * 4);
  }
  return out;
}

/** PNG 파일 내용을 흑백 또는 하프톤으로 바꾼 PNG를 만든다. 휴대폰에서 사진 변환에 쓴다. */
export function filterPng(bytes: Uint8Array, mode: 'mono' | 'halftone', cell: number): Uint8Array {
  const png = decode(bytes);
  const { width, height } = png;
  const source = toRgba(png);
  const data = mode === 'mono' ? toGrayscale(source) : toHalftone(source, width, height, cell);
  return encode({ width, height, data, channels: 4, depth: 8 });
}
