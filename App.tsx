import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, Linking, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { approxKrw } from './src/domain/approx.ts';
import { setBilled, wonNote } from './src/domain/billed.ts';
import { rateNote, rateUnit, wonOf } from './src/domain/rate.ts';
import { countries, formatMoney } from './src/domain/countries.ts';
import { Barcode, TripBarcode } from './src/ui/Barcode.tsx';
import { TripBarcodeEditor } from './src/ui/TripBarcodeEditor.tsx';
import { BottomBar } from './src/ui/BottomBar.tsx';
import { frameMargins, type Box } from './src/domain/frame.ts';
import { defaultLayout, moveAnchor, type PhotoLayout } from './src/domain/layout.ts';
import type { Plan } from './src/domain/plan.ts';
import { addRecent, newStamp, type Stamp } from './src/domain/emoticon.ts';
import { newRatingStamp, ratingOf, starsText } from './src/domain/rating.ts';
import { defaultPageTotal, intoFrame, isWhole, WHOLE, type ReceiptFrame } from './src/domain/cut.ts';
import { pendingOf, receiptsOf } from './src/domain/receipts.ts';
import { ROLLCUT_FACE, rollcutFaces } from './src/domain/rollcut.ts';
import { dayItems, dayLabel, sectionLabel, startSection } from './src/domain/roll.ts';
import { MAX_MEMORIES, MAX_PACKING, type Mode, type SavedState } from './src/domain/saved.ts';
import { dropTrip, listTrips, openTrip, pinnedTrip, startTrip, tripPhotoIds } from './src/domain/shelf.ts';
import { newTape, type Tape } from './src/domain/tape.ts';
import {
  dayText, isPrepaid, pageIds, removeLastDay, tripDays,
} from './src/domain/trip.ts';
import { myShareOf, splitNote } from './src/domain/split.ts';
import type { WalletEvent } from './src/domain/types.ts';
import { eventPointKey, manualVisitsOf, sortVisits, unplacedSpendsOf, visitsOf, type VisitPoint } from './src/domain/visits.ts';
import { runWallet } from './src/domain/wallet.ts';
import { boldFace, Chip } from './src/ui/Chip.tsx';
import { ColorPicker } from './src/ui/ColorPicker.tsx';
import { CutCard } from './src/ui/CutCard.tsx';
import { ReceiptGallery } from './src/ui/ReceiptGallery.tsx';
import { ReceiptViewer } from './src/ui/ReceiptViewer.tsx';
import { TravelBackup } from './src/ui/TravelBackup.tsx';
import { ReceiptMerge } from './src/ui/ReceiptMerge.tsx';
import { CutEditor, newDraft,type CutDraft, type CutResult } from './src/ui/CutEditor.tsx';
import { EmoticonPicker, StampText, StampToolbar } from './src/ui/Emoticons.tsx';
import { EntryForm, today, type Kind } from './src/ui/EntryForm.tsx';
import { GachaForm } from './src/ui/GachaForm.tsx';
import { EdgeBack } from './src/ui/EdgeBack.tsx';
import { FriendsScreen } from './src/ui/FriendsScreen.tsx';
import { Home } from './src/ui/Home.tsx';
import { TripStages, type TripStage } from './src/ui/TripStages.tsx';
import { TripSettlement } from './src/ui/TripSettlement.tsx';
import { TripVisits } from './src/ui/TripVisits.tsx';
import { WidgetPreview } from './src/ui/WidgetPreview.tsx';
import { MyEmoticons } from './src/ui/KaoInput.tsx';
import { MyTopics } from './src/ui/TopicChips.tsx';
import { MAX_MY_TOPICS } from './src/domain/topics.ts';
import { RatingPicker } from './src/ui/RatingPicker.tsx';
import { PageBody, pageLists, pagePlans, type PageData } from './src/ui/pages.tsx';
import { PhotoControls, PhotoToolbar, Placed, PlacedPhoto, TintControls, usePhotos } from './src/ui/Photos.tsx';
import type { Photo, PhotoSource } from './src/ui/photoTypes.ts';
import { HideMoney, Ink, Row, Rule, styles as receipt } from './src/ui/Receipt.tsx';
// 확장자를 빼야 웹에서 saveImage.web.ts가 선택된다.
import { captureImage, saveImage, savePdf, type PaperBox, type SliceClip } from './src/ui/saveImage';
import { chosenOf, defaultPick, SettlePicker } from './src/ui/SettlePicker.tsx';
import { ScrollStyle } from './src/ui/ScrollStyle.tsx';
import { Sheet } from './src/ui/Sheet.tsx';
import { Loading } from './src/ui/Loading.tsx';
import { Splash } from './src/ui/Splash.tsx';
import { stickerChoices } from './src/ui/stickerChoices.tsx';
import { StickerScreen } from './src/ui/StickerScreen.tsx';
import { ScheduleShare } from './src/ui/ScheduleShare.tsx';
import { StoreCutImage } from './src/ui/StoreCutImage.tsx';
import { ExpenseShare } from './src/ui/ExpenseShare.tsx';
import { ShareDateScreen } from './src/ui/ShareDateScreen.tsx';
import { COMPACT_RECEIPT_MAX_WIDTH } from './src/ui/compactReceipt.ts';
import { MarkerBar, MarkerLayer, TapeStrip, TapeToolbar } from './src/ui/Tapes.tsx';
import { makeTheme, ThemeContext } from './src/ui/theme.ts';
import { closeOpenRow, EventRow, PlanRow, StoreNameRow, timelineRows, type TimelineActions } from './src/ui/Timeline.tsx';
import { TopBar } from './src/ui/TopBar.tsx';
import { useInputScroll } from './src/ui/useInputScroll.ts';
import { TornEdge } from './src/ui/TornEdge.tsx';
import { TextForm } from './src/ui/TextForm.tsx';
import { EditRowForm, type RowEdit } from './src/ui/EditRowForm.tsx';
import { PreSetupPage } from './src/ui/PreSetupPage.tsx';
import { TripDatesForm } from './src/ui/TripDatesForm.tsx';
import { useSavedState } from './src/ui/useSavedState.ts';
import { CAPTURE_URL, RECEIPTS_URL, widgetSnapshot } from './src/widget/snapshot.ts';
import { syncWidget } from './src/widget/syncWidget';

// 1차는 일본 여행만 지원한다. 다른 나라의 통화 규칙은 countries.ts에 남겨 두었다.
const country = countries[0];

/** 스크롤 내용 위쪽에서 영수증 종이가 시작하는 곳까지의 거리 */
const ROLL_TOP = 20;
/** 영수증 구역의 좌우 여백. 본문 글자 한 칸(8)만큼 안쪽으로 들였다(2026-12-08, 24 → 32). */
const SIDE = 32;

type Menu =
  | { type: 'edit' | 'add' | 'import' | 'share' | 'scheduleShare' | 'scheduleReceiptDates' | 'expenseShare' | 'decor' | 'decorSettings' | 'title' | 'emoticon' | 'rating' | 'tripDates' }
  | { type: 'entry'; kind: Kind; date: string; locked?: boolean }
  | { type: 'gacha'; date: string; crane?: boolean }
  | { type: 'dayName'; date: string }
  | { type: 'editRow'; plan: Plan; event?: undefined }
  | { type: 'editRow'; event: WalletEvent; plan?: undefined };
type StageScreen = 'widget' | 'visits' | 'pre' | 'total' | 'barcode';
type ForwardScreen = StageScreen | 'stages' | 'receipt';

export default function App() {
  const saved = useSavedState();
  // 직접 적은 지출 항목 이름: 목록은 저장하고, 지워도 이미 붙인 지출의 항목 이름은 그대로 남는다.
  const topicsApi = useMemo(() => ({
    names: saved.state.myTopics,
    add: (name: string) => saved.update((current) => (current.myTopics.includes(name) || current.myTopics.length >= MAX_MY_TOPICS
      ? {} : { myTopics: [...current.myTopics, name] })),
    remove: (name: string) => saved.update((current) => ({ myTopics: current.myTopics.filter((n) => n !== name) })),
  }), [saved.state.myTopics, saved.update]);
  // 켤 때마다 시작 화면을 덮어 둔다. 그 아래에서 앱은 평소대로 준비한다.
  const [starting, setStarting] = useState(true);
  /** 위젯에서 앱을 연 요청. kind가 capture면 카메라, receipts면 우리의 영수증 화면. */
  const [widgetRequest, setWidgetRequest] = useState<{ id: number; kind: 'capture' | 'receipts' }>({ id: 0, kind: 'capture' });
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    const open = (url: string | null | undefined) => {
      if (!active) return;
      const kind = url === CAPTURE_URL || url === `${CAPTURE_URL}/` ? 'capture'
        : url === RECEIPTS_URL || url === `${RECEIPTS_URL}/` ? 'receipts' : undefined;
      if (!kind) return;
      setStarting(false);
      setWidgetRequest((request) => ({ id: request.id + 1, kind }));
    };
    const subscription = Linking.addEventListener('url', ({ url }) => open(url));
    void Linking.getInitialURL().then(open).catch(() => {});
    return () => { active = false; subscription.remove(); };
  }, []);
  return (
    <View style={styles.screen}>
      <ThemeContext.Provider value={makeTheme(saved.state)}>
        <ScrollStyle />
      </ThemeContext.Provider>
      <MyTopics.Provider value={topicsApi}>
        <TripBarcode.Provider value={saved.state.trip.barcodeText ?? ''}>
          <Main saved={saved} widgetRequest={widgetRequest} />
        </TripBarcode.Provider>
      </MyTopics.Provider>
      {starting && saved.ready && (
        <ThemeContext.Provider value={makeTheme(saved.state)}>
          <Splash onDone={() => setStarting(false)} />
        </ThemeContext.Provider>
      )}
    </View>
  );
}

