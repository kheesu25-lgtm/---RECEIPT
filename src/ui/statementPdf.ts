// 총 경비 명세서를 글자가 살아 있는 PDF로 만든다(웹). 글꼴(TrueType)에서 쓴 글자만 뽑아 PDF에 넣고,
// 글자 → 유니코드 표(ToUnicode)를 달아 PDF 안에서 선택·검색·복사가 된다.
import type { Statement } from '../domain/statement.ts';

/** TrueType 글꼴 읽기와 쓴 글자만 남기기. */
export class TrueType {
  readonly upm: number;
  private readonly view: DataView;
  private readonly tables = new Map<string, { offset: number; length: number }>();
  private readonly numGlyphs: number;
  private readonly numHMetrics: number;
  private readonly longLoca: boolean;
  private readonly cmap: { format: number; offset: number } | null = null;
  /** 쓴 글자 번호 → 유니코드 */
  readonly used = new Map<number, number>();

  readonly data: Uint8Array;

  constructor(data: Uint8Array) {
    this.data = data;
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const count = this.view.getUint16(4);
    for (let i = 0; i < count; i++) {
      const at = 12 + i * 16;
      const tag = String.fromCharCode(data[at], data[at + 1], data[at + 2], data[at + 3]);
      this.tables.set(tag, { offset: this.view.getUint32(at + 8), length: this.view.getUint32(at + 12) });
    }
    const head = this.table('head'), maxp = this.table('maxp'), hhea = this.table('hhea');
    this.upm = this.view.getUint16(head + 18);
    this.longLoca = this.view.getInt16(head + 50) === 1;
    this.numGlyphs = this.view.getUint16(maxp + 4);
    this.numHMetrics = this.view.getUint16(hhea + 34);
    const cmap = this.table('cmap');
    const records = this.view.getUint16(cmap + 2);
    let best: { format: number; offset: number; rank: number } | null = null;
    for (let i = 0; i < records; i++) {
      const platform = this.view.getUint16(cmap + 4 + i * 8), encoding = this.view.getUint16(cmap + 6 + i * 8);
      const offset = cmap + this.view.getUint32(cmap + 8 + i * 8);
      const format = this.view.getUint16(offset);
      const rank = platform === 3 && encoding === 10 && format === 12 ? 3 : platform === 3 && encoding === 1 && format === 4 ? 2 : platform === 0 && (format === 12 || format === 4) ? 1 : 0;
      if (rank > 0 && (!best || rank > best.rank)) best = { format, offset, rank };
    }
    if (best) this.cmap = { format: best.format, offset: best.offset };
  }

  private table(tag: string): number {
    const t = this.tables.get(tag);
    if (!t) throw new Error(`글꼴에 ${tag} 표가 없습니다`);
    return t.offset;
  }

