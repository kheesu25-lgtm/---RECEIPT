// 여행 단계 화면(사전 설정·총 정산·동선 보기·바코드·위젯 미리보기·단계 목록)을 하나로 고른다. App.tsx에서 옮겨 온 화면 고르기다.
import { StatusBar } from 'expo-status-bar';
import type { ComponentProps, ReactNode } from 'react';

import { addMemoryChange, addPackingChange, reviewChange, togglePackingChange } from '../domain/changes.ts';
import { without } from '../domain/edits.ts';
import type { SavedState } from '../domain/saved.ts';
import { manualVisitsOf, sortVisits, unplacedSpendsOf, visitsOf } from '../domain/visits.ts';
import { widgetSnapshot } from '../widget/snapshot.ts';
import { EdgeBack } from './EdgeBack.tsx';
import { PreSetupPage } from './PreSetupPage.tsx';
import { ThemeContext, type makeTheme } from './theme.ts';
import { TripBarcodeEditor } from './TripBarcodeEditor.tsx';
import { TripSettlement } from './TripSettlement.tsx';
import { TripStages } from './TripStages.tsx';
import { TripVisits } from './TripVisits.tsx';
import { WidgetPreview } from './WidgetPreview.tsx';

/** 단계 화면 하나. 없으면 단계 목록이다. */
export type StageScreen = 'widget' | 'visits' | 'pre' | 'total' | 'barcode';

type Props = {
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
export function StageScreens(p: Props) {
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
