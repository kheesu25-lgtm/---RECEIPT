import { Asset } from "expo-asset";

import type { Statement } from "../domain/statement.ts";
import { buildStatementPdf } from "./statementPdf.ts";

/** 바이트를 파일로 내려받는다. */
export async function exportBytes(name: string, bytes: Uint8Array, mimeType: string, _UTI: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function fontBytes(module: number): Promise<Uint8Array> {
  const asset = Asset.fromModule(module);
  const response = await fetch(asset.localUri ?? asset.uri);
  if (!response.ok) throw new Error("PDF 글꼴을 읽지 못했습니다");
  return new Uint8Array(await response.arrayBuffer());
}

/** 명세서를 글자가 살아 있는 PDF 파일로 만들어 내려받게 한다(인쇄 창을 거치지 않는다). */
export async function exportPdf(name: string, _html: string, statement?: Statement): Promise<void> {
  if (!statement) throw new Error("명세서를 만들지 못했습니다");
  const [regular, bold] = await Promise.all([
    fontBytes(require("../../assets/fonts/D2Coding.ttf")),
    fontBytes(require("../../assets/fonts/D2CodingBold.ttf")),
  ]);
  const pdf = await buildStatementPdf(statement, regular, bold);
  await exportBytes(`${name}.pdf`, pdf, "application/pdf", "com.adobe.pdf");
}