  /** 글자(유니코드)의 글자 번호. 없으면 0. */
  glyphOf(code: number): number {
    if (!this.cmap) return 0;
    const v = this.view, o = this.cmap.offset;
    if (this.cmap.format === 12) {
      const groups = v.getUint32(o + 12);
      let lo = 0, hi = groups - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1, at = o + 16 + mid * 12;
        const start = v.getUint32(at), end = v.getUint32(at + 4);
        if (code < start) hi = mid - 1;
        else if (code > end) lo = mid + 1;
        else return v.getUint32(at + 8) + (code - start);
      }
      return 0;
    }
    if (code > 0xffff) return 0;
    const segs = v.getUint16(o + 6) / 2;
    for (let i = 0; i < segs; i++) {
      const end = v.getUint16(o + 14 + i * 2);
      if (code > end) continue;
      const start = v.getUint16(o + 16 + segs * 2 + i * 2);
      if (code < start) return 0;
      const delta = v.getInt16(o + 16 + segs * 4 + i * 2);
      const rangeAt = o + 16 + segs * 6 + i * 2, range = v.getUint16(rangeAt);
      if (range === 0) return (code + delta) & 0xffff;
      const glyph = v.getUint16(rangeAt + range + (code - start) * 2);
      return glyph === 0 ? 0 : (glyph + delta) & 0xffff;
    }
    return 0;
  }

  /** 글자 번호의 가로 폭(1000분율). */
  advance(glyph: number): number {
    const hmtx = this.table('hmtx');
    const index = Math.min(glyph, this.numHMetrics - 1);
    return Math.round((this.view.getUint16(hmtx + index * 4) * 1000) / this.upm);
  }

  private glyphRange(glyph: number): [number, number] {
    const loca = this.table('loca'), v = this.view;
    return this.longLoca
      ? [v.getUint32(loca + glyph * 4), v.getUint32(loca + glyph * 4 + 4)]
      : [v.getUint16(loca + glyph * 2) * 2, v.getUint16(loca + glyph * 2 + 2) * 2];
  }

  /** 쓴 글자만 담은 글꼴 파일. 글자 번호는 그대로 두고 안 쓴 글자의 그림만 비운다. */
  subset(): Uint8Array {
    const keep = new Set<number>([0, ...this.used.keys()]);
    const glyf = this.table('glyf');
    const stack = [...keep];
    while (stack.length > 0) {
      const [from, to] = this.glyphRange(stack.pop()!);
      if (to - from < 10 || this.view.getInt16(glyf + from) >= 0) continue;
      // 합친 글자: 부품 글자도 남긴다.
      let at = glyf + from + 10;
      for (;;) {
        const flags = this.view.getUint16(at), part = this.view.getUint16(at + 2);
        if (!keep.has(part)) { keep.add(part); stack.push(part); }
        at += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
        if (!(flags & 0x20)) break;
      }
    }
    const shapes: Uint8Array[] = [];
    const offsets = new Uint32Array(this.numGlyphs + 1);
    let size = 0;
    for (let g = 0; g < this.numGlyphs; g++) {
      offsets[g] = size;
      if (!keep.has(g)) continue;
      const [from, to] = this.glyphRange(g);
      const bytes = this.data.subarray(glyf + from, glyf + to);
      const padded = new Uint8Array((bytes.length + 3) & ~3);
      padded.set(bytes);
      shapes.push(padded);
      size += padded.length;
    }
    offsets[this.numGlyphs] = size;
    const glyfOut = concat(shapes);
    const locaOut = new Uint8Array(offsets.length * 4);
    offsets.forEach((value, i) => new DataView(locaOut.buffer).setUint32(i * 4, value));

    const copy = (tag: string) => {
      const t = this.tables.get(tag);
      return t ? this.data.slice(t.offset, t.offset + t.length) : null;
    };
    const head = copy('head')!;
    new DataView(head.buffer).setUint32(8, 0);
    new DataView(head.buffer).setInt16(50, 1);
    const parts: [string, Uint8Array][] = [['head', head], ['hhea', copy('hhea')!], ['maxp', copy('maxp')!], ['hmtx', copy('hmtx')!], ['loca', locaOut], ['glyf', glyfOut]];
    for (const tag of ['cvt ', 'fpgm', 'prep']) {
      const bytes = copy(tag);
      if (bytes) parts.push([tag, bytes]);
    }
    parts.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const header = 12 + parts.length * 16;
    let total = header;
    for (const [, bytes] of parts) total += (bytes.length + 3) & ~3;
    const out = new Uint8Array(total);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, 0x00010000);
    dv.setUint16(4, parts.length);
    let search = 1, log = 0;
    while (search * 2 <= parts.length) { search *= 2; log++; }
    dv.setUint16(6, search * 16);
    dv.setUint16(8, log);
    dv.setUint16(10, parts.length * 16 - search * 16);
    let at = header;
    parts.forEach(([tag, bytes], i) => {
      const entry = 12 + i * 16;
      for (let c = 0; c < 4; c++) out[entry + c] = tag.charCodeAt(c);
      let sum = 0;
      const padded = new Uint8Array((bytes.length + 3) & ~3);
      padded.set(bytes);
      const pv = new DataView(padded.buffer);
      for (let p = 0; p < padded.length; p += 4) sum = (sum + pv.getUint32(p)) >>> 0;
      dv.setUint32(entry + 4, sum);
      dv.setUint32(entry + 8, at);
      dv.setUint32(entry + 12, bytes.length);
      out.set(padded, at);
      at += padded.length;
    });
    return out;
  }
}