function Main({ saved: store, widgetRequest }: { saved: ReturnType<typeof useSavedState>; widgetRequest: { id: number; kind: 'capture' | 'receipts' } }) {
  const { width: viewportWidth } = useWindowDimensions();
  const { state, update, ready, notice, saveRestore } = store;
  const { mode, dotCell, events, trip } = state;
  const destination = trip.region ? `${country.name} · ${trip.region}` : country.name;
  const setMode = (next: Mode) => update(() => ({ mode: next }));
  const theme = makeTheme(state);
  const widgetTrip = state.shelf.find((record) => record.id === state.currentId);
  const widgetEvents = widgetTrip?.events ?? state.events;
  const widgetTripId = widgetTrip?.id ?? state.tripId;
  const { paper, ink, accent, onAccent } = theme;
  useEffect(() => {
    if (!ready) return;
    void syncWidget(widgetSnapshot(widgetEvents, country.currency, { paper, ink, accent, onAccent })).catch((error) => {
      console.warn('홈 화면 위젯을 업데이트하지 못했습니다.', error);
    });
  }, [ready, widgetEvents, paper, ink, accent, onAccent]);
  const { photos: allPhotos, loaded: photosLoaded, error: photoError, add: addPhotos, addImage, remove: removePhoto, append: appendPhotos } = usePhotos();
  // 사진은 한곳에 저장하고, 화면에는 지금 여행의 것만 보여준다.
  const allIds = allPhotos.map((p) => p.id);
  const ownIds = new Set(tripPhotoIds(state, allIds));
  const photos = allPhotos.filter((p) => ownIds.has(p.id));
  // 저장할 때마다 늘려 '기록 완료'를 잠깐 보여준다. 0이면 숨긴다.
  const [saved, setSaved] = useState(0);
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(0), 2200);
    return () => clearTimeout(timer);
  }, [saved]);
  const celebrate = () => setSaved((n) => n + 1);
  // 앱을 열면 여행 목록이 먼저 보이고, 고정한 여행이 있으면 바로 메인 페이지로 간다.
  const [atHome, setAtHome] = useState(true);
  const [backupOpen, setBackupOpen] = useState(false);
  const [atStages, setAtStages] = useState(false);
  const [stageScreen, setStageScreen] = useState<StageScreen>();
  const [forwardScreens, setForwardScreens] = useState<ForwardScreen[]>([]);
  const [capturingFromStages, setCapturingFromStages] = useState(false);
  // 처음 보여줄 화면을 정했는지
  const [launched, setLaunched] = useState(false);
  // 여행을 펼칠 때마다 늘려 처음 보여줄 위치를 다시 정한다.
  const [visit, setVisit] = useState(0);
  const [selectedId, setSelectedId] = useState<string>();
  const [editingDecor, setEditingDecor] = useState(false);
  const [menu, setMenu] = useState<Menu>();

  const now = today();
  const planDates = state.plans.map((p) => p.date);
  const planned = tripDays(events, trip, country.currency, planDates);
  // 기간도 기록도 없으면 오늘을 1일차로 보여준다.
  const days = planned.length ? planned : [now];
  const pages = pageIds(days);
  const rollIds = ['pre', ...days.map((d) => `day:${d}`), 'total'];
  const startId = startSection(planned, now);

  // 'roll'은 한 장 영수증, 'now'는 지금까지 정산 화면이다.
  const [view, setView] = useState<'roll' | 'now'>('roll');
  // 고른 탭: 'all'(전체 영수증) 또는 'day:<날짜>'. 고르기 전에는 여행 중이면 오늘, 아니면 전체다.
  const [chosenTab, setTab] = useState<string>();
  const startTab = startId.startsWith('day:') ? startId : 'all';
  const tab = chosenTab && (chosenTab === 'all' || rollIds.includes(chosenTab)) ? chosenTab : startTab;
  // 전체 영수증에서 지금 보는 구역. 스크롤하거나 옮기면 바뀐다.
  const [picked, setPicked] = useState<string>();
  const inRoll = picked && rollIds.includes(picked) ? picked : startTab === 'all' ? startId : 'pre';
  const focus = view === 'now' ? 'now' : tab === 'all' ? inRoll : tab;
  const focusDate = focus.startsWith('day:') ? focus.slice(4) : '';
  const shareDay = focusDate || (days.includes(now) ? now : days[0]);
  // 새 기록의 날짜: 보고 있는 날, 일차를 보고 있지 않으면 오늘
  const suggested = focusDate || now;
  // 접힌 사전비용 구역. 고르기 전에는 출발 전에만 펼친다.
  const [preChoice, setPreChoice] = useState<boolean>();
  const preOpen = preChoice ?? startId === 'pre';

  // 공유 미리보기에 담을 범위: 'all', 'total', 'now', 'day:<날짜>'. null이면 편집 화면이다.
  const [share, setShare] = useState<string | null>(null);
  const preview = share !== null;
  const scheduleReceipt = share === 'schedule-receipt';
  const [scheduleReceiptDay, setScheduleReceiptDay] = useState<string | null>(null);
  const [withPending, setWithPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  // 공유용 미리보기에서 금액을 가릴지
  const [hideMoney, setHideMoney] = useState(false);
  // 갤러리 사진에 영수증을 붙이는 화면
  const [stickering, setStickering] = useState(false);
  const [scheduleSticker, setScheduleSticker] = useState<{ name: string; uri: string; ratio: number }>();
  // 친구와 나눠 내는 화면
  const [friends, setFriends] = useState(false);
  const frame = useRef<ComponentRef<typeof View>>(null);
  // PDF로 저장할 때 영수증을 한 조각씩 보이게 하는 덮개(폰). null이면 평소 모습.
  const clipBox = useRef<ComponentRef<typeof View>>(null);
  const [clipView, setClipView] = useState<{ top: number; height: number } | null>(null);

  // 영수증의 폭과 구역별 높이. 구역은 틈 없이 이어져 높이를 더하면 위치가 된다.
  const [paperWidth, setPaperWidth] = useState(0);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const measure = (id: string, height: number) =>
    setHeights((current) => (Math.abs((current[id] ?? 0) - height) < 0.5 ? current : { ...current, [id]: height }));
  const photoBox = useRef(new Map<string, { y: number; height: number }>());
  const [viewport, setViewport] = useState(0);

  const { ref: scroll, reveal: revealInput, ...inputScroll } = useInputScroll();
  // 옮겨 갈 구역. 사진이 늦게 그려져 높이가 바뀌어도 잠시 동안 다시 맞춘다.
  const pending = useRef<string | null>(null);
  const [jumps, setJumps] = useState(0);
  const offsetOf = (ids: readonly string[], id: string) =>
    ids.slice(0, ids.indexOf(id)).reduce((y, key) => y + (heights[key] ?? 0), heights.head ?? 0);
  const applyJump = () => {
    const id = pending.current;
    if (!id || preview || tab !== 'all' || !rollIds.includes(id)) return;
    scroll.current?.scrollTo({ y: id === 'pre' ? 0 : ROLL_TOP + offsetOf(rollIds, id), animated: false });
  };

  // 형광펜을 켠 동안의 색과 칠하는 구역. null이면 꺼져 있다.
  const [marker, setMarker] = useState<{ color: number; at: string } | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [draggingPhoto, setDraggingPhoto] = useState(false);
  const decorating = marker !== null || editingDecor ||
    menu?.type === 'decor' || menu?.type === 'decorSettings' || menu?.type === 'emoticon' || menu?.type === 'rating';
  // 방금 칠한 줄들. 최근 것부터 지울 수 있다.
  const [strokes, setStrokes] = useState<string[]>([]);
  const quiet = () => {
    setSelectedId(undefined);
    setEditingDecor(false);
    setMarker(null);
    setDrawing(false);
    setStrokes([]);
  };

  const jump = (id: string) => {
    quiet();
    setMenu(undefined);
    if (id === 'now') {
      setView('now');
      scroll.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    if (id === 'pre') setPreChoice(true);
    setView('roll');
    // 일차 탭을 보다가 다른 날로 갈 때는 탭을 바꾸고, 그 밖에는 전체 영수증의 그 위치로 간다.
    if (tab !== 'all' && (id === tab || id.startsWith('day:'))) {
      setTab(id);
      pending.current = null;
      scroll.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    setTab('all');
    setPicked(id);
    pending.current = id;
    setJumps((n) => n + 1);
  };

  /** 탭을 누르면 일차는 그날만 처음부터, 전체는 사전비용부터 보여준다. */
  const openTab = (next: string) => {
    quiet();
    setMenu(undefined);
    setView('roll');
    setTab(next);
    setPicked(next === 'all' ? 'pre' : undefined);
    pending.current = null;
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const openStage = (stage: TripStage) => {
    setForwardScreens([]);
    if (stage !== 'during') {
      setStageScreen(stage);
      return;
    }
    setAtStages(false);
    setStageScreen(undefined);
    openTab(`day:${days.includes(now) ? now : days[0]}`);
  };

  // 여행을 펼치면 여행 중에는 오늘 일차 탭, 아니면 전체 영수증의 사전비용이나 최종 경비를 보여준다.
  useEffect(() => {
    if (!ready) return;
    setTab(startTab);
    if (startTab !== 'all') return;
    setPicked(startId);
    if (startId === 'pre') setPreChoice(true);
    pending.current = startId;
    setJumps((n) => n + 1);
  }, [ready, visit]);
  useEffect(applyJump, [jumps, heights, viewport, preview, view, tab]);
  // 모든 구역의 높이를 알아야 위치를 계산할 수 있다. 화면이 아직 숨어 있으면 옮겨지지 않으므로 기다린다.
  const measured = tab === 'all' && viewport > 0 && ['head', ...rollIds].every((id) => (heights[id] ?? 0) > 0);
  useEffect(() => {
    if (!measured) return;
    const timer = setTimeout(() => (pending.current = null), 1500);
    return () => clearTimeout(timer);
  }, [jumps, measured]);

  const follow = (y: number) => {
    if (!measured || preview || view !== 'roll' || pending.current || marker || editingDecor) return;
    const at = rollIds.filter((id) => ROLL_TOP + offsetOf(rollIds, id) <= y + 80).at(-1) ?? 'pre';
    if (at !== focus) setPicked(at);
  };

  const [pick, setPick] = useState(defaultPick);
  const selection = chosenOf(pick, days, now);
  const dataFor = (page: string): PageData => ({
    page, events, days, trip, dayNames: state.dayNames, today: now, separateCard: state.separateCard, selection, plans: state.plans,
    withPending: !preview || withPending,
  });

  const layoutOf = (id: string) => state.photoLayouts[id] ?? defaultLayout;
  const setLayout = (id: string, layout: PhotoLayout) =>
    update((current) => ({ photoLayouts: { ...current.photoLayouts, [id]: layout } }));
  // 사전비용에는 꾸미기 기능이 없어 사진·테이프·이모티콘을 두지 않는다. 사전비용에 놓였거나 여행 기간이 바뀌어
  // 없어진 일차의 것은 첫째 날에 보여, 거기서 꾸미기로 옮기거나 지울 수 있다.
  const shownOn = (layout: PhotoLayout) =>
    layout.page && layout.page !== 'pre' && pages.includes(layout.page) ? layout.page : `day:${days[0]}`;
  const pageOf = (id: string) => shownOn(layoutOf(id));
  // 상호·합계 조각과 긴 영수증의 원본은 본문에 사진으로 펼치지 않는다.
  const cutPhotos = new Set([
    ...Object.values(state.cuts).flatMap((cut) => cut.totalPhotoId ? [cut.photoId, cut.totalPhotoId] : [cut.photoId]),
    ...Object.values(state.receiptPages).flat(),
  ]);
  const waiting = new Set(state.inbox);
  const archivedPhotoIds = new Set(Object.values(state.receiptPhotos).flat());
  const photosOn = (section: string) =>
    photos.filter((p) => !!state.photoLayouts[p.id]?.page && pageOf(p.id) === section
      && !cutPhotos.has(p.id) && !waiting.has(p.id));
  const tapesOn = (section: string) => Object.entries(state.tapes).filter(([, tape]) => shownOn(tape.layout) === section);
  const setTape = (id: string, tape: Tape) => update((current) => ({ tapes: { ...current.tapes, [id]: tape } }));
  const removeTape = (id: string) => {
    const tape = state.tapes[id];
    if (tape) offerUndo('테이프를 지웠어요', (current) => ({ tapes: { ...current.tapes, [id]: tape } }));
    update((current) => {
      const { [id]: _removed, ...tapes } = current.tapes;
      return { tapes };
    });
  };

  const stampsOn = (section: string) => Object.entries(state.stamps).filter(([, stamp]) => shownOn(stamp.layout) === section);
  const setStamp = (id: string, stamp: Stamp) => update((current) => ({ stamps: { ...current.stamps, [id]: stamp } }));
  const removeStamp = (id: string) => {
    const stamp = state.stamps[id];
    if (stamp) offerUndo('이모티콘을 지웠어요', (current) => ({ stamps: { ...current.stamps, [id]: stamp } }));
    update((current) => {
      const { [id]: _removed, ...stamps } = current.stamps;
      return { stamps };
    });
  };

  // 영수증 전체 사진을 보고 있는 지출
  const [viewing, setViewing] = useState<string>();
  // 영수증 갤러리
  const [gallery, setGallery] = useState(false);
  // 한 번 눌러 삭제를 확인 중인 정리 전 사진
  const [dropping, setDropping] = useState<string>();
  // 영수증 오리기 화면. eventId가 있으면 이미 저장한 지출을 다시 오린다.
  /** merged: 합쳐서 만든 사진. 저장할 때 원본들을 그 사진의 뒷면 보관으로 옮기고, 취소하면 합친 사진을 지운다. */
  const [editing, setEditing] = useState<{ photo: Photo; eventId?: string; draft: CutDraft; merged?: { firstId: string; originals: string[] }; /** 방금 찍은 사진. 취소하면 꾸미기 사진으로 남지 않고 정리할 영수증으로 간다. */ fresh?: boolean }>();
  /** 영수증 합치기 화면. photos는 찍은 순서(첫 장 먼저). */
  const [merging, setMerging] = useState<{ photos: Photo[]; date?: string; event?: WalletEvent }>();

  /** 사진을 끼워 넣을 수 있는 자리를 화면에 보이는 순서대로 나열한다. */
  const anchorsOn = (section: string) => {
    const { first, second } = pageLists(dataFor(section));
    return ['top', ...first.map((e) => `event:${e.id}`), 'records', ...second.map((e) => `event:${e.id}`), 'totals', 'bottom'];
  };
  // 넣었던 기록이 지워졌으면 맨 아래에 보여준다.
  const anchorOf = (layout: PhotoLayout, anchors: readonly string[]) =>
    anchors.includes(layout.anchor) ? layout.anchor : 'bottom';

  /** 앞 화면에서 여행을 펼친다. 다른 여행의 화면 상태는 남기지 않는다. */
  const enter = (change: Partial<SavedState>) => {
    update(() => change);
    quiet();
    setMenu(undefined);
    setView('roll');
    setShare(null);
    setFriends(false);
    setViewing(undefined);
    setGallery(false);
    setPick(defaultPick);
    setPreChoice(undefined);
    setPicked(undefined);
    setTab(undefined);
    setHeights({});
    photoBox.current.clear();
    pending.current = null;
    setAtHome(false);
    setAtStages(true);
    setStageScreen(undefined);
    setForwardScreens([]);
    setVisit((n) => n + 1);
  };

  useEffect(() => {
    if (!ready || launched) return;
    const id = pinnedTrip(state);
    // 보관한 여행을 꺼내려면 사진 목록까지 읽어야 한다.
    if (id && id !== state.tripId && !photosLoaded) return;
    if (id) enter(openTrip(state, id, allIds));
    setLaunched(true);
  }, [ready, photosLoaded, launched]);

  /** 목록에서 보던 여행의 단계 선택으로 돌아간다. */
  const back = () => {
    if (forwardScreens[0] === 'stages') {
      forward();
      return;
    }
    setAtHome(false);
    setAtStages(true);
  };

  const backFromStage = () => {
    setForwardScreens((screens) => [stageScreen ?? 'stages', ...screens]);
    if (stageScreen) setStageScreen(undefined);
    else setAtHome(true);
  };

  const backFromReceipt = () => {
    quiet();
    setMenu(undefined);
    setForwardScreens((screens) => ['receipt', ...screens]);
    setAtStages(true);
  };

  const forward = () => {
    const next = forwardScreens[0];
    if (!next) return;
    setForwardScreens((screens) => screens.slice(1));
    setAtHome(false);
    setAtStages(next !== 'receipt');
    setStageScreen(next === 'stages' || next === 'receipt' ? undefined : next);
    if (next === 'receipt' && tab === 'all') {
      pending.current = focus;
      setJumps((n) => n + 1);
    }
  };
  const onForward = forwardScreens.length ? forward : undefined;

  // 안드로이드의 뒤로 가기는 열린 것을 먼저 닫고, 영수증에서는 여행 목록으로 간다.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (atHome || menu?.type === 'scheduleShare' || menu?.type === 'expenseShare') return false;
      if (saving && preview) return true;
      if (atStages && share === null) {
        if (!capturingFromStages) backFromStage();
        return true;
      }
      if (editing) setEditing(undefined);
      else if (viewing) setViewing(undefined);
      else if (gallery) setGallery(false);
      else if (menu?.type === 'scheduleReceiptDates') setMenu({ type: 'share' });
      else if (menu) setMenu(undefined);
      else if (stickering) { setStickering(false); setScheduleSticker(undefined); }
      else if (friends) setFriends(false);
      else if (share !== null) {
        setShare(null);
        if (share === 'schedule-receipt') setMenu({ type: 'scheduleReceiptDates' });
      }
      else if (editingDecor || marker) quiet();
      else backFromReceipt();
      return true;
    });
    return () => listener.remove();
  }, [atHome, atStages, stageScreen, capturingFromStages, viewing, gallery, menu, stickering, friends, editing, share, saving, preview, editingDecor, marker]);

  /** 내용 안에서 한 자리 위(-1)나 아래(1)로 옮긴 배치 */
  const stepped = (layout: PhotoLayout, section: string, step: -1 | 1): PhotoLayout => {
    const anchors = anchorsOn(section);
    return { ...layout, anchor: moveAnchor(anchors, anchorOf(layout, anchors), step) };
  };
  const currentY = (id: string) => (paperWidth ? (photoBox.current.get(id)?.y ?? 0) / paperWidth : 0);

  const placed = (photo: Photo) => {
    const section = pageOf(photo.id);
    return (
      <PlacedPhoto
        key={photo.id}
        photo={photo}
        layout={layoutOf(photo.id)}
        mode={mode}
        cell={dotCell}
        selected={!preview && photo.id === selectedId}
        paper={{ width: paperWidth, above: heights.head ?? 0, height: heights[section] ?? 0 }}
        onSelect={() => setSelectedId(photo.id)}
        onChange={(layout) => setLayout(photo.id, layout)}
        onDragTouch={setDraggingPhoto}
        onMeasure={(y, height) => photoBox.current.set(photo.id, { y, height })}
        readOnly={preview || !editingDecor || marker !== null}
      />
    );
  };
  const placedTape = ([id, tape]: [string, Tape]) => (
    <Placed
      key={id}
      name={tape.kind === 'tape' ? '테이프 선택' : '형광펜 선택'}
      level={tape.kind === 'tape' ? 4 : 2}
      layout={tape.layout}
      selected={!preview && id === selectedId}
      paper={{ width: paperWidth, above: heights.head ?? 0, height: heights[shownOn(tape.layout)] ?? 0 }}
      onSelect={() => setSelectedId(id)}
      onChange={(layout) => setTape(id, { ...tape, layout })}
      onMeasure={(y, height) => photoBox.current.set(id, { y, height })}
      readOnly={preview || !editingDecor || marker !== null}
    >
      <TapeStrip tape={tape} mode={mode} />
    </Placed>
  );

  const placedStamp = ([id, stamp]: [string, Stamp]) => (
    <Placed
      key={id}
      name="이모티콘 선택"
      level={5}
      layout={stamp.layout}
      selected={!preview && id === selectedId}
      paper={{ width: paperWidth, above: heights.head ?? 0, height: heights[shownOn(stamp.layout)] ?? 0 }}
      onSelect={() => setSelectedId(id)}
      onChange={(layout) => setStamp(id, { ...stamp, layout })}
      onMeasure={(y, height) => photoBox.current.set(id, { y, height })}
      readOnly={preview || !editingDecor || marker !== null}
    >
      {/* 내용 안에 넣으면 구역의 좌우 여백을 뺀 폭이 기준이다. */}
      <StampText stamp={stamp} baseWidth={stamp.layout.placement === 'inline' ? paperWidth - SIDE * 2 : paperWidth} />
    </Placed>
  );

  const pointsOf = (items: readonly Photo[]) =>
    Object.fromEntries(items.flatMap((photo) => photo.point ? [[photo.id, photo.point] as const] : []));

  const addToPage = async (section: string, source: PhotoSource = 'photos') => {
    const added = await addPhotos(source);
    if (added.length === 0) return added;
    update((current) => ({
      photoLayouts: {
        ...current.photoLayouts, ...Object.fromEntries(added.map((p) => [p.id, { ...defaultLayout, page: section }])),
      },
      ...(source !== 'photos' ? { visitPoints: { ...current.visitPoints, ...pointsOf(added) } } : {}),
    }));
    return added;
  };

  // 잘못 지웠을 때 잠깐 보여 주는 되돌리기. 지운 것만 다시 넣어 그 뒤에 한 다른 변경은 그대로 둔다.
  const [undo, setUndo] = useState<{ label: string; tripId: string; restore: (current: SavedState) => Partial<SavedState> }>();
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(undefined), 5000);
    return () => clearTimeout(timer);
  }, [undo]);
  const offerUndo = (label: string, restore: (current: SavedState) => Partial<SavedState>) =>
    setUndo({ label, tripId: state.tripId, restore });
  const runUndo = () => {
    if (!undo) return;
    const { tripId, restore } = undo;
    setUndo(undefined);
    update((current) => (current.tripId === tripId ? restore(current) : {}));
  };
  const putBack = <T,>(list: readonly T[], item: T, index: number) => {
    const next = [...list];
    next.splice(Math.min(index, next.length), 0, item);
    return next;
  };
  const [confirmPhoto, setConfirmPhoto] = useState<Photo>();
  const deletePhoto = async (photo: Photo) => {
    setConfirmPhoto(undefined);
    if (!(await removePhoto(photo))) return;
    setSelectedId(undefined);
    update((current) => {
      const { [photo.id]: _removed, ...rest } = current.photoLayouts;
      return { photoLayouts: rest, visitPoints: without(current.visitPoints, photo.id) };
    });
  };
  const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  /** totalPhotoId: 긴 영수증에서 합계가 있는 장(보통 마지막 장). 처음부터 그 장에서 합계를 오리게 한다. */
  const startCut = (photo: Photo, date = suggested, totalPhotoId?: string, fresh = false) => {
    quiet();
    setEditing({ photo, fresh, draft: { ...newDraft(date), frame: state.inboxFrames[photo.id] ?? WHOLE, ...(totalPhotoId ? { totalPhotoId, total: defaultPageTotal } : {}) } });
  };
  const without = <T,>(items: Record<string, T>, id: string) => {
    const { [id]: _removed, ...rest } = items;
    return rest;
  };
  /**
   * 합친 사진을 확정할 때: 원래 있던 뒷면 사진(메뉴판 등)만 합친 사진의 뒷면으로 옮긴다.
   * 합치기에 쓴 원본(첫 장·이어진 장)은 뒷면에 남기지 않는다(2026-12-10). 파일은 discardOriginals가 지운다.
   */
  const adoptMerged = (current: typeof state, mergedId: string, { firstId, originals }: { firstId: string; originals: string[] }) => {
    const related = (current.receiptPhotos[firstId] ?? []).filter((id) => !originals.includes(id));
    const rest = without(current.receiptPhotos, firstId);
    return {
      receiptPhotos: related.length ? { ...rest, [mergedId]: related } : rest,
      receiptPages: without(current.receiptPages, firstId),
      photoLayouts: Object.fromEntries(Object.entries(current.photoLayouts).filter(([id]) => !originals.includes(id))),
      inbox: current.inbox.filter((id) => !originals.includes(id)),
      inboxFrames: without(current.inboxFrames, firstId),
      visitPoints: current.visitPoints[firstId]
        ? { ...without(current.visitPoints, firstId), [mergedId]: current.visitPoints[firstId] }
        : current.visitPoints,
    };
  };
  /** 합치기에 쓴 원본 사진 파일을 지운다. 합친 사진이 확정된 뒤에만 부른다. */
  const discardOriginals = ({ originals }: { originals: string[] }) => {
    for (const id of originals) {
      const photo = photos.find((item) => item.id === id);
      if (photo) void removePhoto(photo);
    }
  };
  /** 지금 정리하지 않고 갤러리에 둔다. */
  const keepForLater = (photoId: string, frame: ReceiptFrame) => {
    const merged = editing?.merged;
    update((raw) => {
      const current = merged ? { ...raw, ...adoptMerged(raw, photoId, merged) } : raw;
      return {
        ...(merged ? adoptMerged(raw, photoId, merged) : {}),
        inbox: current.inbox.includes(photoId) ? current.inbox : [...current.inbox, photoId],
        inboxFrames: isWhole(frame) && !frame.angle ? without(current.inboxFrames, photoId) : { ...current.inboxFrames, [photoId]: frame },
      };
    });
    if (merged) discardOriginals(merged);
    setEditing(undefined);
    setGallery(true);
    jump(view === 'now' ? 'now' : focus);
  };
  const captureReceipt = async (source: PhotoSource) => {
    setMenu(undefined);
    const [photo] = await addToPage(focus, source);
    if (photo) startCut(photo, undefined, undefined, true);
  };
  const captureFromStages = async () => {
    if (capturingFromStages) return;
    const date = days.includes(now) ? now : days[0];
    setCapturingFromStages(true);
    try {
      const [photo] = await addToPage(`day:${date}`, 'camera');
      if (!photo) return;
      openStage('during');
      startCut(photo, date, undefined, true);
    } finally {
      setCapturingFromStages(false);
    }
  };
  /** 길게 찍기: 첫 장을 찍은 뒤 이어서 여러 장을 찍는다. 이어 찍은 장은 첫 사진의 이어진 장으로 원본 그대로 보관한다. */
  const [shoot, setShoot] = useState<'page' | 'stages'>();
  const [longRun, setLongRun] = useState<{ photo: Photo; date?: string; count: number; from: 'page' | 'stages'; pages: string[] }>();
  const [longBusy, setLongBusy] = useState(false);
  const startLong = async (from: 'page' | 'stages') => {
    setShoot(undefined);
    const date = from === 'stages' ? (days.includes(now) ? now : days[0]) : undefined;
    const [photo] = await addToPage(from === 'stages' ? `day:${date}` : focus, 'camera');
    if (photo) setLongRun({ photo, date, count: 1, from, pages: [] });
  };
  const longNext = async () => {
    if (!longRun || longBusy) return;
    setLongBusy(true);
    try {
      const added = await addPhotos('camera');
      if (!added.length) return;
      const id = longRun.photo.id;
      update((current) => ({
        receiptPhotos: { ...current.receiptPhotos, [id]: [...(current.receiptPhotos[id] ?? []), ...added.map((p) => p.id)] },
        receiptPages: { ...current.receiptPages, [id]: [...(current.receiptPages[id] ?? []), ...added.map((p) => p.id)] },
      }));
      setLongRun({ ...longRun, count: longRun.count + added.length, pages: [...longRun.pages, ...added.map((p) => p.id)] });
    } finally {
      setLongBusy(false);
    }
  };
  const longDone = () => {
    if (!longRun || longBusy) return;
    const run = longRun;
    setLongRun(undefined);
    if (run.from === 'stages') openStage('during');
    const pages = run.pages.flatMap((id) => photos.find((p) => p.id === id) ?? []);
    if (pages.length) setMerging({ photos: [run.photo, ...pages], date: run.date });
    else startCut(run.photo, run.date, undefined, true);
  };
  /** 긴 영수증을 휴대폰 사진 여러 장에서 가져온다. 첫 사진에 나머지를 이어진 장으로 보관하고 이어 붙이기로 간다. */
  const importLong = async () => {
    setMenu(undefined);
    const added = await addToPage(focus);
    if (added.length === 0) return;
    const [first, ...pages] = added;
    if (pages.length === 0) {
      startCut(first, undefined, undefined, true);
      return;
    }
    update((current) => ({
      receiptPhotos: { ...current.receiptPhotos, [first.id]: [...(current.receiptPhotos[first.id] ?? []), ...pages.map((p) => p.id)] },
      receiptPages: { ...current.receiptPages, [first.id]: [...(current.receiptPages[first.id] ?? []), ...pages.map((p) => p.id)] },
    }));
    setMerging({ photos: added });
  };
  const mergeReceipt = async (dataUri: string) => {
    const target = merging;
    if (!target) return undefined;
    const first = target.photos[0];
    const merged = await addImage(dataUri, first);
    if (!merged) return undefined;
    quiet();
    const event = target.event;
    setMerging(undefined);
    setEditing({
      photo: merged,
      eventId: event?.id,
      merged: { firstId: first.id, originals: target.photos.map((p) => p.id) },
      draft: {
        ...newDraft(event?.date ?? target.date ?? suggested),
        frame: WHOLE,
        ...(event && event.kind === 'spend'
          ? { time: event.time ?? '', amount: String(event.amount), label: event.memo ?? '', method: event.method, topic: event.topic }
          : {}),
      },
    });
    return merged;
  };
  /** 취소해도 찍은 사진이 메인 영수증에 꾸미기 사진으로 남지 않게 `정리할 영수증`으로 둔다. */
  const toInbox = (id: string) => update((current) => ({
    inbox: current.inbox.includes(id) ? current.inbox : [...current.inbox, id],
  }));
  const cancelMerge = () => {
    const first = merging?.photos[0];
    setMerging(undefined);
    if (first && !merging?.event) toInbox(first.id);
  };
  const undoToast = undo?.tripId === state.tripId && (
    <View style={styles.undoSpot} pointerEvents="box-none">
      <View style={[styles.undoBox, { backgroundColor: theme.paper, borderColor: theme.accent }]} accessibilityLiveRegion="polite">
        <Ink>{undo.label}</Ink>
        <Pressable accessibilityRole="button" onPress={runUndo} style={styles.undoButton}>
          <Ink style={{ color: theme.accent }}>되돌리기</Ink>
        </Pressable>
      </View>
    </View>
  );
  const shootSheets = (
    <>
      {shoot && (
        <Sheet title="영수증 찍기" onClose={() => setShoot(undefined)}>
          <Chip label="한 장 찍기" selected onPress={() => {
            const from = shoot;
            setShoot(undefined);
            if (from === 'stages') void captureFromStages();
            else void captureReceipt('camera');
          }} />
          <Chip label="길게 찍기 (여러 장)" selected={false} onPress={() => { void startLong(shoot); }} />
          <Ink muted style={receipt.center}>길게 찍기는 한 장에 안 담기는 긴 영수증을 위에서 아래로 이어서 여러 장 찍어요. 원본은 줄이지 않고 그대로 보관해요.</Ink>
        </Sheet>
      )}
      {longRun && (
        <Sheet title={`길게 찍기 · ${longRun.count}장 찍었어요`} onClose={longDone}>
          <Ink muted style={receipt.center}>다음 장은 앞 사진과 위아래가 조금 겹치게 찍어 주세요.</Ink>
          {!!photoError && <Ink style={receipt.center}>{photoError}</Ink>}
          <Chip label={longBusy ? '카메라 여는 중…' : '다음 장 찍기'} selected onPress={() => { void longNext(); }} />
          <Chip label="다 찍었어요 (오리기로)" selected={false} onPress={longDone} />
        </Sheet>
      )}
    </>
  );
  const handledCapture = useRef(0);
  useEffect(() => {
    if (!ready || !launched || !photosLoaded || widgetRequest.id === handledCapture.current) return;
    if (widgetTripId !== state.tripId) {
      enter(openTrip(state, widgetTripId, allIds));
      return;
    }
    handledCapture.current = widgetRequest.id;
    setAtHome(false);
    setAtStages(true);
    if (widgetRequest.kind === 'receipts') openStage('during');
    else void captureFromStages();
  }, [ready, launched, photosLoaded, widgetRequest, state.tripId, widgetTripId]);
  /** 영수증 사진을 지금 정리하지 않고 모아 둔다. */
  const keepReceipts = async (source: PhotoSource) => {
    setMenu(undefined);
    quiet();
    setGallery(true);
    const added = await addPhotos(source);
    if (added.length) update((current) => ({
      inbox: [...current.inbox, ...added.map((p) => p.id)],
      visitPoints: { ...current.visitPoints, ...pointsOf(added) },
    }));
  };
  const dropPending = async (photo: Photo) => {
    if (dropping !== photo.id) return setDropping(photo.id);
    for (const id of state.receiptPhotos[photo.id] ?? []) {
      const related = photos.find((item) => item.id === id);
      if (related && !state.photoLayouts[id] && !(await removePhoto(related))) return;
    }
    if (!(await removePhoto(photo))) return;
    update((current) => ({
      inbox: current.inbox.filter((id) => id !== photo.id),
      inboxFrames: without(current.inboxFrames, photo.id),
      receiptPhotos: without(current.receiptPhotos, photo.id),
      receiptPages: without(current.receiptPages, photo.id),
      visitPoints: without(current.visitPoints, photo.id),
    }));
    setViewing(undefined);
  };
  const editCut = (event: WalletEvent) => {
    const cut = event.id ? state.cuts[event.id] : undefined;
    const photo = photos.find((p) => p.id === cut?.photoId);
    if (!cut || !photo || event.kind !== 'spend') return;
    setEditing({
      photo,
      eventId: event.id,
      draft: {
        date: event.date, time: event.time ?? '', amount: String(event.amount), label: event.memo ?? '', method: event.method, topic: event.topic,
        frame: cut.frame ?? WHOLE,
        store: cut.local ? cut.store : intoFrame(cut.store, cut.frame ?? WHOLE),
        total: cut.totalPhotoId || cut.local ? cut.total : intoFrame(cut.total, cut.frame ?? WHOLE),
        items: cut.local ? cut.items ?? [] : [],
        totalPhotoId: cut.totalPhotoId,
      },
    });
  };

  /** 그 날짜의 기록이 보이는 구역 */
  const sectionFor = (date: string, nextEvents: readonly WalletEvent[], nextPlanDates: readonly string[]) =>
    tripDays(nextEvents, trip, country.currency, nextPlanDates).includes(date) ? `day:${date}` : 'pre';

  const detachReceiptPhoto = (id: string) =>
    update((current) => ({ photoLayouts: without(current.photoLayouts, id) }));

  const archiveOf = (originalId: string, event?: WalletEvent) => ({
    photos: (state.receiptPhotos[originalId] ?? []).flatMap((id) => {
      const photo = photos.find((item) => item.id === id);
      return photo ? [{
        photo,
        attached: !!state.photoLayouts[id]?.page && !cutPhotos.has(id),
        page: (state.receiptPages[originalId] ?? []).includes(id),
        original: cutPhotos.has(id),
      }] : [];
    }),
    error: photoError,
    onRemove: async (photo: Photo) => {
      if (!(await removePhoto(photo))) return false;
      update((current) => {
        const ids = (current.receiptPhotos[originalId] ?? []).filter((id) => id !== photo.id);
        return {
          receiptPhotos: ids.length
            ? { ...current.receiptPhotos, [originalId]: ids }
            : without(current.receiptPhotos, originalId),
          photoLayouts: without(current.photoLayouts, photo.id),
          receiptPages: (() => {
            const pages = (current.receiptPages[originalId] ?? []).filter((id) => id !== photo.id);
            return pages.length ? { ...current.receiptPages, [originalId]: pages } : without(current.receiptPages, originalId);
          })(),
        };
      });
      return true;
    },
    onAdd: async (source: PhotoSource = 'photos') => {
      const added = await addPhotos(source);
      // 카메라로 이어 찍은 것은 긴 영수증의 이어진 장으로 기록한다.
      if (added.length) update((current) => ({
        receiptPhotos: {
          ...current.receiptPhotos,
          [originalId]: [...(current.receiptPhotos[originalId] ?? []), ...added.map((photo) => photo.id)],
        },
        ...(source === 'camera' ? {
          receiptPages: {
            ...current.receiptPages,
            [originalId]: [...(current.receiptPages[originalId] ?? []), ...added.map((photo) => photo.id)],
          },
        } : {}),
      }));
    },
    onMerge: (state.receiptPages[originalId] ?? []).length ? () => {
      const first = photos.find((item) => item.id === originalId);
      const pages = (state.receiptPages[originalId] ?? []).flatMap((id) => photos.find((item) => item.id === id) ?? []);
      if (!first || !pages.length) return;
      setViewing(undefined);
      if (event) setGallery(false);
      setMerging({ photos: [first, ...pages], date: event?.date, event });
    } : undefined,
    onToggleMain: event?.id ? (photo: Photo, attached: boolean) => {
      if (attached) detachReceiptPhoto(photo.id);
      else setLayout(photo.id, {
        ...defaultLayout,
        page: isPrepaid(event) ? 'pre' : sectionFor(event.date, events, planDates),
        anchor: `event:${event.id}`,
        width: 0.65,
      });
    } : undefined,
  });

  const saveCut = ({ date, time, amount, label, method, topic, cut }: CutResult) => {
    const id = editing?.eventId ?? newId();
    const fields = { date, time: time || undefined, amount, method, memo: label || undefined, topic };
    const next: WalletEvent[] = editing?.eventId
      ? events.map((e) => (e.id === id && e.kind === 'spend' ? { ...e, ...fields } : e))
      : [...events, { id, kind: 'spend', currency: country.currency, ...fields }];
    const target = sectionFor(date, next, planDates);
    update((current) => ({
      events: next,
      cuts: { ...current.cuts, [id]: cut },
      photoLayouts: {
        ...current.photoLayouts,
        ...Object.fromEntries((current.receiptPhotos[cut.photoId] ?? []).flatMap((photoId) => {
          const layout = current.photoLayouts[photoId];
          return layout?.anchor === `event:${id}` ? [[photoId, { ...layout, page: target }]] : [];
        })),
        [cut.photoId]: { ...defaultLayout, page: target },
      },
      inbox: current.inbox.filter((photo) => photo !== cut.photoId),
      inboxFrames: without(current.inboxFrames, cut.photoId),
      visitPoints: { ...current.visitPoints, ...pointsOf(editing ? [editing.photo] : []) },
    }));
    const merged = editing?.merged;
    if (merged) {
      update((current) => adoptMerged(current, cut.photoId, merged));
      discardOriginals(merged);
    }
    setEditing(undefined);
    jump(target);
    celebrate();
  };

  const addEvent = (event: WalletEvent, point?: VisitPoint) => {
    const id = newId();
    const next = [...events, { ...event, id }];
    const page = isPrepaid(event) ? 'pre' : sectionFor(event.date, next, planDates);
    update((current) => ({
      events: next,
      ...(point ? { visitPoints: { ...current.visitPoints, [eventPointKey(id)]: point } } : {}),
    }));
    if (tab === 'pre' && (isPrepaid(event) || event.kind === 'openingCash')) {
      setMenu(undefined);
    } else {
      jump(page);
    }
    celebrate();
    return { id, page };
  };
  const addGacha = async (event: WalletEvent, withPhoto: boolean) => {
    const tripId = state.tripId;
    const time = event.date === now ? new Date().toTimeString().slice(0, 5) : undefined;
    const { id, page } = addEvent({ ...event, time });
    if (!withPhoto) return;
    const added = await addPhotos('photos');
    if (!added.length) return;
    const layouts = Object.fromEntries(added.map((photo) => [
      photo.id, { ...defaultLayout, page, anchor: `event:${id}`, width: 0.65 },
    ]));
    update((current) => current.tripId === tripId
      ? { photoLayouts: { ...current.photoLayouts, ...layouts } }
      : { shelf: current.shelf.map((record) => record.id === tripId
        ? { ...record, photoLayouts: { ...record.photoLayouts, ...layouts } } : record) });
  };
  /** 출발일과 여행 일수를 바꾼다. 기록이나 꾸밈이 있는 날짜가 빠지면 이유를 돌려준다. */
  const saveDates = (period: Pick<typeof trip, 'startDate' | 'endDate'>): string | undefined => {
    const datedPages = [
      ...Object.values(state.photoLayouts),
      ...Object.values(state.tapes).map((tape) => tape.layout),
      ...Object.values(state.stamps).map((stamp) => stamp.layout),
    ].flatMap(({ page }) => page?.startsWith('day:') ? [page.slice(4)] : []);
    const occupied = [
      ...events.filter((event) => event.kind === 'spend' && !isPrepaid(event)).map((event) => event.date),
      ...state.plans.filter((plan) => days.includes(plan.date)).map((plan) => plan.date),
      ...Object.keys(state.dayNames),
      ...datedPages,
    ];
    if (occupied.some((date) => date < period.startDate || date > period.endDate)) {
      return '기록이나 꾸밈이 있는 날짜를 포함해 주세요.';
    }
    update((current) => ({ trip: { ...current.trip, ...period } }));
    return undefined;
  };
  const addPlan = (plan: Omit<Plan, 'id'>) => {
    update((current) => ({ plans: [...current.plans, { ...plan, id: newId() }] }));
    // 사전 설정에서 적을 때는 그 화면에 머문다.
    if (tab === 'pre') setMenu(undefined);
    else jump(sectionFor(plan.date, events, [...planDates, plan.date]));
    celebrate();
  };
  /** 일정이나 기록의 시각·이름·금액을 고친다. 시각이 빈 글자면 지운다. */
  const saveRow = (target: { plan: Plan } | { event: WalletEvent }, edit: RowEdit) =>
    update((current) => {
      if ('plan' in target) {
        return {
          plans: current.plans.map((p) => (
            p.id === target.plan.id ? { ...p, time: edit.time, ...(edit.name ? { title: edit.name } : {}) } : p
          )),
        };
      }
      return {
        events: current.events.map((e) => {
          if (e !== target.event && (target.event.id === undefined || e.id !== target.event.id)) return e;
          const { time: _time, ...rest } = e as WalletEvent & { time?: string };
          let next = (edit.time ? { ...rest, time: edit.time } : rest) as WalletEvent;
          if (edit.date) next = { ...next, date: edit.date };
          if (edit.amount !== undefined) next = { ...next, amount: edit.amount };
          if (next.kind === 'exchange' && e.kind === 'exchange' && (edit.rate !== undefined || (edit.amount !== undefined && edit.amount !== e.amount))) {
            // 환율을 고치면 그 환율로, 금액만 고치면 지금 적용된 환율 그대로 낸 원화를 다시 계산한다.
            const applied = edit.rate ?? e.rate ?? (e.krw * rateUnit(e.currency)) / e.amount;
            const { rate: _rate, ...others } = next;
            next = { ...others, krw: wonOf(next.amount, applied, next.currency), ...(edit.rate ? { rate: edit.rate } : e.rate !== undefined ? { rate: e.rate } : {}) };
          }
          if (edit.rate !== undefined && next.kind === 'openingCash') {
            const { rate: _rate, ...others } = next;
            next = (edit.rate === null ? others : { ...others, rate: edit.rate }) as WalletEvent;
          }
          if (edit.topic !== undefined && next.kind === 'spend') {
            const { topic: _topic, ...others } = next;
            next = (edit.topic ? { ...others, topic: edit.topic } : others) as WalletEvent;
          }
          if (edit.method !== undefined && next.kind === 'spend') next = { ...next, method: edit.method };
          if (edit.taxFree !== undefined && next.kind === 'spend') {
            const { taxFree: _taxFree, ...others } = next;
            next = (edit.taxFree ? { ...others, taxFree: true } : others) as WalletEvent;
          }
          if (edit.name !== undefined && next.kind === 'spend') {
            const { memo: _memo, ...others } = next;
            next = (edit.name ? { ...others, memo: edit.name } : others) as WalletEvent;
          }
          return next;
        }),
      };
    });

  /** 가챠 기록을 가챠 입력 형식 그대로 고친다. 사진 붙임과 위치는 id가 같아 그대로 따라온다. */
  const saveGacha = (target: WalletEvent, next: WalletEvent, time: string) =>
    update((current) => ({
      events: current.events.map((e) => {
        if (e !== target && (target.id === undefined || e.id !== target.id)) return e;
        return { ...next, ...(e.id ? { id: e.id } : {}), ...(time ? { time } : {}) } as WalletEvent;
      }),
    }));

  const removeEvent = (event: WalletEvent) => {
    const index = state.events.indexOf(event);
    const cutBefore = state.cuts[event.id ?? ''];
    const pointKey = event.id ? eventPointKey(event.id) : '';
    const pointBefore = pointKey ? state.visitPoints[pointKey] : undefined;
    const inboxBefore = cutBefore ? state.inbox.includes(cutBefore.photoId) : false;
    offerUndo('기록을 지웠어요', (current) => ({
      events: current.events.includes(event) ? current.events : putBack(current.events, event, index < 0 ? current.events.length : index),
      ...(cutBefore && event.id ? { cuts: { ...current.cuts, [event.id]: cutBefore } } : {}),
      ...(pointBefore ? { visitPoints: { ...current.visitPoints, [pointKey]: pointBefore } } : {}),
      ...(cutBefore && !inboxBefore ? {
        inbox: current.inbox.filter((id) => id !== cutBefore.photoId),
        inboxFrames: without(current.inboxFrames, cutBefore.photoId),
      } : {}),
    }));
    update((current) => {
      const { [event.id ?? '']: cut, ...cuts } = current.cuts;
      const remaining = {
        events: current.events.filter((item) => item !== event),
        cuts,
        ...(event.id ? { visitPoints: without(current.visitPoints, eventPointKey(event.id)) } : {}),
      };
      // 뒷면 사진이 없어도 원본은 꾸미기 사진으로 새어 나오지 않게 정리할 영수증으로 돌려보낸다.
      if (!cut) return remaining;
      return {
        ...remaining,
        inbox: [...new Set([...current.inbox, cut.photoId])],
        inboxFrames: { ...current.inboxFrames, [cut.photoId]: cut.frame ?? WHOLE },
      };
    });
  };

  const removePlan = (plan: Plan) => {
    const index = state.plans.findIndex((p) => p.id === plan.id);
    offerUndo('일정을 지웠어요', (current) => ({
      plans: current.plans.some((p) => p.id === plan.id) ? current.plans : putBack(current.plans, plan, index < 0 ? current.plans.length : index),
    }));
    update((current) => ({ plans: current.plans.filter((p) => p.id !== plan.id) }));
  };
  const removePacking = (id: string) => {
    const index = state.packing.findIndex((item) => item.id === id);
    const item = state.packing[index];
    if (item) offerUndo('준비물을 지웠어요', (current) => ({ packing: putBack(current.packing, item, index) }));
    update((current) => ({ packing: current.packing.filter((p) => p.id !== id) }));
  };
  const removeMember = (id: string) => {
    const index = state.members.findIndex((m) => m.id === id);
    const member = state.members[index];
    if (member) offerUndo('친구를 지웠어요', (current) => ({ members: putBack(current.members, member, index) }));
    update((current) => ({ members: current.members.filter((m) => m.id !== id) }));
  };

  const aboutOf = (e: WalletEvent) => {
    // 환전과 환율을 적은 준비한 현금은 적어 둔 환율을 보인다.
    const noted = rateNote(e);
    if (noted !== null) return noted;
    if (e.kind === 'spend') return myShareOf(e) === 0 ? null : wonNote(events, e);
    const krw = e.kind === 'openingCash' && e.amount !== 0 ? approxKrw(events, e.currency, e.amount) : null;
    return krw === null ? null : `약 ${formatMoney(krw, 'KRW')}`;
  };

  // 이 함수가 만드는 요소는 ThemeContext 안에서 그려지므로 같은 테마를 쓴다.
  const actionsFor = (photosAt: (anchor: string) => ReactNode[], readOnly = preview): TimelineActions => ({
    readOnly,
    locked: decorating,
    about: aboutOf,
    splitNote: (e) => {
      const note = splitNote(state.members, e, state.myName);
      // 줄의 금액은 내 몫이라 전체 금액을 여기에 적는다.
      return note && `${note} · 전체 ${formatMoney(e.amount, e.currency)}`;
    },
    receiptCut: (e) => {
      const cut = e.id ? state.cuts[e.id] : undefined;
      const original = photos.find((p) => p.id === cut?.photoId);
      return cut && original && (
        <CutCard
          key={`cut-${e.id}`}
          photo={original}
          totalPhoto={photos.find((p) => p.id === cut.totalPhotoId)}
          cut={cut}
          mode={mode}
          cell={dotCell}
          label={(e.kind === 'spend' && e.memo) || ''}
          amount={formatMoney(myShareOf(e), e.currency)}
          about={aboutOf(e)}
          readOnly={readOnly || decorating}
          onOpen={() => setViewing(e.id)}
        />
      );
    },
    // 사진 위치를 잴 수 있게 감싸지 않고 구역에 바로 놓는다.
    eventPhotos: (e) => photosAt(`event:${e.id}`),
    onRemoveEvent: removeEvent,
    onBill: (e, won) => update((current) => ({ events: setBilled(current.events, e.id ?? '', won) })),
    onToggleDone: (plan) =>
      update((current) => ({ plans: current.plans.map((p) => (p.id === plan.id ? { ...p, done: !p.done } : p)) })),
    onRemovePlan: removePlan,
    onEditPlan: (plan) => setMenu({ type: 'editRow', plan }),
    onEditEvent: (event) => setMenu({ type: 'editRow', event }),
  });

  const receipts = receiptsOf(events, state.cuts, photos.map((p) => p.id));
  const viewed = receipts.find((r) => r.event.id === viewing);
  const pendingPhotos = pendingOf(state.inbox, photos.map((p) => p.id)).map((id) => photos.find((p) => p.id === id)!);
  const viewedPending = pendingPhotos.find((p) => p.id === viewing);
  const photoOf = (id: string) => photos.find((p) => p.id === id)!;
  const receiptTitle = (memo?: string) => memo || '영수증';

  // 저장한 내용을 읽기 전에 입력하면 덮어써질 수 있어 잠시 기다린다.
  // 고정한 여행으로 갈 때는 목록이 잠깐 보이지 않게 정할 때까지 기다린다.
  if (!ready || (!launched && pinnedTrip(state))) return <Loading screen={theme.screen} paper={theme.paper} ink={theme.ink} />;

  const hasPre = () => {
    const data = dataFor('pre');
    const { first, second } = pageLists(data);
    return first.length + second.length + pagePlans(data).length + photosOn('pre').length + tapesOn('pre').length + stampsOn('pre').length > 0;
  };
  const shownIds =
    scheduleReceipt ? rollIds.filter((id) => id.startsWith('day:') ? scheduleReceiptDay === null || id === `day:${scheduleReceiptDay}` :
      scheduleReceiptDay === null && pagePlans(dataFor(id)).length > 0)
    : share === 'all' ? rollIds.filter((id) => id !== 'pre' || hasPre())
    : share !== null ? [share]
    : view === 'now' ? ['now']
    : tab !== 'all' ? [tab]
    : rollIds;

  // 미리보기에서는 기울이거나 밖으로 붙인 것이 담기도록 종이 둘레에 여백을 둔다.
  const margins = (() => {
    if (!preview || !paperWidth) return null;
    const boxes: Box[] = shownIds.flatMap((section) => {
      const top = offsetOf(shownIds, section);
      const items = [
        ...photosOn(section).map((p) => ({ id: p.id, layout: layoutOf(p.id) })),
        ...tapesOn(section).map(([id, tape]) => ({ id, layout: tape.layout })),
        ...stampsOn(section).map(([id, stamp]) => ({ id, layout: stamp.layout })),
      ];
      return items.map(({ id, layout }) => {
        const measured = photoBox.current.get(id) ?? { y: 0, height: 0 };
        const inline = layout.placement === 'inline';
        return {
          x: inline ? (1 - layout.width) / 2 : layout.x,
          y: (top + (inline ? measured.y : layout.y * paperWidth)) / paperWidth,
          width: layout.width,
          height: measured.height / paperWidth,
          rotation: layout.rotation,
        };
      });
    });
    const height = offsetOf([...shownIds, 'foot'], 'foot') + (heights.foot ?? 0);
    return frameMargins(boxes, height / paperWidth);
  })();

  const openPreview = (scope: string) => {
    quiet();
    setMenu(undefined);
    setSaveError('');
    pending.current = null;
    setShare(scope);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const closePreview = () => {
    setShare(null);
    if (scheduleReceipt) setMenu({ type: 'scheduleReceiptDates' });
    if (!atStages && view === 'roll') jump(focus);
  };
  const openSticker = async () => {
    if (saving) return;
    if (!scheduleReceipt) { setStickering(true); return; }
    setSaving(true);
    setSaveError('');
    try {
      const { uri, width, height } = await captureImage(frame);
      if (!(width > 0 && height > 0)) throw new Error('일정 영수증의 크기를 확인하지 못했습니다.');
      setScheduleSticker({ name: '일정 영수증', uri, ratio: width / height });
      setStickering(true);
    } catch (problem) {
      setSaveError(problem instanceof Error ? `사진에 붙일 이미지를 만들지 못했습니다 (${problem.message.slice(0, 80)})` : '사진에 붙일 이미지를 만들지 못했습니다');
    } finally {
      setSaving(false);
    }
  };
  const save = async () => {
    setSaving(true);
    setSaveError('');
    try {
      await saveImage(frame, `receipt-cut-${(share ?? 'all').replace('day:', '')}`);
    } catch (error) {
      // 원인을 알 수 있게 오류 내용을 짧게 붙인다.
      const reason = error instanceof Error && error.message ? ` (${error.message.slice(0, 80)})` : '';
      setSaveError(`이미지를 저장하지 못했습니다${reason}`);
    }
    setSaving(false);
  };

  const savePdfFile = async () => {
    setSaving(true);
    setSaveError('');
    try {
      const height = await new Promise<number>((resolve) => {
        if (!frame.current) resolve(0);
        else frame.current.measure((_x, _y, _width, h) => resolve(h));
      });
      // 덮개가 화면에 반영될 때까지 기다린다.
      const settle = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 60))));
      const clip: SliceClip | undefined = Platform.OS === 'web' ? undefined : {
        box: clipBox,
        height,
        show: async (top, h) => { setClipView({ top, height: h }); await settle(); },
        reset: async () => { setClipView(null); await settle(); },
      };
      // 종이 둘레의 여백(삐져나온 사진 자리)은 빼고 종이 모양만 남긴다.
      const paper: PaperBox | undefined = margins && height > 0
        ? {
            left: margins.left / (1 + margins.left + margins.right),
            right: (1 + margins.left) / (1 + margins.left + margins.right),
            top: (previewPaperWidth * margins.top) / height,
            bottom: 1 - (previewPaperWidth * margins.bottom) / height,
          }
        : undefined;
      await savePdf(frame, `receipt-cut-${(share ?? 'all').replace('day:', '')}`, clip, paper);
    } catch (error) {
      const reason = error instanceof Error && error.message ? ` (${error.message.slice(0, 80)})` : '';
      setSaveError(`PDF를 저장하지 못했습니다${reason}`);
    }
    setSaving(false);
  };

  const deleteTrip = async (id: string) => {
    const nextId = `trip-${newId()}`;
    const { change, photoIds } = dropTrip(state, id, allIds, nextId);
    for (const photoId of photoIds) {
      const photo = allPhotos.find((p) => p.id === photoId);
      if (photo && !(await removePhoto(photo))) return false;
    }
    if (id === state.tripId) {
      // 지운 여행의 화면 상태를 남기지 않고 목록에 머문다.
      enter(change);
      setAtHome(true);
    } else {
      update((current) => dropTrip(current, id, allIds, nextId).change);
    }
    return true;
  };

  if (atHome) {
    return (
      <ThemeContext.Provider value={theme}>
        <Home
          {...listTrips(state, allIds)}
          busy={!photosLoaded}
          notice={notice || photoError}
          pinnedId={state.pinnedId}
          onPin={(id) => update(() => ({ pinnedId: id }))}
          onBack={back}
          onForward={onForward}
          onNew={(setup) => {
            const started = startTrip(state, allIds, `trip-${newId()}`);
            enter(Object.keys(setup).length ? { ...started, trip: { ...(started.trip ?? state.trip), ...setup } } : started);
          }}
          onOpen={(id) => enter(openTrip(state, id, allIds))}
          onDelete={deleteTrip}
          onMakeCurrent={(id) => update(() => ({ currentId: id }))}
          backupOpen={backupOpen}
          onBackup={() => setBackupOpen(true)}
        />
        {backupOpen && <TravelBackup state={state} photos={allPhotos} onSave={saveRestore} onPhotos={appendPhotos} onClose={() => setBackupOpen(false)} />}
        <StatusBar style="dark" />
      </ThemeContext.Provider>
    );
  }

  if (merging && !editing) {
    return (
      <ThemeContext.Provider value={theme}>
        <ReceiptMerge pages={merging.photos} onMerge={mergeReceipt} onCancel={cancelMerge} saveError={photoError} />
        <StatusBar style="dark" />
      </ThemeContext.Provider>
    );
  }

  if (menu?.type === 'expenseShare') {
    return (
      <ThemeContext.Provider value={theme}>
        <ExpenseShare days={days} dayNames={state.dayNames} events={events} currency={country.currency} tripTitle={trip.title}
          onTotal={() => openPreview('total')} onClose={() => setMenu(atStages ? undefined : { type: 'share' })} />
      </ThemeContext.Provider>
    );
  }

  if (menu?.type === 'scheduleReceiptDates') {
    const openScheduleReceipt = (date: string | null) => {
      setScheduleReceiptDay(date);
      openPreview('schedule-receipt');
    };
    return (
      <ThemeContext.Provider value={theme}>
        <ShareDateScreen title="꾸민 일정 영수증 저장" onBack={() => setMenu({ type: 'share' })}>
          <Chip label="전체 일정" selected onPress={() => openScheduleReceipt(null)} tall />
          <Ink accessibilityRole="header" style={receipt.bold}>일자별 일정</Ink>
          {days.map((day) => (
            <Chip key={day} label={state.dayNames[day] ? `${state.dayNames[day]} · ${day}` : dayText(state.dayNames, days, day)} selected={false} onPress={() => openScheduleReceipt(day)} tall />
          ))}
        </ShareDateScreen>
      </ThemeContext.Provider>
    );
  }

  if (menu?.type === 'scheduleShare') {
    return (
      <ThemeContext.Provider value={theme}>
        <ScheduleShare plans={state.plans} days={days}
          pieces={receipts.map(({ event }) => ({ id: event.id, date: event.date, time: event.time ?? '', name: receiptTitle(event.memo) }))} dayNames={state.dayNames} date={shareDay}
          tripTitle={trip.title} onClose={() => setMenu({ type: 'share' })} />
      </ThemeContext.Provider>
    );
  }

  if (atStages && !preview) {
    return (
      <ThemeContext.Provider value={theme}>
        <EdgeBack key={stageScreen ?? 'stages'} enabled={!capturingFromStages && stageScreen !== 'pre' && stageScreen !== 'visits' && stageScreen !== 'barcode'}
          onBack={backFromStage} onForward={onForward}>
        {stageScreen === 'pre' ? (
          <PreSetupPage
            country={country}
            title={trip.title}
            onSaveTitle={(title) => update((current) => ({ trip: { ...current.trip, title: title || undefined } }))}
            destination={destination}
            region={trip.region}
            days={days}
            tripStart={trip.startDate}
            today={now}
            events={events}
            plans={state.plans}
            members={state.members}
            myName={state.myName}
            packing={state.packing}
            onAddPacking={(text) => update((current) => current.packing.length >= MAX_PACKING ? {} : { packing: [...current.packing, { id: newId(), text, done: false }] })}
            onTogglePacking={(id) => update((current) => ({ packing: current.packing.map((item) => (item.id === id ? { ...item, done: !item.done } : item)) }))}
            onRemovePacking={removePacking}
            onBack={backFromStage}
            onSaveRegion={(region) => update((current) => ({ trip: { ...current.trip, region: region || undefined } }))}
            onAddEvent={(event) => update(() => ({ events: [...events, { ...event, id: newId() }] }))}
            onAddPlan={(plan) => update((current) => ({ plans: [...current.plans, { ...plan, id: newId() }] }))}
            onRemovePlan={removePlan}
            onRemoveEvent={removeEvent}
            onSaveRow={saveRow}
            onSaveDates={saveDates}
          />
        ) : stageScreen === 'total' ? (
          <TripSettlement currency={country.currency} events={events} trip={trip} dayNames={state.dayNames} memories={state.memories}
            dataFor={dataFor} actions={actionsFor(() => [], true)}
            onBack={backFromStage} onShare={() => setMenu({ type: 'expenseShare' })}
            onAddMemory={(text) => update((current) => current.memories.length >= MAX_MEMORIES ? {} : { memories: [...current.memories, { id: newId(), text }] })}
            onRemoveMemory={(id) => update((current) => ({ memories: current.memories.filter((m) => m.id !== id) }))}
            onSaveReview={(review, rating) => update((current) => {
              const { review: _review, rating: _rating, ...rest } = current.trip;
              return { trip: { ...rest, ...(review ? { review } : {}), ...(rating ? { rating } : {}) } };
            })} />
        ) : stageScreen === 'visits' ? (
          <TripVisits
            visits={sortVisits([...visitsOf(receipts, state.visitPoints), ...manualVisitsOf(events, state.cuts, state.visitPoints), ...unplacedSpendsOf(events, state.cuts, state.visitPoints)])}
            mapStart={Object.values(state.visitPoints).slice(-1)[0]}
            onSetPoint={(key, point) => update((current) => ({
              visitPoints: point ? { ...current.visitPoints, [key]: point } : without(current.visitPoints, key),
            }))}
            onBack={backFromStage} />
        ) : stageScreen === 'barcode' ? (
          <TripBarcodeEditor value={trip.barcodeText} onBack={() => setStageScreen(undefined)} onSave={(text) => {
            update((current) => ({ trip: { ...current.trip, barcodeText: text || undefined } }));
            setStageScreen(undefined);
          }} />
        ) : stageScreen === 'widget' ? (
          <WidgetPreview snapshot={widgetSnapshot(events, country.currency, theme)}
            capturing={capturingFromStages} notice={photoError}
            onBack={backFromStage} onCapture={captureFromStages} onReceipts={() => openStage('during')} />
        ) : <TripStages title={trip.title} destination={destination}
          period={trip.startDate ? `${trip.startDate} ~ ${trip.endDate}` : ''}
          capturing={capturingFromStages} notice={photoError}
          onBack={backFromStage} onOpen={openStage} onCapture={() => setShoot('stages')}
          onBarcode={() => { setForwardScreens([]); setStageScreen('barcode'); }}
          onPreviewWidget={() => { setForwardScreens([]); setStageScreen('widget'); }} />}
        <StatusBar style="dark" />
        </EdgeBack>
        {shootSheets}
        {undoToast}
      </ThemeContext.Provider>
    );
  }

  if (editing) {
    return (
      <ThemeContext.Provider value={theme}>
        <MyEmoticons.Provider value={state.myEmoticons}>
        <CutEditor
          photo={editing.photo}
          pages={(state.receiptPages[editing.photo.id] ?? []).flatMap((id) => photos.find((p) => p.id === id) ?? [])}
          initial={editing.draft}
          onSave={saveCut}
          onKeep={editing.eventId ? undefined : (frame) => keepForLater(editing.photo.id, frame)}
          onBack={editing.merged || (state.receiptPages[editing.photo.id] ?? []).length ? () => {
            // 합치기 화면으로 돌아간다. 합쳐서 만든 사진은 버리고 원본으로 다시 맞춘다.
            const ids = editing.merged?.originals
              ?? [editing.photo.id, ...(state.receiptPages[editing.photo.id] ?? [])];
            const list = ids.flatMap((id) => photos.find((p) => p.id === id) ?? []);
            if (editing.merged) void removePhoto(editing.photo);
            const event = editing.eventId ? events.find((e) => e.id === editing.eventId) : undefined;
            setEditing(undefined);
            if (list.length > 1) setMerging({ photos: list, date: editing.draft.date, event });
          } : undefined}
          onCancel={() => {
            // 합쳐서 만든 사진은 확정 전이라 버리고, 원본은 그대로 둔다.
            if (editing.merged) {
              void removePhoto(editing.photo);
              if (!editing.eventId) toInbox(editing.merged.firstId);
            } else if (!editing.eventId && (editing.fresh || (state.receiptPages[editing.photo.id] ?? []).length)) {
              toInbox(editing.photo.id);
            }
            setEditing(undefined);
            jump(view === 'now' ? 'now' : focus);
          }}
        />
        </MyEmoticons.Provider>
      </ThemeContext.Provider>
    );
  }

  if (friends) {
    return (
      <ThemeContext.Provider value={theme}>
        <FriendsScreen
          members={state.members}
          myName={state.myName}
          onRename={(myName) => update(() => ({ myName }))}
          events={events}
          onAdd={(name) => update((current) => ({ members: [...current.members, { id: `friend-${newId()}`, name }] }))}
          onRemove={removeMember}
          onSplit={(eventId, split) =>
            update((current) => ({ events: current.events.map((e) => (e.id === eventId && e.kind === 'spend' ? { ...e, split, settled: undefined } : e)) }))
          }
          onSettle={(eventId, settled) =>
            update((current) => ({ events: current.events.map((e) => (e.id === eventId && e.kind === 'spend' && e.split ? { ...e, settled: settled || undefined } : e)) }))
          }
          onClose={() => {
            setFriends(false);
            jump(view === 'now' ? 'now' : focus);
          }}
        />
      {undoToast}
      </ThemeContext.Provider>
    );
  }

  if (stickering) {
    const selectedDay = share?.startsWith('day:') ? share.slice(4) : undefined;
    const scope = share === 'all' ? 'whole' : selectedDay ? 'day' : 'any';
    const choices = scheduleSticker ? [] : stickerChoices(state, photos, days, country.currency, selectedDay ?? suggested, scope);
    return (
      <ThemeContext.Provider value={theme}>
        <StickerScreen
          choices={choices}
          fixedImage={scheduleSticker}
          fixedChoice={scope === 'whole'}
          hideMoney={hideMoney}
          onHideMoney={scheduleSticker ? undefined : () => setHideMoney((on) => !on)}
          onClose={() => {
            // 영수증 화면을 다시 그리므로 공유 미리보기는 닫는다.
            setStickering(false);
            setScheduleSticker(undefined);
            if (!scheduleReceipt) closePreview();
          }}
        />
      </ThemeContext.Provider>
    );
  }

  const panel = [styles.sheet, { backgroundColor: theme.paper }];

  const section = (id: string, index: number) => {
    const data = dataFor(id);
    // 일정 영수증에도 꾸미기로 붙인 사진·테이프·이모티콘을 그대로 보인다.
    const own = photosOn(id);
    const tapes = tapesOn(id);
    const date = id.startsWith('day:') ? id.slice(4) : '';
    // 일정 영수증에 나오는 줄: 일정과, 이름이 있거나 오려 둔 영수증이 있는 지출
    const scheduleItems = scheduleReceipt && date
      ? dayItems(events, state.plans, date, country.currency).filter((item) =>
        item.kind === 'plan' || (item.event.kind === 'spend' && (!!item.event.memo?.trim() || !!(item.event.id && state.cuts[item.event.id]))))
      : [];
    // 일정 영수증에 없는 줄 밑에 끼워 둔 사진·이모티콘은 가장 가까운 줄 밑에 보인다(맨 아래로 보내지 않는다).
    const anchors = scheduleReceipt
      ? ['top', ...scheduleItems.flatMap((item) => item.kind === 'plan' ? [] : [`event:${item.event.id}`]), 'records', 'totals', 'bottom']
      : anchorsOn(id);
    const stamps = stampsOn(id);
    const fullAnchors = anchorsOn(id);
    const resolveAnchor = (layout: PhotoLayout) => {
      if (anchors.includes(layout.anchor) || !scheduleReceipt) return anchorOf(layout, anchors);
      const at = fullAnchors.indexOf(layout.anchor);
      if (at < 0) return 'records';
      // 원래 자리에서 가까운 순으로 보이는 줄을 찾는다. 같은 거리면 위쪽 줄이 먼저다.
      for (let gap = 1; gap < fullAnchors.length; gap++) {
        for (const i of [at - gap, at + gap]) {
          const near = fullAnchors[i];
          if (near?.startsWith('event:') && anchors.includes(near)) return near;
        }
      }
      // 보이는 줄이 하나도 없으면 일정 줄 바로 아래에 둔다.
      return 'records';
    };
    const inlineAt = (layout: PhotoLayout, anchor: string) => layout.placement === 'inline' && resolveAnchor(layout) === anchor;
    // 글 사이에 넣은 사진과 이모티콘
    const photosAt = (anchor: string) => [
      ...own.filter((p) => inlineAt(layoutOf(p.id), anchor)).map(placed),
      ...stamps.filter(([, stamp]) => inlineAt(stamp.layout, anchor)).map(placedStamp),
    ];
    const actions = actionsFor(photosAt);
    const folded = id === 'pre' && !preview && !preOpen;
    const holdsSelected = own.some((p) => p.id === selectedId) || [...tapes, ...stamps].some(([key]) => key === selectedId);
    const scheduleContent = () => {
      return date ? timelineRows(scheduleItems, actions, (event, timed) => {
        // 오려 둔 영수증이 있으면 상호 조각을 이름 아래에 함께 보인다.
        const cut = event.id ? state.cuts[event.id] : undefined;
        const original = cut && photos.find((p) => p.id === cut.photoId);
        return <StoreNameRow event={event} timed={timed} piece={cut && original ? <StoreCutImage photo={original} cut={cut} mode={mode} /> : undefined} />;
      })
        : pagePlans(data).map((plan) => <PlanRow key={plan.id} plan={plan} actions={actions} date={plan.date.slice(5)} />);
    };
    // 아래로 삐져나온 사진이 다음 구역에 가리지 않도록 위 구역을 앞에 둔다.
    const zIndex = marker?.at === id ? 101 : holdsSelected ? 100 : shownIds.length - index;

    return (
      <View key={id} style={[styles.section, { zIndex }]} onLayout={(e) => measure(id, e.nativeEvent.layout.height)}>
        <Rule />
        {id === 'pre' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="사전비용 접고 펴기"
            accessibilityState={{ expanded: !folded }}
            disabled={preview || decorating}
            onPress={() => setPreChoice(!preOpen)}
            style={styles.preToggle}
          >
            <Ink style={[receipt.title, styles.preTitle, { color: theme.accent }]}>{scheduleReceipt ? '출발 전' : `사전비용${preview ? '' : folded ? ' ▸' : ' ▾'}`}</Ink>
          </Pressable>
        ) : (
          <>
            <Ink style={[receipt.title, { color: theme.accent }]}>
              {date ? dayLabel(days, date) : scheduleReceipt ? '여행 마무리' : sectionLabel(id, days)}
            </Ink>
            {!!date && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${dayLabel(days, date)} 일자 적기`}
                disabled={preview || decorating}
                onPress={() => setMenu({ type: 'dayName', date })}
              >
                <Ink style={receipt.center}>{dayText(state.dayNames, days, date)}</Ink>
              </Pressable>
            )}
            {id === 'total' && !scheduleReceipt && <Ink style={receipt.center}>총 여행 경비</Ink>}
          </>
        )}
        {folded ? (
          [...runWallet(events.filter(isPrepaid))].map(([currency, w]) => (
            <Row key={currency} label={`사전비용 (${currency})`} value={formatMoney(w.prepaidSpent, currency)} />
          ))
        ) : (
          <>
            {photosAt('top')}
            {scheduleReceipt ? <>
              {scheduleContent()}
              {photosAt('records')}
              {photosAt('totals')}
            </> : <PageBody
              {...data}
              entries={(list) => list.map((e) => (
                <EventRow key={e.id} event={e} actions={actions} dated={id === 'pre'} timed={list.some((item) => !!item.time)} />
              ))}
              photosAt={photosAt}
              timeline={(items) => timelineRows(items, actions)}
              schedule={(list) =>
                list.map((plan) => (
                  <PlanRow key={plan.id} plan={plan} actions={actions} date={plan.date.slice(5)} />
                ))
              }
            />}
            {photosAt('bottom')}
            {own.filter((p) => layoutOf(p.id).placement === 'float').map(placed)}
            {tapes.map(placedTape)}
            {stamps.filter(([, stamp]) => stamp.layout.placement === 'float').map(placedStamp)}
          </>
        )}
        {!preview && marker?.at === id && paperWidth > 0 && (
          <MarkerLayer
            page={id}
            color={marker.color}
            mode={mode}
            paperWidth={paperWidth}
            onDrawing={setDrawing}
            onDraw={(tape) => {
              const tapeId = `tape-${newId()}`;
              setTape(tapeId, tape);
              setStrokes((list) => [...list, tapeId]);
            }}
          />
        )}
      </View>
    );
  };

  const previewPaperWidth = share === 'total' ? Math.min(COMPACT_RECEIPT_MAX_WIDTH, (viewportWidth - 28) * 0.88) : paperWidth;
  const frameStyle = preview
    ? margins && {
        width: previewPaperWidth * (1 + margins.left + margins.right),
        paddingLeft: previewPaperWidth * margins.left,
        paddingRight: previewPaperWidth * margins.right,
        paddingTop: previewPaperWidth * margins.top,
        paddingBottom: previewPaperWidth * margins.bottom,
        // 배경색을 두지 않아 종이 바깥과 삐져나온 사진 둘레가 투명하게 저장된다.
      }
    : styles.editFrame;

  const selected = preview ? undefined : photos.find((p) => p.id === selectedId && !cutPhotos.has(p.id));
  const selectedTape = preview ? undefined : Object.entries(state.tapes).find(([id]) => id === selectedId);
  const selectedStamp = preview ? undefined : Object.entries(state.stamps).find(([id]) => id === selectedId);
  const lastDay = days[days.length - 1];
  const lastData = dataFor(`day:${lastDay}`);
  // 실수로 더한 일차는 비어 있을 때만 지울 수 있다.
  const removable = days.length > 1 &&
    pageLists(lastData).first.length + pageLists(lastData).second.length + pagePlans(lastData).length +
    photosOn(`day:${lastDay}`).length + tapesOn(`day:${lastDay}`).length + stampsOn(`day:${lastDay}`).length === 0;
  const lastId = shownIds[shownIds.length - 1];
  // 마지막 구역도 화면 위쪽까지 올릴 수 있게 아래를 비운다.
  const tail = preview || view === 'now' || tab !== 'all' ? 0 : Math.max(0, viewport - (heights[lastId] ?? 0) - (heights.foot ?? 0) - 40);

  return (
    <ThemeContext.Provider value={theme}>
      <MyEmoticons.Provider value={state.myEmoticons}>
      <EdgeBack enabled={view === 'roll' && !menu && !preview && !viewing && !gallery && !decorating}
        onBack={backFromReceipt}>
      <View
        style={[styles.screen, { backgroundColor: theme.screen }]}
        {...(Platform.OS === 'web' ? { onPointerDown: closeOpenRow } : { onTouchStart: closeOpenRow })}
      >
        {!preview && (
          <TopBar
            days={days}
            tab={view === 'now' ? '' : tab}
            events={events}
            today={now}
            onTab={openTab}
            onEdit={() => { quiet(); setMenu({ type: 'edit' }); }}
            onShare={() => { quiet(); setMenu({ type: 'share' }); }}
            onSettle={() => jump('now')}
            onHome={backFromReceipt}
          />
        )}
        <ScrollView
          ref={scroll}
          {...inputScroll}
          style={styles.screen}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={32}
          onScroll={(e) => follow(e.nativeEvent.contentOffset.y)}
          onScrollBeginDrag={() => (pending.current = null)}
          onLayout={(e) => {
            setViewport(e.nativeEvent.layout.height);
            revealInput();
          }}
          onContentSizeChange={applyJump}
          // 웹은 touchAction이 스크롤을 막는다. 스크롤을 끄면 스크롤바가 사라져 종이 폭이 달라진다.
          scrollEnabled={Platform.OS === 'web' || (!drawing && !draggingPhoto)}
        >
          {!preview && (!!notice || !!photoError) && (
            <View style={[panel, styles.padded]}>
              {!!notice && <Ink style={[receipt.center, { color: theme.error }]}>{notice}</Ink>}
              {!!photoError && <Ink style={[receipt.center, { color: theme.error }]}>{photoError}</Ink>}
            </View>
          )}
          {!preview && view === 'now' && (
            <View style={[panel, styles.padded]}>
              <Chip label="← 여행 영수증으로" selected={false} onPress={() => (tab === 'all' ? jump(inRoll) : openTab(tab))} />
              <SettlePicker days={days} pick={pick} selection={selection} onChange={setPick} />
            </View>
          )}
          {!preview && view === 'roll' && tab !== 'pre' && tab !== 'total' && pendingPhotos.length > 0 && (
            <View style={[panel, styles.padded]}>
              <Chip
                label={`정리할 영수증 ${pendingPhotos.length}장 ▸`}
                selected={false}
                onPress={() => {
                  quiet();
                  setGallery(true);
                }}
              />
            </View>
          )}

          <HideMoney.Provider value={preview && hideMoney}>
            <View ref={clipBox} collapsable={false} style={[styles.clipBox, clipView && { height: clipView.height, overflow: 'hidden' }]}>
            <View ref={frame} collapsable={false} style={[frameStyle, clipView && { marginTop: -clipView.top }]}>
              <View style={preview ? { width: previewPaperWidth } : styles.sheet}>
                <View style={{ backgroundColor: theme.paper }} onLayout={(e) => setPaperWidth(e.nativeEvent.layout.width)}>
                  <View style={styles.head} onLayout={(e) => measure('head', e.nativeEvent.layout.height)}>
                    <Ink style={[receipt.title, { color: theme.accent }]}>RECEIPT CUT</Ink>
                    {/* 제목이 비어도 공유 이미지에서 자리는 남겨, 머리 위에 붙인 것이 어긋나지 않게 한다. */}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="여행 제목 적기"
                      disabled={preview || decorating}
                      onPress={() => setMenu({ type: 'title' })}
                      style={preview && !trip.title && styles.unseen}
                    >
                      {trip.title ? (
                        <Ink style={[receipt.center, styles.tripTitle]}>{trip.title}</Ink>
                      ) : (
                        <Ink muted style={receipt.center}>여행 제목 적기</Ink>
                      )}
                    </Pressable>
                    <Ink style={receipt.center}>
                      {`${trip.region ? destination : `${destination} 여행`} · 통화 ${country.currency}`}
                    </Ink>
                  </View>
                  {shownIds.map(section)}
                  <View style={styles.foot} onLayout={(e) => measure('foot', e.nativeEvent.layout.height)}>
                    <Rule />
                    {/* 총 경비까지 담긴 영수증은 여행 영수증의 인사로 끝낸다. */}
                    <Ink style={receipt.center}>
                      {ROLLCUT_FACE} {shownIds.includes('total') || shownIds.includes(`day:${days[days.length - 1]}`) ? 'THANK YOU' : 'SEE YOU TOMORROW'}
                    </Ink>
                    <Barcode />
                  </View>
                </View>
                <TornEdge width={preview ? previewPaperWidth : paperWidth} color={theme.paper} />
              </View>
            </View>
            </View>
          </HideMoney.Provider>
          <View style={{ height: tail }} />
        </ScrollView>

        {preview && (
          <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
            <Ink muted style={receipt.center}>종이 바깥은 투명한 PNG로 저장됩니다</Ink>
            {!!saveError && <Ink style={[receipt.center, { color: theme.error }]}>{saveError}</Ink>}
            {hideMoney && shownIds.some((id) => photosOn(id).length > 0) && (
              <Ink muted style={receipt.center}>넣은 사진에 찍힌 금액은 가려지지 않으니 확인하세요.</Ink>
            )}
            <View pointerEvents={saving ? 'none' : 'auto'} style={styles.chips}>
              <Chip label="금액 숨기기" selected={hideMoney} onPress={() => setHideMoney((on) => !on)} />
              {!scheduleReceipt && <Chip label="예정 일정 포함" selected={withPending} onPress={() => setWithPending((on) => !on)} />}
              <Chip label={saving ? '저장 중…' : '이미지 저장'} selected onPress={() => !saving && save()} />
              <Chip label="PDF로 저장" selected={false} onPress={() => !saving && savePdfFile()} />
              <Chip label="스티커로 붙여넣기" selected={false} onPress={() => { void openSticker(); }} />
              <Chip label="돌아가기" selected={false} onPress={closePreview} />
            </View>
          </View>
        )}
        {!preview && marker !== null && (
          <MarkerBar
            color={marker.color}
            mode={mode}
            onColor={(color) => setMarker({ ...marker, color })}
            onUndo={
              strokes.length
                ? () => {
                    removeTape(strokes[strokes.length - 1]);
                    setStrokes((list) => list.slice(0, -1));
                  }
                : null
            }
            onDone={quiet}
          />
        )}
        {selectedTape && (
          <TapeToolbar
            tape={selectedTape[1]}
            mode={mode}
            onChange={(tape) => setTape(selectedTape[0], tape)}
            onRemove={() => {
              removeTape(selectedTape[0]);
              setSelectedId(undefined);
            }}
            onDone={quiet}
          />
        )}
        {!preview && saved > 0 && (
          <View style={styles.toastSpot} pointerEvents="none">
            <View style={[styles.toast, { backgroundColor: theme.paper, borderColor: theme.accent }]} accessibilityLiveRegion="polite">
              <Ink style={receipt.center}>기록 완료 {rollcutFaces.saved}</Ink>
            </View>
          </View>
        )}
        {selectedStamp && (
          <StampToolbar
            layout={selectedStamp[1].layout}
            currentY={currentY(selectedStamp[0])}
            tone={selectedStamp[1].tone}
            onTone={(tone) => setStamp(selectedStamp[0], { ...selectedStamp[1], tone })}
            rating={ratingOf(selectedStamp[1].text)}
            onRate={(rating) => setStamp(selectedStamp[0], { ...selectedStamp[1], text: starsText(rating) })}
            onChange={(layout) => setStamp(selectedStamp[0], { ...selectedStamp[1], layout })}
            onStep={(step) => {
              const [id, stamp] = selectedStamp;
              setStamp(id, { ...stamp, layout: stepped(stamp.layout, shownOn(stamp.layout), step) });
            }}
            onRemove={() => {
              removeStamp(selectedStamp[0]);
              setSelectedId(undefined);
            }}
            onDone={quiet}
          />
        )}
        {selected && (
          <PhotoToolbar
            layout={layoutOf(selected.id)}
            currentY={currentY(selected.id)}
            onChange={(layout) => setLayout(selected.id, layout)}
            onStep={(step) => setLayout(selected.id, stepped(layoutOf(selected.id), pageOf(selected.id), step))}
            onRemove={async () => {
              if (archivedPhotoIds.has(selected.id)) {
                detachReceiptPhoto(selected.id);
                setSelectedId(undefined);
                return;
              }
              // 파일이 사라져 되돌릴 수 없으므로 한 번 더 묻는다.
              setConfirmPhoto(selected);
            }}
            onDone={quiet}
            removeLabel={archivedPhotoIds.has(selected.id) ? '메인 영수증에서 빼기' : undefined}
            onCut={archivedPhotoIds.has(selected.id) ? undefined : () => startCut(selected)}
          />
        )}
        {!preview && editingDecor && !selected && !selectedTape && !selectedStamp && (
          <View style={[panel, styles.padded, { alignSelf: 'center' }]}>
            <Ink style={receipt.center}>편집할 사진, 테이프, 이모티콘을 눌러 주세요.</Ink>
            <Chip label="꾸미기 끝내기" selected onPress={quiet} tall />
          </View>
        )}
        {!preview && undoToast && (
          <View style={styles.toastSpot} pointerEvents="box-none">{undoToast}</View>
        )}
        {!preview && !editingDecor && !selected && !selectedTape && !selectedStamp && marker === null && (
          <BottomBar
            onDecorate={() => setMenu({ type: 'decor' })}
            onAdd={() => setMenu({ type: 'add' })}
            onGallery={() => {
              quiet();
              setMenu(undefined);
              setGallery(true);
            }}
            waiting={pendingPhotos.length}
            onCapture={() => setShoot('page')}
          />
        )}

        {menu?.type === 'edit' && (
          <Sheet title="여행 편집" onClose={() => setMenu(undefined)}>
            <Chip
              label={state.members.length ? `친구와 나눠 내기 (${state.members.length}명)` : '친구 추가 · 나눠 내기'}
              selected={false}
              onPress={() => {
                quiet();
                setMenu(undefined);
                setFriends(true);
              }}
            />
            <Chip label={trip.title ? '여행 제목 바꾸기' : '여행 제목 적기'} selected={false} onPress={() => setMenu({ type: 'title' })} />
            {!!focusDate && (
              <Chip
                label={`${dayLabel(days, focusDate)} 일자 적기`}
                selected={false}
                onPress={() => setMenu({ type: 'dayName', date: focusDate })}
              />
            )}
            {removable && (
              <Chip
                label={`${dayLabel(days, lastDay)} 지우기`}
                selected={false}
                onPress={() => {
                  update(() => ({ trip: { ...trip, ...removeLastDay(days) } }));
                  openTab(tab === 'all' ? 'all' : `day:${days[days.length - 2]}`);
                }}
              />
            )}
          </Sheet>
        )}
        {menu?.type === 'emoticon' && (
          <Sheet title={`텍스트 이모티콘 · ${sectionLabel(focus, days)}`} onClose={() => setMenu(undefined)}>
            <EmoticonPicker
              mine={state.myEmoticons}
              favorites={state.favorites}
              recent={state.recent}
              onPick={(text) => {
                const id = `stamp-${newId()}`;
                setStamp(id, newStamp(focus, text));
                update((current) => ({ recent: addRecent(current.recent, text) }));
                if (focus === 'pre') setPreChoice(true);
                quiet();
                setEditingDecor(true);
                setSelectedId(id);
                setMenu(undefined);
              }}
              onFavorite={(text) =>
                update((current) => ({
                  favorites: current.favorites.includes(text)
                    ? current.favorites.filter((t) => t !== text)
                    : [...current.favorites, text],
                }))
              }
              onAddMine={(emoticon) =>
                update((current) => ({
                  myEmoticons: [...current.myEmoticons.filter((e) => e.text !== emoticon.text), emoticon],
                }))
              }
              onRemoveMine={(text) =>
                update((current) => ({ myEmoticons: current.myEmoticons.filter((e) => e.text !== text) }))
              }
            />
          </Sheet>
        )}
        {menu?.type === 'rating' && (
          <Sheet title={`별점 · ${sectionLabel(focus, days)}`} onClose={() => setMenu(undefined)}>
            <RatingPicker
              onPick={(rating, tone) => {
                const id = `stamp-${newId()}`;
                setStamp(id, newRatingStamp(focus, rating, tone));
                if (focus === 'pre') setPreChoice(true);
                quiet();
                setEditingDecor(true);
                setSelectedId(id);
                setMenu(undefined);
              }}
            />
          </Sheet>
        )}
        {menu?.type === 'title' && (
          <Sheet title="여행 제목" onClose={() => setMenu(undefined)}>
            <TextForm
              value={trip.title ?? ''}
              label="여행 제목"
              placeholder="자유롭게 적기 (예: 벚꽃 필 때 오사카 4박 5일)"
              hint="비워 두면 제목 없이 보입니다"
              onSave={(title) => {
                update((current) => ({ trip: { ...current.trip, title: title || undefined } }));
                setMenu(undefined);
              }}
            />
          </Sheet>
        )}
        {menu?.type === 'dayName' && (
          <Sheet title={`${dayLabel(days, menu.date)} 일자`} onClose={() => setMenu(undefined)}>
            <TextForm
              value={state.dayNames[menu.date] ?? ''}
              label="일자 표기"
              placeholder="자유롭게 적기 (예: 둘째 날, 비 오는 교토)"
              hint={`비워 두면 ${dayText({}, days, menu.date)}`}
              onSave={(name) => {
                update((current) => {
                  const { [menu.date]: _removed, ...dayNames } = current.dayNames;
                  return { dayNames: name ? { ...dayNames, [menu.date]: name } : dayNames };
                });
                setMenu(undefined);
              }}
            />
          </Sheet>
        )}
        {menu?.type === 'editRow' && (() => {
          const { plan, event } = menu;
          // 사전 비용은 금액을 고치지 않는다. 환전은 금액과 환율을 고치고, 이름은 없다.
          const spend = event?.kind === 'spend' ? event : undefined;
          const exchange = event?.kind === 'exchange' ? event : undefined;
          const editable = !!event && (event.kind === 'openingCash' || exchange || (spend && !spend.gacha));
          if (spend?.gacha) {
            return (
              <Sheet title={spend.gacha.crane ? '크레인 뽑기 수정' : '가챠 수정'} onClose={() => setMenu(undefined)}>
                <GachaForm country={country} date={spend.date} onSave={addGacha} editing={spend}
                  onEdit={(next, time) => { saveGacha(spend, next, time); setMenu(undefined); }} />
              </Sheet>
            );
          }
          return (
            <Sheet title={plan ? '일정 수정' : '기록 수정'} onClose={() => setMenu(undefined)}>
              <EditRowForm
                time={plan?.time ?? event?.time ?? ''}
                name={plan ? { value: plan.title, label: '일정 내용', required: true } : spend ? { value: spend.memo ?? '', label: '상호·이름', required: false } : undefined}
                amount={event && editable ? { value: event.amount, currency: event.currency } : undefined}
                rate={exchange
                  ? { value: String(Number((exchange.rate ?? (exchange.krw * rateUnit(exchange.currency)) / exchange.amount).toFixed(2))), currency: exchange.currency }
                  : event?.kind === 'openingCash' && event.currency !== 'KRW'
                    ? { value: event.rate ? String(event.rate) : '', currency: event.currency, optional: true }
                    : undefined}
                topic={spend && !spend.prepaid ? { value: spend.topic } : undefined}
                taxFree={spend && !spend.prepaid ? { value: !!spend.taxFree } : undefined}
                method={spend ? { value: spend.method } : undefined}
                placeHint={!!spend && !spend.prepaid}
                onSave={(edit) => { saveRow(plan ? { plan } : { event: event! }, edit); setMenu(undefined); }}
              />
            </Sheet>
          );
        })()}
        {shootSheets}
        {confirmPhoto && (
          <Sheet title="사진을 지울까요?" onClose={() => setConfirmPhoto(undefined)}>
            <Ink muted style={receipt.center}>사진 파일이 지워져서 되돌릴 수 없어요.</Ink>
            <Chip label="지우기" selected onPress={() => { void deletePhoto(confirmPhoto); }} />
          </Sheet>
        )}
        {menu?.type === 'import' && (
          <Sheet title="영수증 사진에서 가져오기" onClose={() => setMenu(undefined)}>
            <Chip label="바로 영수증 오리기" selected onPress={() => captureReceipt('receipt')} />
            <Chip label="긴 영수증 (여러 장 이어 붙이기)" selected={false} onPress={() => { void importLong(); }} />
            <Chip label="나중에 정리 (사진만 불러오기)" selected={false} onPress={() => keepReceipts('photos')} />
            <Ink muted style={receipt.center}>긴 영수증은 사진을 위에서 아래 순서로 여러 장 골라 주세요. 하나로 이어 붙여요.</Ink>
          </Sheet>
        )}
        {menu?.type === 'add' && (
          <Sheet title={`기록 · ${suggested}`} onClose={() => setMenu(undefined)}>
            <Chip label="영수증 찍기" selected onPress={() => { setMenu(undefined); setShoot('page'); }} />
            <Chip label="영수증 사진에서 가져오기" selected={false} onPress={() => setMenu({ type: 'import' })} />
            <Chip label={country.currency === 'KRW' ? '지출 입력' : '지출·환전 입력'} selected={false} onPress={() => setMenu({ type: 'entry', kind: 'spend', date: suggested })} />
            <Chip label="일정 추가" selected={false} onPress={() => setMenu({ type: 'entry', kind: 'plan', date: suggested })} />
            <Chip label="가챠 · 크레인 뽑기" selected={false} onPress={() => setMenu({ type: 'gacha', date: suggested })} />
          </Sheet>
        )}
        {menu?.type === 'gacha' && (
          <Sheet title={`${menu.crane ? '크레인 뽑기' : '가챠'} · ${menu.date}`} onClose={() => setMenu(undefined)}>
            <View style={styles.chips}>
              <Chip label="가챠" selected={!menu.crane} onPress={() => setMenu({ type: 'gacha', date: menu.date })} />
              <Chip label="크레인 뽑기" selected={!!menu.crane} onPress={() => setMenu({ type: 'gacha', date: menu.date, crane: true })} />
            </View>
            <GachaForm key={menu.crane ? 'crane' : 'gacha'} country={country} date={menu.date} onSave={addGacha} crane={!!menu.crane} />
          </Sheet>
        )}
        {menu?.type === 'entry' && (
          <Sheet title={menu.kind === 'plan' ? '일정 추가'
            : menu.locked ? (menu.kind === 'prepaid' ? '사전 비용 기록' : '준비한 현금 기록')
              : country.currency === 'KRW' ? '지출 입력' : '지출·환전 입력'} onClose={() => setMenu(undefined)}>
            <EntryForm
              country={country}
              defaultDate={menu.date}
              initialKind={menu.kind}
              locked={menu.locked}
              members={state.members}
              myName={state.myName}
              onAdd={addEvent}
              mapStart={Object.values(state.visitPoints).slice(-1)[0]}
              onAddPlan={addPlan}
            />
          </Sheet>
        )}
        {menu?.type === 'share' && (
          <Sheet title="공유" onClose={() => setMenu(undefined)}>
            {view === 'now' && <Chip label="지금까지 정산" selected onPress={() => openPreview('now')} />}
            <Chip label={`선택한 하루 (${dayLabel(days, shareDay)})`} selected={view === 'roll'} onPress={() => openPreview(`day:${shareDay}`)} />
            <Chip label="전체 여행" selected={false} onPress={() => openPreview('all')} />
            <Chip label="꾸민 일정 영수증 저장" selected={false} onPress={() => setMenu({ type: 'scheduleReceiptDates' })} />
            <Chip label="소비" selected={false} onPress={() => setMenu({ type: 'expenseShare' })} />
            <Chip label="일정" selected={false} onPress={() => setMenu({ type: 'scheduleShare' })} />
          </Sheet>
        )}
        {menu?.type === 'tripDates' && (
          <Sheet title="출발일·여행 일수" onClose={() => setMenu(undefined)}>
            <TripDatesForm start={trip.startDate || days[0]} count={days.length} onSave={(period) => {
              const problem = saveDates(period);
              if (problem) return problem;
              openTab(tab === 'pre' ? 'pre' : `day:${now >= period.startDate && now <= period.endDate ? now : period.startDate}`);
            }} />
          </Sheet>
        )}
        {menu?.type === 'decor' && (
          <Sheet title={`꾸미기 · ${sectionLabel(focus, days)}`} onClose={() => setMenu(undefined)}>
            <Chip label="붙인 요소 편집" selected={false} onPress={() => {
              if (focus === 'pre') setPreChoice(true);
              setEditingDecor(true);
              setMenu(undefined);
            }} />
            <Chip label="사진 추가" selected onPress={async () => {
              setMenu(undefined);
              if (focus === 'pre') setPreChoice(true);
              const [photo] = await addToPage(focus);
              if (photo) {
                setEditingDecor(true);
                setSelectedId(photo.id);
              }
            }} />
            <View style={styles.decorGrid}>
              <View style={styles.decorCell}><Chip fill label="텍스트 이모티콘 붙이기" selected={false} onPress={() => setMenu({ type: 'emoticon' })} /></View>
              <View style={styles.decorCell}><Chip fill label="별점 붙이기" selected={false} onPress={() => setMenu({ type: 'rating' })} /></View>
              <View style={styles.decorCell}><Chip
                fill
                label="마스킹 테이프 붙이기"
                selected={false}
                onPress={() => {
                  const id = `tape-${newId()}`;
                  setTape(id, newTape(focus, tapesOn(focus).filter(([, t]) => t.kind === 'tape').length));
                  if (focus === 'pre') setPreChoice(true);
                  quiet();
                  setEditingDecor(true);
                  setSelectedId(id);
                  setMenu(undefined);
                }}
              /></View>
              <View style={styles.decorCell}><Chip
                fill
                label="형광펜 칠하기"
                selected={false}
                onPress={() => {
                  quiet();
                  if (focus === 'pre') setPreChoice(true);
                  setMarker({ color: 0, at: focus });
                  setMenu(undefined);
                }}
              /></View>
            </View>
            <Chip label="테마·표시 설정" selected={false} onPress={() => setMenu({ type: 'decorSettings' })} />
          </Sheet>
        )}
        {menu?.type === 'decorSettings' && (
          <Sheet title="테마·표시 설정" onClose={() => setMenu(undefined)}>
            <Chip
              label="카드 결제 따로 보기"
              selected={state.separateCard}
              onPress={() => update((current) => ({ separateCard: !current.separateCard }))}
            />
            <PhotoControls
              mode={mode}
              cell={dotCell}
              count={photosOn(focus).length}
              error={photoError}
              onCellChange={(cell) => update(() => ({ dotCell: cell }))}
            />
            <Rule />
            <Ink style={receipt.center}>영수증 테마</Ink>
            <View style={styles.chips}>
              <Chip label="컬러" selected={mode === 'color'} onPress={() => setMode('color')} />
              <Chip label="흑백" selected={mode === 'mono'} onPress={() => setMode('mono')} />
              <Chip label="하프톤" selected={mode === 'halftone'} onPress={() => setMode('halftone')} />
            </View>
            {mode === 'color' && (
              <ColorPicker value={theme.accent} onPick={(color) => update(() => ({ accentColor: color }))} />
            )}
            {mode === 'color' && (
              <TintControls tint={state.photoTint} onChange={(tint) => update(() => ({ photoTint: tint }))} />
            )}
          </Sheet>
        )}
        {gallery && (
          <ReceiptGallery
            pending={pendingPhotos.map((photo) => ({ photo, frame: state.inboxFrames[photo.id] }))}
            error={photoError}
            onOpenPending={(id) => {
              setDropping(undefined);
              setViewing(id);
            }}
            onImport={() => keepReceipts('photos')}
            onShoot={() => keepReceipts('camera')}
            items={receipts.map(({ event, cut }) => ({
              id: event.id,
              photo: photoOf(cut.photoId),
              frame: cut.frame,
              title: receiptTitle(event.memo),
              date: event.date,
              amount: formatMoney(myShareOf(event), event.currency),
            }))}
            onOpen={setViewing}
            onClose={() => setGallery(false)}
          />
        )}
        {viewed && (
          <ReceiptViewer
            key={viewed.event.id}
            photo={photoOf(viewed.cut.photoId)}
            frame={viewed.cut.frame}
            title={receiptTitle(viewed.event.memo)}
            archive={archiveOf(viewed.cut.photoId, viewed.event)}
            actions={[{
              label: '영수증 편집',
              onPress: () => {
                setViewing(undefined);
                setGallery(false);
                editCut(viewed.event);
              },
            }]}
            onClose={() => setViewing(undefined)}
          />
        )}
        {viewedPending && (
          <ReceiptViewer
            key={viewedPending.id}
            photo={viewedPending}
            frame={state.inboxFrames[viewedPending.id]}
            title="정리할 영수증"
            continueFromFront
            archive={archiveOf(viewedPending.id)}
            actions={[
              {
                label: '영수증 편집',
                // 모아보기는 열어 둬, 저장하거나 취소하면 다음 것을 이어서 정리한다.
                onPress: () => {
                  setViewing(undefined);
                  startCut(viewedPending);
                },
              },
              {
                label: dropping === viewedPending.id ? '한 번 더 눌러 삭제'
                  : state.receiptPhotos[viewedPending.id]?.length ? '원본·보관 사진 삭제' : '사진 삭제',
                onPress: () => dropPending(viewedPending),
              },
            ]}
            onClose={() => setViewing(undefined)}
          />
        )}
        <StatusBar style="dark" />
      </View>
      </EdgeBack>
      </MyEmoticons.Provider>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  // 높이를 차지하지 않고 아래 도구막대 바로 위에 띄운다.
  toastSpot: { height: 0, zIndex: 200 },
  undoSpot: { position: 'absolute', left: 0, right: 0, bottom: 20, alignItems: 'center', zIndex: 300 },
  undoBox: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, paddingLeft: 16, paddingRight: 4 },
  undoButton: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  toast: { position: 'absolute', bottom: 10, alignSelf: 'center', borderWidth: 1, paddingVertical: 8, paddingHorizontal: 16 },
  tripTitle: { ...boldFace, fontSize: 17 },
  // 접고 펴는 줄이라 글자는 작아도 누르는 높이는 남긴다.
  preToggle: { minHeight: 32, justifyContent: 'center' },
  preTitle: { fontSize: 16 },
  unseen: { opacity: 0 },
  screen: { flex: 1 },
  clipBox: { width: '100%', alignItems: 'center', zIndex: 1 },
  content: { flexGrow: 1, alignItems: 'center', paddingVertical: 12, gap: 8 },
  sheet: { width: '86%', maxWidth: 400 },
  padded: { padding: 16, gap: 8 },
  // 붙인 사진이 위아래 도구 상자 위로 보이도록 앞에 둔다.
  editFrame: { width: '100%', alignItems: 'center', paddingVertical: 8, zIndex: 1 },
  head: { paddingTop: 24, paddingHorizontal: SIDE, gap: 8 },
  section: { paddingHorizontal: SIDE, paddingBottom: 8, gap: 8 },
  foot: { paddingHorizontal: SIDE, paddingBottom: 24, gap: 8 },
  bar: { borderTopWidth: 2, padding: 10, gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  /** 꾸미기 메뉴의 같은 크기 네모 2×2 */
  decorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignSelf: 'stretch' },
  decorCell: { width: '48.5%', flexGrow: 1 },
});
