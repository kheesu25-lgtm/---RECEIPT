// 휴대폰: 지금 있는 곳의 위치를 한 번 읽는다. 거절하거나 늦으면(5초) 없는 것으로 한다.
import * as Location from 'expo-location';

import type { VisitPoint } from '../domain/visits.ts';

export async function currentPoint(): Promise<VisitPoint | undefined> {
  let timer: number | undefined;
  try {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return;
    const fix = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<undefined>((resolve) => { timer = setTimeout(resolve, 5000); }),
    ]);
    if (fix) return { latitude: fix.coords.latitude, longitude: fix.coords.longitude };
  } catch {
    return undefined;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
