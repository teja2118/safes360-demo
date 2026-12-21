import type { LngLat, PlaceDTO, PoiDTO, RouteDTO } from '@safes360/shared';
import { HttpError, config } from '../core';

/** Map providers behind one interface. Google is used when a server key is set, open services otherwise. */
interface GeoProvider {
  search(q: string, lang: string): Promise<PlaceDTO[]>;
  reverse(lat: number, lng: number, lang: string): Promise<PlaceDTO | null>;
  walkingRoute(from: LngLat, to: LngLat): Promise<RouteDTO | null>;
}

async function json(url: string, init: RequestInit = {}) {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(12_000), headers: { 'User-Agent': config.GEO_USER_AGENT, ...init.headers } });
  } catch { throw new HttpError(502, 'MAP_SERVICE_DOWN'); }
  if (!res.ok) throw new HttpError(502, 'MAP_SERVICE_DOWN', `Map service answered ${res.status}`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return res.json() as Promise<any>;
}

// The public Nominatim server allows one request per second, so calls wait their turn.
let queue: Promise<unknown> = Promise.resolve();
let last = 0;
function nominatim(path: string) {
  const job = queue.then(async () => {
    await new Promise((r) => setTimeout(r, Math.max(0, last + 1100 - Date.now())));
    last = Date.now();
    return json(`${config.NOMINATIM_URL}${path}`);
  });
  queue = job.catch(() => undefined);
  return job;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fromNominatim = (r: any): PlaceDTO => {
  const [first, ...rest] = String(r.display_name).split(', ');
  // House numbers come first in some countries; show them together with the street.
  const label = /^\d+\S*$/.test(first) && rest.length ? `${rest.shift()} ${first}` : r.name || first;
  const b = r.boundingbox?.map(Number);
  return { label, sublabel: rest.join(', '), lat: Number(r.lat), lng: Number(r.lon), bbox: b ? [b[2], b[0], b[3], b[1]] : null };
};

const open: GeoProvider = {
  async search(q, lang) {
    return (await nominatim(`/search?format=jsonv2&limit=7&accept-language=${lang}&q=${encodeURIComponent(q)}`)).map(fromNominatim);
  },
  async reverse(lat, lng, lang) {
    const r = await nominatim(`/reverse?format=jsonv2&zoom=18&accept-language=${lang}&lat=${lat}&lon=${lng}`);
    if (r.error) return null;
    const a = r.address ?? {};
    const street = [a.road ?? a.pedestrian ?? a.footway, a.house_number].filter(Boolean).join(' ');
    const city = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county;
    const base = fromNominatim(r);
    return { ...base, lat, lng, label: street || base.label, sublabel: [a.suburb, city, a.country].filter(Boolean).join(', ') || base.sublabel };
  },
  async walkingRoute(from, to) {
    const r = await json(`${config.OSRM_URL}/${from.join(',')};${to.join(',')}?overview=full&geometries=geojson`);
    const route = r.routes?.[0];
    return route?.geometry.coordinates.length > 1 ? { coordinates: route.geometry.coordinates, distanceM: route.distance, provider: 'osrm' } : null;
  },
};

const KEY = config.GOOGLE_MAPS_SERVER_KEY;
const google: GeoProvider = {
  async search(q, lang) {
    const r = await json(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q)}&language=${lang}&key=${KEY}`);
    return googlePlaces(r);
  },
  async reverse(lat, lng, lang) {
    const r = await json(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=${lang}&key=${KEY}`);
    const p = googlePlaces(r)[0];
    return p ? { ...p, lat, lng } : null;
  },
  async walkingRoute(from, to) {
    const at = ([longitude, latitude]: LngLat) => ({ location: { latLng: { latitude, longitude } } });
    const r = await json('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY!, 'X-Goog-FieldMask': 'routes.distanceMeters,routes.polyline' },
      body: JSON.stringify({ origin: at(from), destination: at(to), travelMode: 'WALK', polylineEncoding: 'GEO_JSON_LINESTRING' }),
    });
    const route = r.routes?.[0];
    return route ? { coordinates: route.polyline.geoJsonLinestring.coordinates, distanceM: route.distanceMeters, provider: 'google' } : null;
  },
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function googlePlaces(r: any): PlaceDTO[] {
  if (r.status !== 'OK' && r.status !== 'ZERO_RESULTS') throw new HttpError(502, 'MAP_SERVICE_DOWN', `Google answered ${r.status}`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return r.results.slice(0, 7).map((x: any) => {
    const [label, ...rest] = x.formatted_address.split(', ');
    const v = x.geometry.viewport;
    return { label, sublabel: rest.join(', '), lat: x.geometry.location.lat, lng: x.geometry.location.lng, bbox: v ? [v.southwest.lng, v.southwest.lat, v.northeast.lng, v.northeast.lat] : null };
  });
}

const provider = KEY ? google : open;
export const geoProviderName = KEY ? 'google' : 'openstreetmap';

const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 3600_000) return hit.value as T;
  const value = await load();
  if (cache.size > 1000) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), value });
  return value;
}
const r5 = (n: number) => n.toFixed(5);

export const search = (q: string, lang: string) => cached(`s:${lang}:${q.toLowerCase()}`, () => provider.search(q, lang));
export const reverse = (lat: number, lng: number, lang: string) => cached(`r:${lang}:${lat.toFixed(4)},${lng.toFixed(4)}`, () => provider.reverse(lat, lng, lang));
export const walkingRoute = (a: LngLat, b: LngLat) => cached(`w:${a.map(r5)}:${b.map(r5)}`, async () => {
  const r = await provider.walkingRoute(a, b);
  if (!r) throw new HttpError(404, 'NO_ROUTE');
  return r;
});

const KINDS: Record<PoiDTO['kind'], string> = {
  school: '["amenity"~"^(school|kindergarten)$"]',
  hospital: '["amenity"~"^(hospital|clinic)$"]',
  emergency: '["amenity"~"^(police|fire_station)$"]',
  public: '["amenity"~"^(library|community_centre|townhall)$"]',
};
/** Verifiable places from OpenStreetMap only. The platform holds no crime, incident or "dangerous street" data. */
export const places = (kind: PoiDTO['kind'], [w, s, e, n]: number[]) => cached(`p:${kind}:${[w, s, e, n].map((x) => x.toFixed(3))}`, async () => {
  const q = `[out:json][timeout:10];nwr${KINDS[kind]}(${s},${w},${n},${e});out center 60;`;
  const r = await json(config.OVERPASS_URL, { method: 'POST', body: new URLSearchParams({ data: q }) });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return r.elements.map((x: any): PoiDTO => ({ id: `${x.type}/${x.id}`, name: x.tags?.name ?? '', kind, lat: x.lat ?? x.center.lat, lng: x.lon ?? x.center.lon }));
});
