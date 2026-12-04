import { StatusBar } from 'expo-status-bar';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { osakaEvents } from './src/domain/sample';
import { runWallet } from './src/domain/wallet';

// 지출과 남은 돈은 여행국 통화로만 표기하고, 원화는 환전 기록에만 쓴다.
const yen = (value: number) => `¥${value.toLocaleString('ko-KR')}`;
const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.text, bold && styles.bold]}>{label}</Text>
      <Text style={[styles.text, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

export default function App() {
  const wallet = runWallet(osakaEvents);
  const exchanges = osakaEvents.filter((e) => e.kind === 'exchange');
  const spends = osakaEvents.filter((e) => e.kind === 'spend');
  const brought = exchanges.reduce((sum, e) => sum + e.foreign, 0);
  const total = spends.reduce((sum, e) => sum + e.foreign, 0);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.paper}>
        <Text style={styles.title}>OSAKA TRIP</Text>
        <Text style={styles.center}>현금 지출 예시</Text>
        <View style={styles.rule} />
        {spends.map((e, i) => (
          <Row key={i} label={e.date} value={yen(e.foreign)} />
        ))}
        <View style={styles.rule} />
        <Row label="현금 지출 합계" value={yen(total)} bold />
        <Row label="가져간 경비" value={yen(brought)} />
        <Row label="남은 돈" value={yen(wallet.foreign)} />
        <View style={styles.rule} />
        <Text style={styles.center}>환전 기록</Text>
        {exchanges.map((e, i) => (
          <View key={i}>
            <Row label={e.date} value={`${won(e.krw)} → ${yen(e.foreign)}`} />
            <Row label="적용 환율" value={`100엔 = ${won(Math.round((e.krw / e.foreign) * 10000) / 100)}`} />
          </View>
        ))}
        <View style={styles.rule} />
        <Text style={styles.center}>(・ω・)ノ SEE YOU TOMORROW</Text>
      </View>
      <StatusBar style="dark" />
    </ScrollView>
  );
}

const mono = Platform.select({ ios: 'Courier', default: 'monospace' });

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#d9d9d6' },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  paper: { width: '100%', maxWidth: 340, backgroundColor: '#fbfbf8', padding: 24, gap: 8 },
  title: { fontFamily: mono, fontSize: 22, fontWeight: '700', textAlign: 'center', color: '#111' },
  center: { fontFamily: mono, fontSize: 13, textAlign: 'center', color: '#111' },
  rule: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#777', marginVertical: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  text: { fontFamily: mono, fontSize: 14, color: '#111' },
  bold: { fontWeight: '700', fontSize: 16 },
});
