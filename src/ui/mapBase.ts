import L from 'leaflet';

/** 지도 바탕 그림(타일) 주소. 워커·WebGL이 필요 없는 그림 타일이라 휴대폰 웹뷰에서도 뜬다. */
export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_SUBDOMAINS = 'a';
export const ATTRIBUTION = '© OpenStreetMap contributors';
/** 일본과 한국 주변만 보인다. [남서, 북동] */
export const BOUNDS: L.LatLngBoundsLiteral = [[23, 122], [46.5, 149]];
export const JAPAN_CENTER: L.LatLngTuple = [36.4, 137.5];

/** 일본·한국 범위로 제한한 지도를 만든다. 바탕은 흑백으로 보인다. */
export function createMap(container: HTMLElement, center: L.LatLngTuple, zoom: number) {
  const map = L.map(container, {
    center,
    zoom,
    minZoom: 4,
    maxZoom: 18,
    maxBounds: BOUNDS,
    maxBoundsViscosity: 1,
    zoomControl: true,
    attributionControl: false,
    // 휴대폰에서는 한 손가락으로 페이지를 넘기고, 두 손가락으로 지도를 움직인다.
    dragging: !L.Browser.mobile,
    tap: false,
  } as L.MapOptions);
  L.control.attribution({ prefix: false, position: 'bottomleft' }).addAttribution(ATTRIBUTION).addTo(map);
  const layer = L.tileLayer(TILE_URL, { maxZoom: 18, crossOrigin: 'anonymous', className: 'receipt-tiles' });
  layer.addTo(map);
  const style = document.createElement('style');
  style.textContent = '.receipt-tiles{filter:grayscale(1) contrast(1.05)}';
  document.head.appendChild(style);
  return { map, layer, dispose: () => { style.remove(); map.remove(); } };
}
