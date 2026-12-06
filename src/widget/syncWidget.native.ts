import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import type { WidgetSnapshot } from './snapshot.ts';

export async function syncWidget(snapshot: WidgetSnapshot) {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return;
  if (Platform.OS === 'ios') {
    const { default: widget } = await import('./MiniReceipt.ios.tsx');
    widget.updateSnapshot(snapshot);
  } else if (Platform.OS === 'android') {
    const [small, wide, lockBalance] = await Promise.all([
      import('./MiniReceipt.android.tsx'), import('./WideReceipt.android.tsx'), import('./LockBalance.android.tsx'),
    ]);
    small.default.updateSnapshot(snapshot);
    wide.default.updateSnapshot(snapshot);
    lockBalance.default.updateSnapshot(snapshot);
  }
}
