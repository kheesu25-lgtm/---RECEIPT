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

/** 인쇄 창을 열어 'PDF로 저장'을 고르게 한다. 팝업 차단을 피하려고 보이지 않는 틀 안에서 인쇄한다. */
export async function exportPdf(_name: string, html: string): Promise<void> {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.srcdoc = html;
  await new Promise<void>((resolve, reject) => {
    frame.onload = () => resolve();
    frame.onerror = () => reject(new Error('인쇄 문서를 열지 못했습니다'));
    document.body.appendChild(frame);
  });
  const win = frame.contentWindow;
  if (!win) throw new Error('인쇄 문서를 열지 못했습니다');
  win.onafterprint = () => frame.remove();
  win.focus();
  win.print();
  // 인쇄 창이 닫혔다는 알림을 못 받는 브라우저를 위해 오래 뒤에 정리한다.
  setTimeout(() => frame.remove(), 120_000);
}
