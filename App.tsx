import { StatusBar } from 'expo-status-bar';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { osakaEvents } from './src/domain/sample';
import { runWallet } from './src/domain/wallet';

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
  const total = wallet.spentKrw.reduce((a, b) => a + b, 0);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.paper}>
        <Text style={styles.title}>OSAKA TRIP</Text>
        <Text style={styles.center}>현금 지출 예시</Text>
        <View style={styles.rule} />
        {wallet.spentKrw.map((value, i) => (
          <Row key={i} label={`${i + 1}일차`} value={won(value)} />
        ))}
        <View style={styles.rule} />
        <Row label="현금 지출 합계" value={won(total)} bold />
        <Row label="남은 현금" value={`${wallet.foreign.toLocaleString('ko-KR')}엔`} />
        <Row label="남은 현금 가치" value={won(wallet.krw)} />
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
