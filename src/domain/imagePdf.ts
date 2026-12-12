import { unzlibSync, zlibSync } from 'fflate';

/** 긴 영수증을 위에서부터 잘라 찍은 조각들을 PDF 한 파일로 이어 붙인다. 종이 모양만 남기고 바깥은 잘라 낸다. */

/** PDF 쪽 하나의 가장 긴 변. 대부분의 PDF 앱이 열 수 있는 크기(14400pt)보다 작게 잡는다. */
const MAX_PAGE_HEIGHT = 14000;
/** 쪽 너비(pt). A4 너비. */
const PAGE_WIDTH = 595;
/** 남길 범위. 이어 붙인 전체 그림에서 0~1 비율로 적는다. */
export type Crop = { left: number; right: number; top: number; bottom: number };

type Stored = { width: number; height: number; packed: Uint8Array };

/** 조각을 하나씩 받아 압축해 두고, 마지막에 PDF로 만든다. 조각을 모두 펼쳐 두지 않아 메모리를 아낀다. */
export class ImagePdf {
  private readonly slices: Stored[] = [];

  /** rgba는 조각의 8비트 RGBA 화소(가로 width, 세로 height). 모든 조각의 width는 같아야 한다. */
  add(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): void {
    if (!(width > 0 && height > 0) || rgba.length !== width * height * 4) throw new RangeError('조각 크기가 맞지 않습니다');
    if (this.slices.length && this.slices[0].width !== width) throw new RangeError('조각 너비가 다릅니다');
    const bytes = rgba instanceof Uint8Array ? rgba : new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength);
    this.slices.push({ width, height, packed: zlibSync(bytes, { level: 3 }) });
  }

  get count(): number {
    return this.slices.length;
  }

  /** PDF 파일 내용. crop 바깥은 버린다(처음 값은 전체). 남는 화소가 없으면 던진다. */
  build(crop: Crop = { left: 0, right: 1, top: 0, bottom: 1 }): Uint8Array {
    if (!this.slices.length) throw new Error('저장할 영수증이 비어 있습니다');
    const full = this.slices[0].width;
    const total = this.slices.reduce((sum, s) => sum + s.height, 0);
    const left = Math.max(0, Math.round(crop.left * full));
    const cropWidth = Math.min(full, Math.round(crop.right * full)) - left;
    const topRow = Math.max(0, Math.round(crop.top * total));
    const bottomRow = Math.min(total, Math.round(crop.bottom * total));
    if (cropWidth < 1 || bottomRow <= topRow) throw new Error('저장할 영수증이 비어 있습니다');
    const scale = PAGE_WIDTH / cropWidth;

    // 남길 세로 범위와 겹치는 조각의 줄 범위
    const parts: { index: number; from: number; to: number }[] = [];
    let start = 0;
    this.slices.forEach((s, index) => {
      const from = Math.max(topRow - start, 0);
      const to = Math.min(bottomRow - start, s.height);
      if (to > from) parts.push({ index, from, to });
      start += s.height;
    });

    const enc = new TextEncoder();
    const chunks: Uint8Array[] = [];
    const offsets: number[] = [];
    let size = 0;
    const put = (data: string | Uint8Array) => {
      const bytes = typeof data === 'string' ? enc.encode(data) : data;
      chunks.push(bytes);
      size += bytes.length;
    };
    const object = (id: number, head: string, stream?: Uint8Array) => {
      offsets[id] = size;
      put(`${id} 0 obj\n${head}`);
      if (stream) {
        put('\nstream\n');
        put(stream);
        put('\nendstream');
      }
      put('\nendobj\n');
    };

    // 번호: 1 목록, 2 쪽 모음, 3부터 조각 그림 2개씩(그림, 투명도), 그 뒤에 쪽 2개씩(쪽, 내용)
    const imageBase = 3;
    const pageBase = imageBase + parts.length * 2;
    const heights = parts.map((p) => (p.to - p.from) * scale);
    const pages: { items: number[]; height: number }[] = [];
    heights.forEach((h, i) => {
      const page = pages[pages.length - 1];
      if (page && page.height + h <= MAX_PAGE_HEIGHT) {
        page.items.push(i);
        page.height += h;
      } else {
        pages.push({ items: [i], height: h });
      }
    });

    put('%PDF-1.5\n%\xe2\xe3\xcf\xd3\n');
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageBase + i * 2} 0 R`).join(' ')}] >>`);

    parts.forEach((part, i) => {
      const slice = this.slices[part.index];
      const rows = part.to - part.from;
      const raw = unzlibSync(slice.packed);
      const color = new Uint8Array(cropWidth * rows * 3);
      const alpha = new Uint8Array(cropWidth * rows);
      for (let y = 0; y < rows; y++) {
        const source = ((part.from + y) * slice.width + left) * 4;
        for (let x = 0; x < cropWidth; x++) {
          const at = source + x * 4;
          const out = y * cropWidth + x;
          color[out * 3] = raw[at];
          color[out * 3 + 1] = raw[at + 1];
          color[out * 3 + 2] = raw[at + 2];
          alpha[out] = raw[at + 3];
        }
      }
      const colorZ = zlibSync(color, { level: 3 });
      const alphaZ = zlibSync(alpha, { level: 3 });
      const id = imageBase + i * 2;
      object(id, `<< /Type /XObject /Subtype /Image /Width ${cropWidth} /Height ${rows} /ColorSpace /DeviceRGB /BitsPerComponent 8 /SMask ${id + 1} 0 R /Filter /FlateDecode /Length ${colorZ.length} >>`, colorZ);
      object(id + 1, `<< /Type /XObject /Subtype /Image /Width ${cropWidth} /Height ${rows} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${alphaZ.length} >>`, alphaZ);
    });

    pages.forEach((page, p) => {
      const id = pageBase + p * 2;
      const height = Math.ceil(page.height);
      let top = page.height;
      const draw: string[] = [];
      const names: string[] = [];
      page.items.forEach((i) => {
        top -= heights[i];
        draw.push(`q ${PAGE_WIDTH} 0 0 ${heights[i].toFixed(3)} 0 ${top.toFixed(3)} cm /Im${i} Do Q`);
        names.push(`/Im${i} ${imageBase + i * 2} 0 R`);
      });
      const content = enc.encode(draw.join('\n'));
      object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${height}] /Resources << /XObject << ${names.join(' ')} >> >> /Contents ${id + 1} 0 R >>`);
      object(id + 1, `<< /Length ${content.length} >>`, content);
    });

    const count = pageBase + pages.length * 2;
    const xref = size;
    put(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let i = 1; i < count; i++) put(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    put(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);

    const out = new Uint8Array(size);
    let at = 0;
    for (const chunk of chunks) {
      out.set(chunk, at);
      at += chunk.length;
    }
    return out;
  }
}
