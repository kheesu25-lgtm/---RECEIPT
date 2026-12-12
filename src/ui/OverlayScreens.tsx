// 영수증 화면 위를 덮는 전체 화면들(친구·정산, 스티커로 붙이기). App.tsx에서 옮겨 온 화면이다.
import type { ComponentProps, ReactNode } from 'react';

import { setSettledChange, setSplitChange } from '../domain/changes.ts';
import type { SavedState } from '../domain/saved.ts';
import type { Photo } from './photoTypes.ts';
import { FriendsScreen } from './FriendsScreen.tsx';
import { stickerChoices } from './stickerChoices.tsx';
import { StickerScreen } from './StickerScreen.tsx';
import { ThemeContext, type makeTheme } from './theme.ts';

type Theme = ReturnType<typeof makeTheme>;

type FriendsProps = {
  theme: Theme;
  state: SavedState;
  update: (change: (current: SavedState) => Partial<SavedState>) => void;
  newId: () => string;
  onRemoveMember: ComponentProps<typeof FriendsScreen>['onRemove'];
  onClose: () => void;
  /** 되돌리기 알림 */
  overlay: ReactNode;
};

/** 친구와 나눠 낸 돈 정산 화면 */
export function FriendsPage({ theme, state, update, newId, onRemoveMember, onClose, overlay }: FriendsProps) {
  return (
    <ThemeContext.Provider value={theme}>
      <FriendsScreen
        members={state.members}
        myName={state.myName}
        onRename={(myName) => update(() => ({ myName }))}
        events={state.events}
        onAdd={(name) => update((current) => ({ members: [...current.members, { id: `friend-${newId()}`, name }] }))}
        onRemove={onRemoveMember}
        onSplit={(eventId, split) => update((current) => setSplitChange(current, eventId, split))}
        onSettle={(eventId, settled) => update((current) => setSettledChange(current, eventId, settled))}
        onClose={onClose}
      />
      {overlay}
    </ThemeContext.Provider>
  );
}

type StickerProps = {
  theme: Theme;
  state: SavedState;
  photos: readonly Photo[];
  days: string[];
  currency: string;
  suggested: string;
  /** 공유 미리보기 범위: 'all' | 'day:날짜' | 그 밖 */
  share: string | null | undefined;
  scheduleSticker: ComponentProps<typeof StickerScreen>['fixedImage'];
  hideMoney: boolean;
  onToggleHideMoney: () => void;
  onClose: () => void;
};

/** 영수증·일정을 스티커로 골라 붙이는 화면 */
export function StickerPage({ theme, state, photos, days, currency, suggested, share, scheduleSticker, hideMoney, onToggleHideMoney, onClose }: StickerProps) {
  const selectedDay = share?.startsWith('day:') ? share.slice(4) : undefined;
  const scope = share === 'all' ? 'whole' : selectedDay ? 'day' : 'any';
  const choices = scheduleSticker ? [] : stickerChoices(state, photos, days, currency, selectedDay ?? suggested, scope);
  return (
    <ThemeContext.Provider value={theme}>
      <StickerScreen
        choices={choices}
        fixedImage={scheduleSticker}
        fixedChoice={scope === 'whole'}
        hideMoney={hideMoney}
        onHideMoney={scheduleSticker ? undefined : onToggleHideMoney}
        onClose={onClose}
      />
    </ThemeContext.Provider>
  );
}
