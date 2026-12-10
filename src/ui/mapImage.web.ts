/** 지도 그림(PNG data URI)을 PNG 파일로 내려받는다. */
export async function shareMapImage(dataUri: string, name: string): Promise<void> {
  const link = document.createElement('a');
  link.href = dataUri;
  link.download = `${name}.png`;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