function concat(chunks: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream('deflate');
  const writer = stream.writable.getWriter();
  void writer.write(bytes as BufferSource);
  void writer.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

// 글꼴에 없는 글자는 비슷한 글자로 바꾼다.
const SUBSTITUTE: Record<string, string> = { '−': '-', '₩': 'W', '→': '->', '…': '...', '★': '*', '☆': '*', '¥': 'Y', '·': '.' };

const hex2 = (n: number) => n.toString(16).padStart(4, '0');

/** 글꼴 하나로 글자를 PDF 글자 번호 줄로 바꾸고 폭을 잰다. */
class Face {
  readonly font: TrueType;
  constructor(font: TrueType) {
    this.font = font;
  }
  private fix(text: string): string {
    let out = '';
    for (const ch of text) {
      out += this.font.glyphOf(ch.codePointAt(0)!) !== 0 || ch === ' ' || !SUBSTITUTE[ch] ? ch : SUBSTITUTE[ch];
    }
    return out;
  }
  private glyphs(text: string): { glyph: number; code: number }[] {
    return [...this.fix(text)].map((ch) => {
      const code = ch.codePointAt(0)!;
      return { glyph: this.font.glyphOf(code), code };
    });
  }
  width(text: string, size: number): number {
    return this.glyphs(text).reduce((sum, g) => sum + this.font.advance(g.glyph), 0) * size / 1000;
  }
  /** PDF 글자 줄(16진수). 쓴 글자를 기록한다. */
  encode(text: string): string {
    return this.glyphs(text).map(({ glyph, code }) => {
      if (code <= 0xffff) this.font.used.set(glyph, code);
      return hex2(glyph);
    }).join('');
  }
  fit(text: string, size: number, max: number): string {
    if (this.width(text, size) <= max) return text;
    let t = [...text];
    while (t.length > 1 && this.width(`${t.join('')}…`, size) > max) t = t.slice(0, -1);
    return `${t.join('')}…`;
  }
}

const rgb = (color: string) => {
  const n = parseInt(color.slice(1), 16);
  return `${((n >> 16) & 255) / 255} ${((n >> 8) & 255) / 255} ${(n & 255) / 255}`;
};

const W = 842, H = 595, M = 34;
const PAPER = '#fbfaf5', INK = '#1f1f1f', SOFT = '#6b675e', ACCENT = '#c8553d', STRIPE = '#f1eee5', LINE = '#ddd8ca', SUM = '#e8e3d3';

/** 명세서를 PDF 파일로 만든다. regular·bold는 한글이 들어 있는 TrueType 글꼴 파일. */
export async function buildStatementPdf(statement: Statement, regular: Uint8Array, bold: Uint8Array): Promise<Uint8Array> {
  const faces = { r: new Face(new TrueType(regular)), b: new Face(new TrueType(bold)) };
  const pages: string[][] = [];
  let ops: string[] = [];
  let y = 0;
  const flip = (top: number) => H - top;
  const rect = (x: number, top: number, w: number, h: number, color: string) => {
    ops.push(`${rgb(color)} rg ${x} ${flip(top + h)} ${w} ${h} re f`);
  };
  const line = (x1: number, x2: number, top: number, color: string) => {
    ops.push(`${rgb(color)} RG 0.5 w ${x1} ${flip(top)} m ${x2} ${flip(top)} l S`);
  };
  /** middle: 글줄 세로 가운데의 위치(위에서부터). */
  const text = (value: string, x: number, middle: number, size: number, color: string, face: 'r' | 'b' = 'r', align: 'left' | 'right' = 'left') => {
    if (value === '') return;
    const f = faces[face];
    const left = align === 'right' ? x - f.width(value, size) : x;
    ops.push(`BT /${face === 'r' ? 'F1' : 'F2'} ${size} Tf ${rgb(color)} rg ${left} ${flip(middle + size * 0.33)} Td <${f.encode(value)}> Tj ET`);
  };
  const fresh = () => {
    ops = [];
    pages.push(ops);
    rect(0, 0, W, H, PAPER);
    rect(0, 0, W, 2, ACCENT);
    y = M;
  };
  const need = (h: number) => { if (y + h > H - M) fresh(); };
  const num = (n: number) => n.toLocaleString('ko-KR');
  const show = (cell: string | number) => (typeof cell === 'number' ? num(cell) : String(cell ?? ''));
  fresh();

  rect(M, y, W - M * 2, 44, INK);
  text(`${statement.title} · 총 경비 명세서`, M + 14, y + 22, 17, '#ffffff', 'b');
  text('R E C E I P T   C U T', W - M - 14, y + 22, 7.5, '#cfc9b8', 'r', 'right');
  y += 44 + 18;

  const sheets = [...statement.sheets]
    .sort((a, b) => (a.name === '요약' ? -1 : b.name === '요약' ? 1 : 0))
    .filter((s) => s.rows.length > 1 && !(s.name === '면세 영수증' && s.rows.length === 2));
  for (const sheet of sheets) {
    const [head, ...body] = sheet.rows;
    const avail = W - M * 2;
    let fs = 8.5;
    const natural = (size: number) => head.map((_, c) => Math.min(Math.max(...sheet.rows.map((r) => faces[r === head ? 'b' : 'r'].width(show(r[c]), size))) + 7, 260));
    let cols = natural(fs);
    while (cols.reduce((a, b) => a + b, 0) > avail && fs > 6.5) { fs -= 0.25; cols = natural(fs); }
    const total = cols.reduce((a, b) => a + b, 0);
    const widths = cols.map((w) => (total > avail ? (w * avail) / total : w));
    const tableW = widths.reduce((a, b) => a + b, 0);
    const lineH = fs + 7;
    const row = (cells: (string | number)[], kind: 'head' | 'even' | 'odd' | 'sum') => {
      need(lineH);
      const isHead = kind === 'head', strong = isHead || kind === 'sum';
      rect(M, y, tableW, lineH, isHead ? INK : kind === 'sum' ? SUM : kind === 'odd' ? STRIPE : PAPER);
      line(M, M + tableW, y + lineH, LINE);
      let x = M;
      cells.forEach((cell, c) => {
        const face = strong ? 'b' : 'r';
        const shown = faces[face].fit(show(cell), fs, widths[c] - 7);
        const right = typeof cell === 'number';
        text(shown, right ? x + widths[c] - 3.5 : x + 3.5, y + lineH / 2, fs, isHead ? '#ffffff' : INK, face, right ? 'right' : 'left');
        x += widths[c];
      });
      y += lineH;
    };
    need(fs * 3 + lineH * 3 + 14);
    rect(M, y, 4, 15, ACCENT);
    text(sheet.name, M + 10, y + 7.5, 12, INK, 'b');
    text(`${body.length}줄`, M + 10 + faces.b.width(sheet.name, 12) + 8, y + 8, 7.5, SOFT);
    y += 24;
    row(head, 'head');
    body.forEach((r, i) => {
      const sumRow = r.some((c) => typeof c === 'string' && /합계|소계/.test(c));
      if (y + lineH > H - M) { fresh(); row(head, 'head'); }
      row(r, sumRow ? 'sum' : i % 2 ? 'odd' : 'even');
    });
    y += 20;
  }
  pages.forEach((page, i) => {
    ops = page;
    text('receipt cut · 영수증을 오려 붙이는 여행일지', M, H - M / 2, 7, SOFT);
    text(`${i + 1} / ${pages.length}`, W - M, H - M / 2, 7, SOFT, 'r', 'right');
  });

  // 파일 만들기
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const put = (d: string | Uint8Array) => { const b = typeof d === 'string' ? enc.encode(d) : d; chunks.push(b); size += b.length; };
  const object = (id: number, head: string, stream?: Uint8Array) => {
    offsets[id] = size;
    put(`${id} 0 obj\n${head}`);
    if (stream) { put('\nstream\n'); put(stream); put('\nendstream'); }
    put('\nendobj\n');
  };
  put('%PDF-1.5\n%\xe2\xe3\xcf\xd3\n');
  const n = pages.length;
  // 번호: 1 목록, 2 쪽 모음, 3~6 글꼴(보통), 7~10 글꼴(굵게), 11부터 쪽(쪽 + 내용)
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${n} /Kids [${pages.map((_, i) => `${11 + i * 2} 0 R`).join(' ')}] >>`);
  const fontObjects = async (first: number, face: Face, name: string) => {
    const f = face.font;
    const raw = f.subset();
    const file = await deflate(raw);
    const glyphs = [...f.used.keys()].sort((a, b) => a - b);
    const widths = glyphs.map((g) => `${g} [${f.advance(g)}]`).join(' ');
    const map: string[] = [];
    for (let i = 0; i < glyphs.length; i += 100) {
      const part = glyphs.slice(i, i + 100);
      map.push(`${part.length} beginbfchar\n${part.map((g) => `<${hex2(g)}> <${hex2(f.used.get(g)!)}>`).join('\n')}\nendbfchar`);
    }
    const cmap = `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${map.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
    const base = `AAAAAA+${name}`;
    object(first, `<< /Type /Font /Subtype /Type0 /BaseFont /${base} /Encoding /Identity-H /DescendantFonts [${first + 1} 0 R] /ToUnicode ${first + 3} 0 R >>`);
    object(first + 1, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${base} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${first + 2} 0 R /DW 500 /W [${widths}] /CIDToGIDMap /Identity >>`);
    object(first + 2, `<< /Type /FontDescriptor /FontName /${base} /Flags 5 /FontBBox [-200 -300 1200 1000] /ItalicAngle 0 /Ascent 880 /Descent -120 /CapHeight 700 /StemV 80 /FontFile2 ${first + 4} 0 R >>`);
    object(first + 3, `<< /Length ${enc.encode(cmap).length} >>`, enc.encode(cmap));
    // 글꼴 파일은 번호를 하나 더 쓴다.
    object(first + 4, `<< /Length ${file.length} /Length1 ${raw.length} /Filter /FlateDecode >>`, file);
  };
  // 쪽 내용을 먼저 만들어야 쓴 글자가 정해진다. 번호 11부터 쪽, 글꼴은 그 뒤에 둔다.
  const pageBase = 11, fontBase = pageBase + n * 2;
  const contents = await Promise.all(pages.map((page) => deflate(enc.encode(page.join('\n')))));
  pages.forEach((_, i) => {
    const id = pageBase + i * 2;
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${fontBase} 0 R /F2 ${fontBase + 5} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    object(id + 1, `<< /Length ${contents[i].length} /Filter /FlateDecode >>`, contents[i]);
  });
  await fontObjects(fontBase, faces.r, 'D2Coding');
  await fontObjects(fontBase + 5, faces.b, 'D2CodingBold');
  const count = fontBase + 10;
  // 번호 3~10은 쓰지 않아 빈 칸으로 둔다.
  const xref = size;
  put(`xref\n0 ${count}\n`);
  for (let i = 0; i < count; i++) {
    put(i === 0 ? '0000000000 65535 f \n' : offsets[i] === undefined ? '0000000000 65535 f \n' : `${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  put(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return concat(chunks);
}
