// 웹: 브라우저 위치를 한 번 읽는다. 거절하거나 늦으면(5초) 없는 것으로 한다.
import type { VisitPoint } from '../domain/visits.ts';

export function currentPoint(): Promise<VisitPoint | undefined> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(undefined);
    const timer = setTimeout(() => resolve(undefined), 5000);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        clearTimeout(timer);
        resolve({ latitude: coords.latitude, longitude: coords.longitude });
      },
      () => {
        clearTimeout(timer);
        resolve(undefined);
      },
      { timeout: 5000, maximumAge: 60000 },
    );
  });
}
