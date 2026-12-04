/** 종이 위에 놓인 사진의 상자. 모든 길이는 종이 폭에 대한 비율이고 rotation은 도다. */
export type Box = { x: number; y: number; width: number; height: number; rotation: number };
export type Margins = { top: number; right: number; bottom: number; left: number };

/** 기울이거나 밖으로 붙인 사진까지 이미지에 담기도록 종이 둘레에 필요한 여백 (종이 폭에 대한 비율). */
export function frameMargins(boxes: readonly Box[], paperHeight: number, minimum = 0.06): Margins {
  const margins = { top: minimum, right: minimum, bottom: minimum, left: minimum };
  for (const box of boxes) {
    const angle = (Math.abs(box.rotation) * Math.PI) / 180;
    const halfWidth = (box.width * Math.cos(angle) + box.height * Math.sin(angle)) / 2;
    const halfHeight = (box.width * Math.sin(angle) + box.height * Math.cos(angle)) / 2;
    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    margins.left = Math.max(margins.left, halfWidth - centerX + minimum);
    margins.right = Math.max(margins.right, centerX + halfWidth - 1 + minimum);
    margins.top = Math.max(margins.top, halfHeight - centerY + minimum);
    margins.bottom = Math.max(margins.bottom, centerY + halfHeight - paperHeight + minimum);
  }
  return margins;
}
