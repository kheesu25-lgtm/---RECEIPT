// 앱의 전체 화면들(여행 단계, 친구·정산, 스티커로 붙이기, 컷 편집). App.tsx에서 옮겨 온 화면 고르기다.
import { StatusBar } from 'expo-status-bar';
import type { ComponentProps, ReactNode } from 'react';

import { addMemoryChange, addPackingChange, reviewChange, setSettledChange, setSplitChange, togglePackingChange, without } from '../domain/edits.ts';
import type { SavedState } from '../domain/saved.ts';
import { manualVisitsOf, sortVisits, unplacedSpendsOf, visitsOf } from '../domain/visits.ts';
import { widgetSnapshot } from '../widget/snapshot.ts';
import { CutEditor, type CutDraft } from './CutEditor.tsx';
import { EdgeBack } from './EdgeBack.tsx';
import { FriendsScreen } from './FriendsScreen.tsx';
import { MyEmoticons } from './KaoInput.tsx';
import type { Photo } from './photoTypes.ts';
import { PreSetupPage } from './PreSetupPage.tsx';
import { stickerChoices } from './stickerChoices.tsx';
import { StickerScreen } from './StickerScreen.tsx';
import { ThemeContext, type makeTheme } from './theme.ts';
import { TripBarcodeEditor } from './TripBarcodeEditor.tsx';
import { TripSettlement } from './TripSettlement.tsx';
import { TripStages } from './TripStages.tsx';
import { TripVisits } from './TripVisits.tsx';
import { WidgetPreview } from './WidgetPreview.tsx';

type Theme = ReturnType<typeof makeTheme>;

/** 단계 화면 하나. 없으면 단계 목록이다. */
export type StageScreen = 'widget' | 'visits' | 'pre' | 'total' | 'barcode';

type StageProps = {
  theme: ReturnType<typeof makeTheme>;
  state: SavedState;
  update: (change: (current: SavedState) => Partial<SavedState>) => void;
  stageScreen: StageScreen | undefined;
  country: ComponentProps<typeof PreSetupPage>['country'];
  destination: string;
  days: string[];
  today: string;
  receipts: Parameters<typeof visitsOf>[0];
  /** 가는 길이 사진 찍기에서 이어졌는지 */
  capturing: boolean;
  photoError: string;
  newId: () => string;
  dataFor: ComponentProps<typeof TripSettlement>['dataFor'];
  /** 총 정산 화면의 읽기 전용 영수증 동작 */
  actions: ComponentProps<typeof TripSettlement>['actions'];
  removePacking: ComponentProps<typeof PreSetupPage>['onRemovePacking'];
  removePlan: ComponentProps<typeof PreSetupPage>['onRemovePlan'];
  removeEvent: ComponentProps<typeof PreSetupPage>['onRemoveEvent'];
  saveRow: ComponentProps<typeof PreSetupPage>['onSaveRow'];
  saveDates: ComponentProps<typeof PreSetupPage>['onSaveDates'];
  /** 단계 목록으로(또는 앞 화면으로) 돌아간다. */
  onBack: () => void;
  onForward: (() => void) | undefined;
  onOpenStage: ComponentProps<typeof TripStages>['onOpen'];
  onCapture: () => void;
  onShootLong: () => void;
  onShareTotal: () => void;
  /** 단계 목록에서 바코드·위젯 화면으로 간다. */
  onBarcode: () => void;
  onPreviewWidget: () => void;
  /** 바코드 편집을 마치고 단계 목록으로 돌아간다. */
  onCloseScreen: () => void;
  /** 단계 화면 위에 올라가는 것(촬영 안내, 되돌리기 알림 등) */
  overlay: ReactNode;
};

