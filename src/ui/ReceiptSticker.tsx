import { useContext, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Cut } from '../domain/cut.ts';
import type { Mode } from '../domain/saved.ts';
import { Barcode } from './Barcode.tsx';
import { mono } from './Chip.tsx';
import { CutPiece } from './CutPiece.tsx';
import { print } from './japaneseFace.tsx';
import { useShown } from './Photos.tsx';
import type { Photo } from './photoTypes.ts';
import { HideMoney, useMoneyText } from './Receipt.tsx';
import { useTheme } from './theme.ts';
import { TornEdge } from './TornEdge.tsx';

const STICKER_TEAR_DEPTH = 11;

/** 붙인 폭에 맞춰 글자까지 함께 커지고 작아지게 한다. */
function useScale() {
  const [width, setWidth] = useState(0);
  const text = (size: number) => ({ fontFamily: mono, fontSize: Math.max(1, width * size), lineHeight: Math.max(1, width * size * 1.4) });
  return { width, text, onLayout: (w: number) => setWidth(w) };
}

type CutProps = { photo: Photo; totalPhoto?: Photo; cut: Cut; mode: Mode; label: string; amount: string; about: string | null };

/** 사진 위에 올리는 오린 영수증: 상호·합계 조각과 한글 표기, 엔화 금액 */
export function CutSticker({ photo, totalPhoto, cut, mode, label, amount, about }: CutProps) {
  const theme = useTheme();
  const { width, text, onLayout } = useScale();
  // 하프톤은 작은 활자를 뭉개므로 조각은 흑백으로 보여준다.
  const { shown } = useShown(photo, mode === 'color' ? 'color' : 'mono', 9);
  const { shown: totalShown } = useShown(totalPhoto ?? photo, mode === 'color' ? 'color' : 'mono', 9);
  const ink = { color: theme.ink };
  const hidden = useContext(HideMoney);
  const money = useMoneyText();

  return (
    <>
    <View style={[styles.paper, { backgroundColor: theme.paper, padding: width * 0.05, gap: width * 0.03 }]} onLayout={(e) => onLayout(e.nativeEvent.layout.width)}>
      <CutPiece shown={shown} rect={cut.store} frame={cut.local ? cut.frame : undefined} angle={cut.frame?.angle} />
      {!!label && <Text style={[text(0.07), ink]}>{print(money(label))}</Text>}
      {(cut.items ?? []).map((it, i) => (
        <View key={i} style={{ gap: width * 0.01 }}>
          <CutPiece shown={shown} rect={it.rect} frame={cut.local ? cut.frame : undefined} angle={cut.frame?.angle} />
          {!!it.name && <Text style={[text(0.055), ink]}>{print(money(it.name))}</Text>}
        </View>
      ))}
      {totalPhoto
        ? <CutPiece shown={totalShown} rect={cut.total} covered={hidden} />
        : <CutPiece shown={shown} rect={cut.total} frame={cut.local ? cut.frame : undefined} angle={cut.frame?.angle} covered={hidden} />}
      <Text style={[text(0.11), styles.right, { color: theme.accent }]}>{money(amount)}</Text>
      {!!about && <Text style={[text(0.055), styles.right, { color: theme.muted }]}>{money(about)}</Text>}
      <Barcode />
    </View>
    <TornEdge width={width} color={theme.paper} depth={STICKER_TEAR_DEPTH} />
    </>
  );
}

type DayProps = {
  title: string;
  rows: readonly (readonly [string, string])[];
  more: number;
  moreUnit?: '건' | '일';
  total: string;
  totalLabel?: string;
  about: string | null;
};

/** 사진 위에 올리는 하루 영수증: 그날 쓴 항목과 합계 */
export function DaySticker({ title, rows, more, moreUnit = '건', total, totalLabel = '합계', about }: DayProps) {
  const theme = useTheme();
  const { width, text, onLayout } = useScale();
  const ink = { color: theme.ink };
  const rule = [styles.rule, { borderColor: theme.muted }];
  const money = useMoneyText();
  const row = (label: string, value: string, size: number, color: string, key?: number) => (
    <View key={key} style={[styles.row, { gap: width * 0.03 }]}>
      <Text lineBreakStrategyIOS="hangul-word" style={[text(size), styles.label, { color }]} numberOfLines={2}>{print(money(label))}</Text>
      <Text style={[text(size), { color }]}>{money(value)}</Text>
    </View>
  );

  return (
    <>
    <View style={[styles.paper, { backgroundColor: theme.paper, padding: width * 0.07, gap: width * 0.02 }]} onLayout={(e) => onLayout(e.nativeEvent.layout.width)}>
      <Text style={[text(0.065), styles.center, ink]}>RECEIPT CUT</Text>
      <Text style={[text(0.055), styles.center, { color: theme.muted }]}>{title}</Text>
      <View style={rule} />
      {rows.map(([label, value], i) => row(label, value, 0.06, theme.ink, i))}
      {more > 0 && <Text style={[text(0.055), styles.center, { color: theme.muted }]}>외 {more}{moreUnit}</Text>}
      <View style={rule} />
      {row(totalLabel, total, 0.085, theme.accent)}
      {!!about && <Text style={[text(0.055), styles.right, { color: theme.muted }]}>{money(about)}</Text>}
      <Barcode />
    </View>
    <TornEdge width={width} color={theme.paper} depth={STICKER_TEAR_DEPTH} />
    </>
  );
}

const styles = StyleSheet.create({
  paper: { width: '100%' },
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { flex: 1 },
  right: { textAlign: 'right' },
  center: { textAlign: 'center' },
  rule: { borderTopWidth: 1, borderStyle: 'dashed' },
});
