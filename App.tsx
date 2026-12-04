import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { approxKrw } from './src/domain/approx.ts';
import { countries, formatMoney } from './src/domain/countries.ts';
import { frameMargins, type Margins } from './src/domain/frame.ts';
import { defaultLayout, moveAnchor, type PhotoLayout } from './src/domain/layout.ts';
import type { Mode } from './src/domain/saved.ts';
import type { Plan } from './src/domain/plan.ts';
import { newTape, type Tape } from './src/domain/tape.ts';
import { addDay, defaultPage, MAX_DAYS, pageIds, periodText, removeLastDay, tripDays, type Trip } from './src/domain/trip.ts';
import type { WalletEvent } from './src/domain/types.ts';
import { Chip } from './src/ui/Chip.tsx';
import { ColorPicker } from './src/ui/ColorPicker.tsx';
import { CutCard } from './src/ui/CutCard.tsx';
import { CutEditor, newDraft, type CutDraft, type CutResult } from './src/ui/CutEditor.tsx';
import { EntryForm, today } from './src/ui/EntryForm.tsx';
import { PageBody, pageLists, pageName, pagePlans } from './src/ui/pages.tsx';
import { stickerChoices } from './src/ui/stickerChoices.tsx';
import { StickerScreen } from './src/ui/StickerScreen.tsx';
import { PageTabs } from './src/ui/PageTabs.tsx';
import { PhotoControls, PhotoToolbar, Placed, PlacedPhoto, usePhotos } from './src/ui/Photos.tsx';
import type { Photo, PhotoSource } from './src/ui/photoTypes.ts';
import { Amount, describe, HideMoney, Ink, Rule, styles as receipt } from './src/ui/Receipt.tsx';
// 확장자를 빼야 웹에서 saveImage.web.ts가 선택된다.
import { saveImage } from './src/ui/saveImage';
import { chosenOf, defaultPick, SettlePicker } from './src/ui/SettlePicker.tsx';
import { MarkerBar, MarkerLayer, TapeStrip, TapeToolbar } from './src/ui/Tapes.tsx';
import { makeTheme, ThemeContext } from './src/ui/theme.ts';
import { TripForm } from './src/ui/TripForm.tsx';
import { useSavedState } from './src/ui/useSavedState.ts';

// 1차는 일본 여행만 지원한다. 다른 나라의 통화 규칙은 countries.ts에 남겨 두었다.
const country = countries[0];