/** 어느 단계 화면을 그릴지 고른다. */
export function StageScreens(p: StageProps) {
  const { state, update, stageScreen, country, days, newId } = p;
  const { events, trip } = state;
  return (
    <ThemeContext.Provider value={p.theme}>
      <EdgeBack key={stageScreen ?? 'stages'} enabled={!p.capturing && stageScreen !== 'pre' && stageScreen !== 'visits' && stageScreen !== 'barcode'}
        onBack={p.onBack} onForward={p.onForward}>
        {stageScreen === 'pre' ? (
          <PreSetupPage
            country={country}
            title={trip.title}
            onSaveTitle={(title) => update((current) => ({ trip: { ...current.trip, title: title || undefined } }))}
            destination={p.destination}
            region={trip.region}
            days={days}
            tripStart={trip.startDate}
            today={p.today}
            events={events}
            plans={state.plans}
            members={state.members}
            myName={state.myName}
            packing={state.packing}
            onAddPacking={(text) => update((current) => addPackingChange(current, newId(), text))}
            onTogglePacking={(id) => update((current) => togglePackingChange(current, id))}
            onRemovePacking={p.removePacking}
            onBack={p.onBack}
            onSaveRegion={(region) => update((current) => ({ trip: { ...current.trip, region: region || undefined } }))}
            onAddEvent={(event) => update(() => ({ events: [...events, { ...event, id: newId() }] }))}
            onAddPlan={(plan) => update((current) => ({ plans: [...current.plans, { ...plan, id: newId() }] }))}
            onRemovePlan={p.removePlan}
            onRemoveEvent={p.removeEvent}
            onSaveRow={p.saveRow}
            onSaveDates={p.saveDates}
          />
        ) : stageScreen === 'total' ? (
          <TripSettlement currency={country.currency} events={events} trip={trip} dayNames={state.dayNames} memories={state.memories}
            dataFor={p.dataFor} actions={p.actions}
            onBack={p.onBack} onShare={p.onShareTotal}
            onAddMemory={(text) => update((current) => addMemoryChange(current, newId(), text))}
            onRemoveMemory={(id) => update((current) => ({ memories: current.memories.filter((m) => m.id !== id) }))}
            onSaveReview={(review, rating) => update((current) => reviewChange(current, review, rating))} />
        ) : stageScreen === 'visits' ? (
          <TripVisits
            visits={sortVisits([...visitsOf(p.receipts, state.visitPoints), ...manualVisitsOf(events, state.cuts, state.visitPoints), ...unplacedSpendsOf(events, state.cuts, state.visitPoints)])}
            mapStart={Object.values(state.visitPoints).slice(-1)[0]}
            onSetPoint={(key, point) => update((current) => ({
              visitPoints: point ? { ...current.visitPoints, [key]: point } : without(current.visitPoints, key),
            }))}
            onBack={p.onBack} />
        ) : stageScreen === 'barcode' ? (
          <TripBarcodeEditor value={trip.barcodeText} onBack={p.onCloseScreen} onSave={(text) => {
            update((current) => ({ trip: { ...current.trip, barcodeText: text || undefined } }));
            p.onCloseScreen();
          }} />
        ) : stageScreen === 'widget' ? (
          <WidgetPreview snapshot={widgetSnapshot(events, country.currency, p.theme)}
            capturing={p.capturing} notice={p.photoError}
            onBack={p.onBack} onCapture={p.onCapture} onReceipts={() => p.onOpenStage('during')} />
        ) : <TripStages title={trip.title} destination={p.destination}
          period={trip.startDate ? `${trip.startDate} ~ ${trip.endDate}` : ''}
          capturing={p.capturing} notice={p.photoError}
          onBack={p.onBack} onOpen={p.onOpenStage} onCapture={p.onShootLong}
          onBarcode={p.onBarcode}
          onPreviewWidget={p.onPreviewWidget} />}
        <StatusBar style="dark" />
      </EdgeBack>
      {p.overlay}
    </ThemeContext.Provider>
  );
}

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

type EditingProps = {
  theme: Theme;
  state: SavedState;
  photos: readonly Photo[];
  editing: { photo: Photo; eventId?: string; draft: CutDraft; merged?: { firstId: string; originals: string[] }; fresh?: boolean };
  onSave: ComponentProps<typeof CutEditor>['onSave'];
  onKeep: (photoId: string, frame: Parameters<NonNullable<ComponentProps<typeof CutEditor>['onKeep']>>[0]) => void;
  /** 합치기 화면으로 돌아간다. 합쳐서 만든 사진은 버리고 원본으로 다시 맞춘다. */
  onBackToMerge: () => void;
  onCancel: () => void;
};

/** 영수증 오리기 화면 */
export function EditingPage({ theme, state, photos, editing, onSave, onKeep, onBackToMerge, onCancel }: EditingProps) {
  const pages = (state.receiptPages[editing.photo.id] ?? []).flatMap((id) => photos.find((p) => p.id === id) ?? []);
  return (
    <ThemeContext.Provider value={theme}>
      <MyEmoticons.Provider value={state.myEmoticons}>
        <CutEditor
          photo={editing.photo}
          pages={pages}
          initial={editing.draft}
          onSave={onSave}
          onKeep={editing.eventId ? undefined : (frame) => onKeep(editing.photo.id, frame)}
          onBack={editing.merged || pages.length ? onBackToMerge : undefined}
          onCancel={onCancel}
        />
      </MyEmoticons.Provider>
    </ThemeContext.Provider>
  );
}
