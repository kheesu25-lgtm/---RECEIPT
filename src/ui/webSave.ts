// 웹 전용. 휴대폰 브라우저는 공유 메뉴, PC 브라우저는 저장 위치 창을 띄우고, 안 되면 내려받는다.

type SaveFilePicker = (options: {
  suggestedName: string;
  types: { description: string; accept: Record<string, string[]> }[];
}) => Promise<{ createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }> }>;

function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/**
 * 파일을 저장한다. 어디에 저장할지 고르는 창(휴대폰은 공유 메뉴, PC는 저장 위치 창)을 먼저 시도하고,
 * 브라우저가 지원하지 않거나 시간이 지나 막히면 바로 내려받는다. 사용자가 창을 닫으면 아무것도 하지 않는다.
 */
export async function saveBlob(blob: Blob, name: string): Promise<void> {
  const phone = navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  try {
    if (phone) {
      const file = new File([blob], name, { type: blob.type });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } else {
      const picker = (window as unknown as { showSaveFilePicker?: SaveFilePicker }).showSaveFilePicker;
      if (picker) {
        const extension = name.slice(name.lastIndexOf('.'));
        const handle = await picker({ suggestedName: name, types: [{ description: blob.type === 'application/pdf' ? 'PDF' : '이미지', accept: { [blob.type]: [extension] } }] });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return;
      }
    }
  } catch (error) {
    // 사용자가 닫은 경우는 저장하지 않는다.
    if (error instanceof DOMException && error.name === 'AbortError') return;
    // 그 밖(누른 뒤 시간이 지나 막힘 등)에는 아래에서 내려받는다.
  }
  download(blob, name);
}
