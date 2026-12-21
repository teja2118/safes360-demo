import { circle, type Lang, type LngLat } from '@safes360/shared';

/** The contract every map provider fulfils. Pages never import a provider directly. */
export interface LineStyle { color: string; width: number; dash?: boolean; opacity?: number }
export interface MapAdapter {
  readonly provider: 'google' | 'maplibre';
  readonly hasTraffic: boolean;
  setMarker(id: string, at: LngLat, el: HTMLElement): void;
  removeMarker(id: string): void;
  setLine(id: string, coords: LngLat[], style: LineStyle): void;
  setCircle(id: string, center: LngLat, radiusM: number, color: string): void;
  removeShape(id: string): void;
  fit(points: LngLat[], padding?: number): void;
  flyTo(center: LngLat, zoom?: number): void;
  panTo(center: LngLat): void;
  bounds(): [number, number, number, number];
  zoom(): number;
  setTraffic(on: boolean): void;
  destroy(): void;
}
export interface MapOptions { center: LngLat; zoom: number; lang: Lang; onClick: (p: LngLat) => void; onMoveEnd: () => void; onUserMove: () => void }

const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
export const createMap = (el: HTMLElement, o: MapOptions): Promise<MapAdapter> => (GOOGLE_KEY ? googleMap(el, o, GOOGLE_KEY) : mapLibre(el, o));