export default function App() {
  const { state, update, ready, notice } = useSavedState();
  const { mode, dotCell, events, trip } = state;
  const setMode = (next: Mode) => update(() => ({ mode: next }));
  const setEvents = (change: (list: WalletEvent[]) => WalletEvent[]) =>
    update((current) => ({ events: change(current.events) }));
  const theme = makeTheme(state);
  const { photos, error: photoError, add: addPhotos, remove: removePhoto } = usePhotos();
  const [selectedId, setSelectedId] = useState<string>();
  const [paperSize, setPaperSize] = useState({ width: 0, height: 0 });
  const photoBox = useRef(new Map<string, { y: number; height: number }>());
  // 길게 뽑기 미리보기의 종이 둘레 여백. null이면 편집 화면이다.
  const [margins, setMargins] = useState<Margins | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const frame = useRef<ComponentRef<typeof View>>(null);
  const preview = margins !== null;

  // 사용자가 고르기 전에는 여행 시점에 맞는 페이지를 보여준다.
  const [picked, setPicked] = useState<string>();
  const now = today();
  const planDates = state.plans.map((p) => p.date);
  const planned = tripDays(events, trip, country.currency, planDates);
  // 기간도 기록도 없으면 오늘을 1일차로 보여준다.
  const days = planned.length ? planned : [now];
  const pages = pageIds(days);
  const page = picked && pages.includes(picked) ? picked : defaultPage(planned, trip, now);
  // 형광펜을 켠 동안의 색. null이면 꺼져 있다.
  const [marker, setMarker] = useState<number | null>(null);
  const [drawing, setDrawing] = useState(false);
  // 방금 칠한 줄들. 최근 것부터 지울 수 있다.
  const [strokes, setStrokes] = useState<string[]>([]);
  const openPage = (next: string) => {
    setPicked(next);
    setSelectedId(undefined);
    setMarker(null);
    setStrokes([]);
  };
  const saveTrip = (next: Trip, open?: string) => {
    update(() => ({ trip: next }));
    setPicked(open);
    setSelectedId(undefined);
    setMarker(null);
    setStrokes([]);
  };
  const [pick, setPick] = useState(defaultPick);
  const selection = chosenOf(pick, days, now);
  const data = { page, events, days, trip, today: now, separateCard: state.separateCard, selection, plans: state.plans };

  const layoutOf = (id: string) => state.photoLayouts[id] ?? defaultLayout;
  const setLayout = (id: string, layout: PhotoLayout) =>
    update((current) => ({ photoLayouts: { ...current.photoLayouts, [id]: layout } }));
  // 여행 기간이 바뀌어 없어진 페이지의 사진과 테이프는 사전비용에 보여준다.
  const shownOn = (layout: PhotoLayout) => (layout.page && pages.includes(layout.page) ? layout.page : 'pre');
  const pageOf = (id: string) => shownOn(layoutOf(id));
  const pageTapes = Object.entries(state.tapes).filter(([, tape]) => shownOn(tape.layout) === page);
  const setTape = (id: string, tape: Tape) => update((current) => ({ tapes: { ...current.tapes, [id]: tape } }));
  const removeTape = (id: string) =>
    update((current) => {
      const { [id]: _removed, ...tapes } = current.tapes;
      return { tapes };
    });
  // 영수증 조각으로 쓰는 원본은 따로 놓지 않는다. 지출을 지우면 일반 사진으로 다시 보인다.
  const cutPhotos = new Set(events.flatMap((e) => (e.id && state.cuts[e.id] ? [state.cuts[e.id].photoId] : [])));
  const pagePhotos = photos.filter((p) => pageOf(p.id) === page && !cutPhotos.has(p.id));
  // 공유용 미리보기에서 금액을 가릴지
  const [hideMoney, setHideMoney] = useState(false);
  // 스티커용으로 저장하는 화면
  const [stickering, setStickering] = useState(false);

  // 영수증 오리기 화면. eventId가 있으면 이미 저장한 지출을 다시 오린다.
  const [editing, setEditing] = useState<{ photo: Photo; eventId?: string; draft: CutDraft }>();

  const { first, second } = pageLists(data);
  // 사진을 끼워 넣을 수 있는 자리를 화면에 보이는 순서대로 나열한다.
  const anchors = [
    'top',
    ...first.map((e) => `event:${e.id}`),
    'records',
    ...second.map((e) => `event:${e.id}`),
    'totals',
    'bottom',
  ];
  // 넣었던 기록이 지워졌으면 맨 아래에 보여준다.
  const anchorOf = (id: string) => (anchors.includes(layoutOf(id).anchor) ? layoutOf(id).anchor : 'bottom');
  const placed = (photo: Photo) => (
    <PlacedPhoto
      key={photo.id}
      photo={photo}
      layout={layoutOf(photo.id)}
      mode={mode}
      cell={dotCell}
      selected={!preview && photo.id === selectedId}
      paper={paperSize}
      onSelect={() => setSelectedId(photo.id)}
      onChange={(layout) => setLayout(photo.id, layout)}
      onMeasure={(y, height) => photoBox.current.set(photo.id, { y, height })}
      readOnly={preview}
    />
  );
  const photosAt = (anchor: string) =>
    pagePhotos.filter((p) => layoutOf(p.id).placement === 'inline' && anchorOf(p.id) === anchor).map(placed);
  const selected = preview ? undefined : pagePhotos.find((p) => p.id === selectedId);
  const selectedTape = preview ? undefined : pageTapes.find(([id]) => id === selectedId);
  const placedTape = ([id, tape]: [string, Tape]) => (
    <Placed
      key={id}
      name={tape.kind === 'tape' ? '테이프 선택' : '형광펜 선택'}
      level={tape.kind === 'tape' ? 4 : 2}
      layout={tape.layout}
      selected={!preview && id === selectedId}
      paper={paperSize}
      onSelect={() => setSelectedId(id)}
      onChange={(layout) => setTape(id, { ...tape, layout })}
      onMeasure={(y, height) => photoBox.current.set(id, { y, height })}
      readOnly={preview}
    >
      <TapeStrip tape={tape} mode={mode} />
    </Placed>
  );

  const addToPage = async (source: PhotoSource = 'photos') => {
    const added = await addPhotos(source);
    if (added.length === 0) return added;
    update((current) => ({
      photoLayouts: { ...current.photoLayouts, ...Object.fromEntries(added.map((p) => [p.id, { ...defaultLayout, page }])) },
    }));
    return added;
  };

  const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const cutDate = page.startsWith('day:') ? page.slice(4) : now;
  const startCut = (photo: Photo) => {
    setSelectedId(undefined);
    setEditing({ photo, draft: newDraft(cutDate) });
  };
  const captureReceipt = async (source: PhotoSource) => {
    const [photo] = await addToPage(source);
    if (photo) startCut(photo);
  };
  const editCut = (event: WalletEvent) => {
    const cut = event.id ? state.cuts[event.id] : undefined;
    const photo = photos.find((p) => p.id === cut?.photoId);
    if (!cut || !photo || event.kind !== 'spend') return;
    setEditing({
      photo,
      eventId: event.id,
      draft: {
        date: event.date, amount: String(event.amount), label: event.memo ?? '', method: event.method,
        store: cut.store, total: cut.total,
      },
    });
  };
  const saveCut = ({ date, amount, label, method, cut }: CutResult) => {
    const id = editing?.eventId ?? newId();
    const fields = { date, amount, method, memo: label || undefined };
    const next: WalletEvent[] = editing?.eventId
      ? events.map((e) => (e.id === id && e.kind === 'spend' ? { ...e, ...fields } : e))
      : [...events, { id, kind: 'spend', currency: country.currency, ...fields }];
    const target = tripDays(next, trip, country.currency, planDates).includes(date) ? `day:${date}` : 'pre';
    update((current) => ({
      events: next,
      cuts: { ...current.cuts, [id]: cut },
      photoLayouts: { ...current.photoLayouts, [cut.photoId]: { ...defaultLayout, page: target } },
    }));
    setPicked(target);
    setEditing(undefined);
  };
  const removeEvent = (event: WalletEvent) =>
    update((current) => {
      const { [event.id ?? '']: _removed, ...cuts } = current.cuts;
      return { events: current.events.filter((item) => item !== event), cuts };
    });

  const openPreview = () => {
    const width = paperSize.width || 1;
    const items = [
      ...pagePhotos.map((p) => ({ id: p.id, layout: layoutOf(p.id) })),
      ...pageTapes.map(([id, tape]) => ({ id, layout: tape.layout })),
    ];
    const boxes = items.map(({ id, layout }) => {
      const measured = photoBox.current.get(id) ?? { y: 0, height: 0 };
      const inline = layout.placement === 'inline';
      return {
        x: inline ? (1 - layout.width) / 2 : layout.x,
        y: inline ? measured.y / width : layout.y,
        width: layout.width,
        height: measured.height / width,
        rotation: layout.rotation,
      };
    });
    setSelectedId(undefined);
    setMarker(null);
    setSaveError('');
    setMargins(frameMargins(boxes, paperSize.height / width));
  };
  const save = async () => {
    setSaving(true);
    setSaveError('');
    try {
      await saveImage(frame, `receipt-cut-${page.replace('day:', '')}`);
    } catch {
      setSaveError('이미지를 저장하지 못했습니다');
    }
    setSaving(false);
  };

  // 이 함수가 만드는 요소는 ThemeContext 안에서 그려지므로 같은 테마를 쓴다.
  const entries = (list: readonly WalletEvent[]) =>
    list.flatMap((e) => {
      const krw = e.kind === 'spend' || e.kind === 'openingCash' ? approxKrw(events, e.currency, e.amount) : null;
      const row = (
        <View key={e.id} style={styles.entry}>
          <View style={receipt.label}>
            <Amount
              label={describe(e)}
              value={formatMoney(e.amount, e.currency)}
              about={krw === null ? null : `약 ${formatMoney(krw, 'KRW')}`}
            />
          </View>
          {/* 미리보기에서도 자리는 남겨 편집 화면과 줄바꿈이 같게 한다. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${describe(e)} 삭제`}
            hitSlop={8}
            disabled={preview}
            style={preview && styles.invisible}
            onPress={() => removeEvent(e)}
          >
            <Ink style={receipt.text}>×</Ink>
          </Pressable>
        </View>
      );
      const cut = e.id ? state.cuts[e.id] : undefined;
      const original = photos.find((p) => p.id === cut?.photoId);
      const card = cut && original && (
        <CutCard
          key={`cut-${e.id}`}
          photo={original}
          cut={cut}
          mode={mode}
          cell={dotCell}
          label={(e.kind === 'spend' && e.memo) || ''}
          amount={formatMoney(e.amount, e.currency)}
          about={krw === null ? null : `약 ${formatMoney(krw, 'KRW')}`}
          readOnly={preview}
          onEdit={() => editCut(e)}
        />
      );
      return [row, card, ...photosAt(`event:${e.id}`)];
    });

  const schedule = (list: readonly Plan[]) =>
    list.map((plan) => {
      // 사전비용 페이지에는 여러 날의 일정이 모이므로 날짜를 함께 적는다.
      const when = [page === 'pre' ? plan.date.slice(5) : '', plan.time || '・'].filter(Boolean).join(' ');
      return (
        <View key={plan.id} style={styles.entry}>
          <Ink style={receipt.text}>{when}</Ink>
          <Ink style={[receipt.text, receipt.label]}>{plan.title}</Ink>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`일정 ${plan.title} 삭제`}
            hitSlop={8}
            disabled={preview}
            style={preview && styles.invisible}
            onPress={() => update((current) => ({ plans: current.plans.filter((p) => p.id !== plan.id) }))}
          >
            <Ink style={receipt.text}>×</Ink>
          </Pressable>
        </View>
      );
    });

  // 저장한 내용을 읽기 전에 입력하면 덮어써질 수 있어 잠시 기다린다.
  if (!ready) return <View style={[styles.screen, { backgroundColor: theme.screen }]} />;

  const panel = [styles.sheet, { backgroundColor: theme.paper }];
  // 미리보기에서는 편집 화면과 같은 종이 폭을 유지해 사진 위치가 그대로 담기게 한다.
  const paperWidth = paperSize.width;
  const frameStyle = margins
    ? {
        width: paperWidth * (1 + margins.left + margins.right),
        paddingLeft: paperWidth * margins.left,
        paddingRight: paperWidth * margins.right,
        paddingTop: paperWidth * margins.top,
        paddingBottom: paperWidth * margins.bottom,
        // 배경색을 두지 않아 종이 바깥과 삐져나온 사진 둘레가 투명하게 저장된다.
      }
    : styles.editFrame;
  const pageDate = page.startsWith('day:') ? page.slice(4) : '';
  // 실수로 더한 일차는 비어 있을 때만 지울 수 있다.
  const removable =
    days.length > 1 && pageDate === days[days.length - 1] &&
    first.length + second.length + pagePhotos.length + pageTapes.length + pagePlans(data).length === 0;

  if (editing) {
    return (
      <ThemeContext.Provider value={theme}>
        <CutEditor photo={editing.photo} initial={editing.draft} onSave={saveCut} onCancel={() => setEditing(undefined)} />
      </ThemeContext.Provider>
    );
  }

  if (stickering) {
    return (
      <ThemeContext.Provider value={theme}>
        <StickerScreen
          choices={stickerChoices(state, photos, days, country.currency, cutDate)}
          hideMoney={hideMoney}
          onHideMoney={() => setHideMoney((on) => !on)}
          onClose={() => {
            // 영수증 화면을 다시 그리므로 길게 뽑기 미리보기는 닫는다.
            setMargins(null);
            setStickering(false);
          }}
        />
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider value={theme}>
      <View style={[styles.screen, { backgroundColor: theme.screen }]}>
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          // 웹은 touchAction이 스크롤을 막는다. 스크롤을 끄면 스크롤바가 사라져 종이 폭이 달라진다.
          scrollEnabled={Platform.OS === 'web' || !drawing}
        >
          {!preview && (
            <View style={[panel, styles.padded]}>
              {!!notice && <Ink style={[receipt.center, { color: theme.error }]}>{notice}</Ink>}
              <Ink style={[receipt.title, { color: theme.accent }]}>receipt cut</Ink>
              <Ink style={receipt.center}>영수증을 오려 붙이는 여행일지</Ink>
              <Ink muted style={receipt.center}>일본 여행 · 통화 {country.currency} ({country.symbol})</Ink>
              <PageTabs
                page={page}
                days={days}
                onOpen={openPage}
                onAddDay={
                  days.length < MAX_DAYS
                    ? () => {
                        const next = { ...trip, ...addDay(days) };
                        saveTrip(next, `day:${next.endDate}`);
                      }
                    : null
                }
              />
              {removable && (
                <Chip
                  label={`${pageName(page, days)} 지우기`}
                  selected={false}
                  onPress={() => saveTrip({ ...trip, ...removeLastDay(days) }, `day:${days[days.length - 2]}`)}
                />
              )}
              {page === 'now' && <SettlePicker days={days} pick={pick} selection={selection} onChange={setPick} />}
              <View style={styles.chips}>
                <Chip label="영수증 찍어 오리기" selected onPress={() => captureReceipt('camera')} />
                <Chip label="갤러리 영수증 오리기" selected={false} onPress={() => captureReceipt('receipt')} />
              </View>
              {!!photoError && <Ink style={[receipt.center, { color: theme.error }]}>{photoError}</Ink>}
              <Rule />
              <EntryForm
                country={country}
                defaultDate={pageDate || now}
                onAdd={(event) => setEvents((list) => [...list, { ...event, id: newId() }])}
                onAddPlan={(plan) => {
                  update((current) => ({ plans: [...current.plans, { ...plan, id: newId() }] }));
                  // 저장한 일정이 보이는 탭으로 옮긴다.
                  const next = tripDays(events, trip, country.currency, [...planDates, plan.date]);
                  openPage(next.includes(plan.date) ? `day:${plan.date}` : 'pre');
                }}
              />
              <Rule />
              {/* +로 일차를 바꾸면 입력칸도 저장한 기간으로 다시 채운다. */}
              <TripForm key={`${trip.startDate}|${trip.endDate}|${trip.label ?? ''}`} trip={trip} onSave={(next) => saveTrip(next)} />
            </View>
          )}

          <HideMoney.Provider value={preview && hideMoney}>
            <View ref={frame} collapsable={false} style={frameStyle}>
              <View
                style={[panel, styles.padded, preview && { width: paperWidth, maxWidth: paperWidth }]}
                onLayout={(e) => {
                  const { width, height } = e.nativeEvent.layout;
                  setPaperSize({ width, height });
                }}
              >
                <Ink style={receipt.center}>RECEIPT CUT</Ink>
                <Ink style={[receipt.title, { color: theme.accent }]}>{pageName(page, days)}</Ink>
                <Ink style={receipt.center}>
                  일본 여행{pageDate ? ` · ${pageDate}` : ''}
                </Ink>
                {!pageDate && !!periodText(trip) && <Ink style={receipt.center}>{periodText(trip)}</Ink>}
                {photosAt('top')}
                <Rule />
                <PageBody {...data} entries={entries} photosAt={photosAt} schedule={schedule} />
                <Rule />
                {photosAt('bottom')}
                <Ink style={receipt.center}>(・ω・)ノ SEE YOU TOMORROW</Ink>
                {pagePhotos.filter((p) => layoutOf(p.id).placement === 'float').map(placed)}
                {pageTapes.map(placedTape)}
                {!preview && marker !== null && paperSize.width > 0 && (
                  <MarkerLayer
                    page={page}
                    color={marker}
                    mode={mode}
                    paperWidth={paperSize.width}
                    onDrawing={setDrawing}
                    onDraw={(tape) => {
                      const id = `tape-${newId()}`;
                      setTape(id, tape);
                      setStrokes((list) => [...list, id]);
                    }}
                  />
                )}
              </View>
            </View>
          </HideMoney.Provider>

          {!preview && (
            <View style={[panel, styles.padded]}>
              <Chip label="길게 뽑기" selected onPress={openPreview} />
              <Chip
                label="카드 결제 따로 보기"
                selected={state.separateCard}
                onPress={() => update((current) => ({ separateCard: !current.separateCard }))}
              />
              <PhotoControls
                mode={mode}
                cell={dotCell}
                count={pagePhotos.length}
                error={photoError}
                onAdd={() => addToPage()}
                onCellChange={(cell) => update(() => ({ dotCell: cell }))}
              />
              <Rule />
              <Ink style={receipt.center}>꾸미기</Ink>
              <View style={styles.chips}>
                <Chip
                  label="마스킹 테이프 붙이기"
                  selected={false}
                  onPress={() => {
                    const id = `tape-${newId()}`;
                    setTape(id, newTape(page, pageTapes.filter(([, t]) => t.kind === 'tape').length));
                    setMarker(null);
                    setSelectedId(id);
                  }}
                />
                <Chip
                  label="형광펜 칠하기"
                  selected={marker !== null}
                  onPress={() => {
                    setSelectedId(undefined);
                    setStrokes([]);
                    setMarker((current) => (current === null ? 0 : null));
                  }}
                />
              </View>
              <Rule />
              <Ink style={receipt.center}>영수증 테마</Ink>
              <View style={styles.chips}>
                <Chip label="컬러" selected={mode === 'color'} onPress={() => setMode('color')} />
                <Chip label="흑백" selected={mode === 'mono'} onPress={() => setMode('mono')} />
                <Chip label="하프톤" selected={mode === 'halftone'} onPress={() => setMode('halftone')} />
              </View>
              {mode === 'color' && (
                <ColorPicker
                  values={{ accentColor: theme.accent, inkColor: theme.ink, paperColor: theme.paper }}
                  onPick={(target, color) => update(() => ({ [target]: color }))}
                />
              )}
            </View>
          )}
          <StatusBar style="dark" />
        </ScrollView>

        {preview && (
          <View style={[styles.bar, { backgroundColor: theme.paper, borderColor: theme.accent }]}>
            <Ink muted style={receipt.center}>종이 바깥은 투명한 PNG로 저장됩니다</Ink>
            {!!saveError && <Ink style={[receipt.center, { color: theme.error }]}>{saveError}</Ink>}
            {hideMoney && pagePhotos.length > 0 && (
              <Ink muted style={receipt.center}>넣은 사진에 찍힌 금액은 가려지지 않으니 확인하세요</Ink>
            )}
            <View style={styles.chips}>
              <Chip label="금액 숨기기" selected={hideMoney} onPress={() => setHideMoney((on) => !on)} />
              <Chip label={saving ? '저장 중…' : '이미지 저장'} selected onPress={() => !saving && save()} />
              <Chip label="스티커용으로 저장" selected={false} onPress={() => setStickering(true)} />
              <Chip label="돌아가기" selected={false} onPress={() => setMargins(null)} />
            </View>
          </View>
        )}
        {!preview && marker !== null && (
          <MarkerBar
            color={marker}
            mode={mode}
            onColor={setMarker}
            onUndo={
              strokes.length
                ? () => {
                    removeTape(strokes[strokes.length - 1]);
                    setStrokes((list) => list.slice(0, -1));
                  }
                : null
            }
            onDone={() => setMarker(null)}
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
            onDone={() => setSelectedId(undefined)}
          />
        )}
        {selected && (
          <PhotoToolbar
            layout={layoutOf(selected.id)}
            currentY={paperSize.width ? (photoBox.current.get(selected.id)?.y ?? 0) / paperSize.width : 0}
            onChange={(layout) => setLayout(selected.id, layout)}
            onStep={(step) =>
              setLayout(selected.id, { ...layoutOf(selected.id), anchor: moveAnchor(anchors, anchorOf(selected.id), step) })
            }
            onRemove={async () => {
              if (!(await removePhoto(selected))) return;
              setSelectedId(undefined);
              update((current) => {
                const { [selected.id]: _removed, ...rest } = current.photoLayouts;
                return { photoLayouts: rest };
              });
            }}
            onDone={() => setSelectedId(undefined)}
            onCut={() => startCut(selected)}          />
        )}
      </View>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', paddingVertical: 40, gap: 8 },
  sheet: { width: '86%', maxWidth: 400 },
  padded: { padding: 24, gap: 8 },
  // 붙인 사진이 위아래 도구 상자 위로 보이도록 앞에 둔다.
  editFrame: { width: '100%', alignItems: 'center', paddingVertical: 8, zIndex: 1 },
  invisible: { opacity: 0 },
  bar: { borderTopWidth: 2, padding: 10, gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  entry: { flexDirection: 'row', gap: 10, alignItems: 'center' },
});
