import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { approxKrw } from './src/domain/approx.ts';
import { countries, formatMoney } from './src/domain/countries.ts';
import { frameMargins, type Margins } from './src/domain/frame.ts';
import { defaultLayout, moveAnchor, type PhotoLayout } from './src/domain/layout.ts';
import type { Mode } from './src/domain/saved.ts';
import { addDay, defaultPage, MAX_DAYS, pageIds, removeLastDay, tripDays, type Trip } from './src/domain/trip.ts';
import type { WalletEvent } from './src/domain/types.ts';
import { Chip } from './src/ui/Chip.tsx';
import { ColorPicker } from './src/ui/ColorPicker.tsx';
import { EntryForm, today } from './src/ui/EntryForm.tsx';
import { PageBody, pageLists, pageName } from './src/ui/pages.tsx';
import { PageTabs } from './src/ui/PageTabs.tsx';
import { PhotoControls, PhotoToolbar, PlacedPhoto, usePhotos } from './src/ui/Photos.tsx';
import type { Photo } from './src/ui/photoTypes.ts';
import { Amount, describe, Ink, Rule, styles as receipt } from './src/ui/Receipt.tsx';
import { saveImage } from './src/ui/saveImage.ts';
import { chosenOf, defaultPick, SettlePicker } from './src/ui/SettlePicker.tsx';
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
  const planned = tripDays(events, trip, country.currency);
  // 기간도 기록도 없으면 오늘을 1일차로 보여준다.
  const days = planned.length ? planned : [now];
  const pages = pageIds(days);
  const page = picked && pages.includes(picked) ? picked : defaultPage(planned, trip, now);
  const openPage = (next: string) => {
    setPicked(next);
    setSelectedId(undefined);
  };
  const saveTrip = (next: Trip, open?: string) => {
    update(() => ({ trip: next }));
    setPicked(open);
    setSelectedId(undefined);
  };
  const [pick, setPick] = useState(defaultPick);
  const selection = chosenOf(pick, days, now);
  const data = { page, events, days, trip, today: now, separateCard: state.separateCard, selection };

  const layoutOf = (id: string) => state.photoLayouts[id] ?? defaultLayout;
  const setLayout = (id: string, layout: PhotoLayout) =>
    update((current) => ({ photoLayouts: { ...current.photoLayouts, [id]: layout } }));
  // 여행 기간이 바뀌어 없어진 페이지의 사진은 사전비용에 보여준다.
  const pageOf = (id: string) => {
    const own = layoutOf(id).page ?? 'pre';
    return pages.includes(own) ? own : 'pre';
  };
  const pagePhotos = photos.filter((p) => pageOf(p.id) === page);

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

  const addToPage = async () => {
    const added = await addPhotos();
    if (added.length === 0) return;
    update((current) => ({
      photoLayouts: { ...current.photoLayouts, ...Object.fromEntries(added.map((p) => [p.id, { ...defaultLayout, page }])) },
    }));
  };

  const openPreview = () => {
    const width = paperSize.width || 1;
    const boxes = pagePhotos.map((p) => {
      const layout = layoutOf(p.id);
      const measured = photoBox.current.get(p.id) ?? { y: 0, height: 0 };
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
            onPress={() => setEvents((items) => items.filter((item) => item !== e))}
          >
            <Ink style={receipt.text}>×</Ink>
          </Pressable>
        </View>
      );
      return [row, ...photosAt(`event:${e.id}`)];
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
        backgroundColor: theme.screen,
      }
    : styles.editFrame;
  const pageDate = page.startsWith('day:') ? page.slice(4) : '';
  // 실수로 더한 일차는 비어 있을 때만 지울 수 있다.
  const removable =
    days.length > 1 && pageDate === days[days.length - 1] && first.length + second.length + pagePhotos.length === 0;

  return (
    <ThemeContext.Provider value={theme}>
      <View style={[styles.screen, { backgroundColor: theme.screen }]}>
        <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
                        const next = addDay(days);
                        saveTrip(next, `day:${next.endDate}`);
                      }
                    : null
                }
              />
              {removable && (
                <Chip
                  label={`${pageName(page, days)} 지우기`}
                  selected={false}
                  onPress={() => saveTrip(removeLastDay(days), `day:${days[days.length - 2]}`)}
                />
              )}
              {page === 'now' && <SettlePicker days={days} pick={pick} selection={selection} onChange={setPick} />}
              <EntryForm
                country={country}
                defaultDate={pageDate || now}
                onAdd={(event) => {
                  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
                  setEvents((list) => [...list, { ...event, id }]);
                }}
              />
              <Rule />
              {/* +로 일차를 바꾸면 입력칸도 저장한 기간으로 다시 채운다. */}
              <TripForm key={`${trip.startDate}|${trip.endDate}`} trip={trip} onSave={(next) => saveTrip(next)} />
            </View>
          )}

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
                일본 여행{pageDate ? ` · ${pageDate}` : trip.startDate ? ` · ${trip.startDate} ~ ${trip.endDate}` : ''}
              </Ink>
              {photosAt('top')}
              <Rule />
              <PageBody {...data} entries={entries} photosAt={photosAt} />
              <Rule />
              {photosAt('bottom')}
              <Ink style={receipt.center}>(・ω・)ノ SEE YOU TOMORROW</Ink>
              {pagePhotos.filter((p) => layoutOf(p.id).placement === 'float').map(placed)}
            </View>
          </View>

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
                onAdd={addToPage}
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
            {!!saveError && <Ink style={[receipt.center, { color: theme.error }]}>{saveError}</Ink>}
            <View style={styles.chips}>
              <Chip label={saving ? '저장 중…' : '이미지 저장'} selected onPress={() => !saving && save()} />
              <Chip label="돌아가기" selected={false} onPress={() => setMargins(null)} />
            </View>
          </View>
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
          />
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
