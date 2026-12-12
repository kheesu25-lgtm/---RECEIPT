import { useEffect, useState } from 'react';

import type { SavedState } from '../domain/saved.ts';

type Undo = { label: string; tripId: string; restore: (current: SavedState) => Partial<SavedState> };

/**
 * 잘못 지웠을 때 잠깐(5초) 보여 주는 되돌리기. 지운 것만 다시 넣어 그 뒤에 한 다른 변경은 그대로 둔다.
 * 다른 여행으로 옮겨 간 뒤에는 되돌리지 않는다.
 */
export function useUndo(tripId: string, update: (change: (current: SavedState) => Partial<SavedState>) => void) {
  const [undo, setUndo] = useState<Undo>();
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(undefined), 5000);
    return () => clearTimeout(timer);
  }, [undo]);
  const offerUndo = (label: string, restore: Undo['restore']) => setUndo({ label, tripId, restore });
  const runUndo = () => {
    if (!undo) return;
    const { tripId: from, restore } = undo;
    setUndo(undefined);
    update((current) => (current.tripId === from ? restore(current) : {}));
  };
  return { undo, offerUndo, runUndo };
}