async function mapLibre(el: HTMLElement, o: MapOptions): Promise<MapAdapter> {
  const { default: ml } = await import('maplibre-gl');
  const map = new ml.Map({ container: el, style: 'https://tiles.openfreemap.org/styles/bright', center: o.center, zoom: o.zoom, attributionControl: { compact: true }, cooperativeGestures: false });
  map.addControl(new ml.NavigationControl({ visualizePitch: false }), 'bottom-right');
  map.addControl(new ml.ScaleControl({ maxWidth: 110 }), 'bottom-left');
  map.dragRotate.disable();
  await new Promise<void>((ok, fail) => {
    const timer = setTimeout(() => fail(new Error('MAP_TIMEOUT')), 25_000);
    map.once('load', () => { clearTimeout(timer); ok(); });
  }).catch((e) => { map.remove(); throw e; });
  // Prefer names in the interface language, then the local name.
  for (const l of map.getStyle().layers) {
    if (l.type !== 'symbol' || !JSON.stringify(l.layout?.['text-field'] ?? '').includes('name')) continue;
    map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', `name:${o.lang}`], ['get', 'name']]);
  }
  map.on('click', (e) => o.onClick([e.lngLat.wrap().lng, e.lngLat.lat]));
  map.on('moveend', o.onMoveEnd);
  map.on('dragstart', o.onUserMove);

  const markers = new Map<string, InstanceType<typeof ml.Marker>>();
  const firstLabel = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
  const put = (id: string, geometry: GeoJSON.Geometry, layers: () => void) => {
    const data: GeoJSON.Feature = { type: 'Feature', properties: {}, geometry };
    const src = map.getSource(id) as InstanceType<typeof ml.GeoJSONSource> | undefined;
    if (src) src.setData(data); else { map.addSource(id, { type: 'geojson', data }); layers(); }
  };
  return {
    provider: 'maplibre', hasTraffic: false,
    setMarker(id, at, node) {
      const m = markers.get(id);
      if (m && m.getElement() === node) return void m.setLngLat(at);
      m?.remove();
      markers.set(id, new ml.Marker({ element: node }).setLngLat(at).addTo(map));
    },
    removeMarker(id) { markers.get(id)?.remove(); markers.delete(id); },
    setLine(id, coordinates, s) {
      put(id, { type: 'LineString', coordinates }, () => map.addLayer({ id, type: 'line', source: id, layout: { 'line-cap': 'round', 'line-join': 'round' } }, firstLabel));
      map.setPaintProperty(id, 'line-color', s.color);
      map.setPaintProperty(id, 'line-width', s.width);
      map.setPaintProperty(id, 'line-opacity', s.opacity ?? 1);
      if (s.dash) map.setPaintProperty(id, 'line-dasharray', [0.2, 1.9]);
    },
    setCircle(id, center, radiusM, color) {
      put(id, { type: 'Polygon', coordinates: [circle(center, radiusM)] }, () => {
        map.addLayer({ id, type: 'fill', source: id }, firstLabel);
        map.addLayer({ id: `${id}~edge`, type: 'line', source: id }, firstLabel);
      });
      map.setPaintProperty(id, 'fill-color', color); map.setPaintProperty(id, 'fill-opacity', 0.16);
      map.setPaintProperty(`${id}~edge`, 'line-color', color); map.setPaintProperty(`${id}~edge`, 'line-width', 2);
    },
    removeShape(id) {
      for (const l of [id, `${id}~edge`]) if (map.getLayer(l)) map.removeLayer(l);
      if (map.getSource(id)) map.removeSource(id);
    },
    fit(points, padding = 70) {
      const b = new ml.LngLatBounds(); points.forEach((p) => b.extend(p));
      const box = map.getContainer();
      map.fitBounds(b, { padding: Math.min(padding, box.clientHeight / 5, box.clientWidth / 5), maxZoom: 17, duration: 900 });
    },
    flyTo: (center, zoom = 16) => void map.flyTo({ center, zoom, duration: 1400 }),
    panTo: (center) => void map.easeTo({ center, duration: 500 }),
    bounds() { const b = map.getBounds(); return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]; },
    zoom: () => map.getZoom(),
    setTraffic() {},
    destroy() { markers.clear(); map.remove(); },
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
let loader: Promise<any> | null = null;
function loadGoogle(key: string, lang: Lang) {
  const w = window as any;
  loader ??= new Promise((ok, fail) => {
    w.__safes360Maps = () => ok(w.google.maps);
    w.gm_authFailure = () => fail(new Error('GOOGLE_KEY_REJECTED'));
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&language=${lang}&loading=async&callback=__safes360Maps`;
    s.onerror = () => { loader = null; fail(new Error('GOOGLE_UNREACHABLE')); };
    document.head.append(s);
  });
  return loader;
}

async function googleMap(el: HTMLElement, o: MapOptions, key: string): Promise<MapAdapter> {
  const g = await loadGoogle(key, o.lang);
  const ll = ([lng, lat]: LngLat) => ({ lat, lng });
  // Street View is available through the standard pegman control.
  const map = new g.Map(el, { center: ll(o.center), zoom: o.zoom, mapTypeControl: true, streetViewControl: true, fullscreenControl: false, gestureHandling: 'greedy', clickableIcons: false });
  map.addListener('click', (e: any) => o.onClick([e.latLng.lng(), e.latLng.lat()]));
  map.addListener('idle', o.onMoveEnd);
  map.addListener('dragstart', o.onUserMove);
  await new Promise<void>((ok) => { const l = map.addListener('idle', () => { l.remove(); ok(); }); });

  class HtmlMarker extends g.OverlayView {
    constructor(public node: HTMLElement, public at: LngLat) { super(); (this as any).setMap(map); }
    onAdd() { this.node.style.position = 'absolute'; (this as any).getPanes().overlayMouseTarget.append(this.node); g.OverlayView.preventMapHitsFrom(this.node); }
    draw() {
      const p = (this as any).getProjection()?.fromLatLngToDivPixel(new g.LatLng(ll(this.at)));
      if (p) this.node.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`;
    }
    onRemove() { this.node.remove(); }
  }
  const markers = new Map<string, any>();
  const shapes = new Map<string, any>();
  const traffic = new g.TrafficLayer();
  return {
    provider: 'google', hasTraffic: true,
    setMarker(id, at, node) {
      const m = markers.get(id);
      if (m && m.node === node) { m.at = at; return m.draw(); }
      m?.setMap(null);
      markers.set(id, new HtmlMarker(node, at));
    },
    removeMarker(id) { markers.get(id)?.setMap(null); markers.delete(id); },
    setLine(id, coords, s) {
      const dots = { icon: { path: g.SymbolPath.CIRCLE, scale: s.width / 2, fillColor: s.color, fillOpacity: s.opacity ?? 1, strokeWeight: 0 }, repeat: `${s.width * 2}px` };
      const opt = { path: coords.map(ll), strokeColor: s.color, strokeWeight: s.width, strokeOpacity: s.dash ? 0 : s.opacity ?? 1, icons: s.dash ? [dots] : [], clickable: false };
      if (shapes.has(id)) shapes.get(id).setOptions(opt); else shapes.set(id, new g.Polyline({ ...opt, map }));
    },
    setCircle(id, center, radius, color) {
      const opt = { center: ll(center), radius, fillColor: color, fillOpacity: 0.16, strokeColor: color, strokeWeight: 2, clickable: false };
      if (shapes.has(id)) shapes.get(id).setOptions(opt); else shapes.set(id, new g.Circle({ ...opt, map }));
    },
    removeShape(id) { shapes.get(id)?.setMap(null); shapes.delete(id); },
    fit(points, padding = 70) { const b = new g.LatLngBounds(); points.forEach((p) => b.extend(ll(p))); map.fitBounds(b, padding); },
    flyTo(center, zoom = 16) { map.setZoom(zoom); map.panTo(ll(center)); },
    panTo: (center) => map.panTo(ll(center)),
    bounds() { const b = map.getBounds().toJSON(); return [b.west, b.south, b.east, b.north]; },
    zoom: () => map.getZoom(),
    setTraffic: (on) => traffic.setMap(on ? map : null),
    destroy() { markers.forEach((m) => m.setMap(null)); shapes.forEach((s) => s.setMap(null)); el.replaceChildren(); },
  };
}
