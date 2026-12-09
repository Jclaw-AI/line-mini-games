// Result map and landing lookup. Both talk to the Geospatial Information Authority of Japan (GSI):
// pale map tiles, and the reverse geocoder that names the town (or returns nothing over the sea).
import { PREFS } from './geo';
import type { Names } from './geo';

type LatLng = { lat: number; lng: number };
export type Area = { pref: Names; town: string } | 'sea';

/** Prefecture and town under a point, 'sea' when the geocoder finds no land, null when it can't be reached. */
export async function lookupArea(p: LatLng): Promise<Area | null> {
  try {
    const url = `https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat=${p.lat.toFixed(5)}&lon=${p.lng.toFixed(5)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const body = await res.json() as { results?: { muniCd?: string; lv01Nm?: string } };
    const code = body.results?.muniCd;
    if (!code) return 'sea';
    const pref = PREFS[Number(code.slice(0, code.length - 3)) - 1];
    if (!pref) return null;
    const town = body.results?.lv01Nm;
    return { pref, town: town && town !== '－' ? town : '' };
  } catch {
    return null;
  }
}

let preview: import('leaflet').Map | null = null;
let previewLayer: import('leaflet').LayerGroup | null = null;
let previewTap: ((p: LatLng) => void) | null = null;

/**
 * Small map in the kick-off picker: the start, a 60 km line in the chosen direction with the
 * stations on it, and the relay goal if there is one. Tapping the map points the kick that way.
 */
export async function showRoute(host: HTMLElement, start: LatLng, line: LatLng, stops: LatLng[], goal: LatLng | null, onTap: (p: LatLng) => void): Promise<void> {
  const [{ default: L }] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
  previewTap = onTap;
  if (!preview || preview.getContainer() !== host) {
    preview?.remove();
    preview = L.map(host, { zoomControl: false, scrollWheelZoom: false, attributionControl: true });
    L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>',
    }).addTo(preview);
    previewLayer = L.layerGroup().addTo(preview);
    preview.on('click', e => previewTap?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
  }
  previewLayer!.clearLayers();
  L.polyline([[start.lat, start.lng], [line.lat, line.lng]], { color: '#ae2922', weight: 3, dashArray: '6 6' }).addTo(previewLayer!);
  for (const s of stops) L.circleMarker([s.lat, s.lng], { radius: 3, color: '#26201c', weight: 1.5, fillColor: '#fff7e7', fillOpacity: 1 }).addTo(previewLayer!);
  const icon = (cls: string, text: string) => L.divIcon({ className: `map-pin ${cls}`, html: `<span>${text}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] });
  L.marker([start.lat, start.lng], { icon: icon('from', '発'), keyboard: false }).addTo(previewLayer!);
  const pts: [number, number][] = [[start.lat, start.lng], [line.lat, line.lng]];
  if (goal) {
    L.marker([goal.lat, goal.lng], { icon: icon('goal', '終'), keyboard: false }).addTo(previewLayer!);
    pts.push([goal.lat, goal.lng]);
  }
  preview.invalidateSize();
  preview.fitBounds(L.latLngBounds(pts).pad(0.15), { animate: false, maxZoom: 11 });
}

let map: import('leaflet').Map | null = null;
let layer: import('leaflet').LayerGroup | null = null;

/** Draw the kick on a small map: a hanko at the start, a dashed arc, an ink mark where it landed. */
export async function showFlight(host: HTMLElement, from: LatLng, to: LatLng, labels: { from: string; to: string }): Promise<void> {
  const [{ default: L }] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
  if (!map) {
    map = L.map(host, { zoomControl: false, scrollWheelZoom: false, attributionControl: true });
    L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>',
    }).addTo(map);
    layer = L.layerGroup().addTo(map);
  }
  layer!.clearLayers();
  // Bend the line a little so it reads as a flight arc rather than a road.
  const mid = { lat: (from.lat + to.lat) / 2, lng: (from.lng + to.lng) / 2 };
  const bend = 0.18;
  const ctrl = { lat: mid.lat + (to.lng - from.lng) * bend, lng: mid.lng - (to.lat - from.lat) * bend };
  const arc: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, u = 1 - t;
    arc.push([u * u * from.lat + 2 * u * t * ctrl.lat + t * t * to.lat, u * u * from.lng + 2 * u * t * ctrl.lng + t * t * to.lng]);
  }
  L.polyline(arc, { color: '#ae2922', weight: 3, dashArray: '6 6', opacity: .9 }).addTo(layer!);
  const pin = (p: LatLng, cls: string, text: string, title: string) => {
    const icon = L.divIcon({ className: `map-pin ${cls}`, html: `<span>${text}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] });
    L.marker([p.lat, p.lng], { icon, title, keyboard: false }).addTo(layer!);
  };
  pin(from, 'from', '発', labels.from);
  pin(to, 'to', '着', labels.to);
  map.invalidateSize();
  map.fitBounds(L.latLngBounds([[from.lat, from.lng], [to.lat, to.lng]]).pad(0.35), { maxZoom: 13, animate: false });
}
