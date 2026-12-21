import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import type { ChildDTO, DeviceDTO, LngLat, LocationDTO, NotificationDTO, OverviewDTO, PlaybackSpeed, ScenarioId, SimulationSnapshot, SimulationStateDTO, ZoneLike } from '@safes360/shared';
import { API_URL, api, getAccess, refreshSession } from './api';

export type SimCommand = { action: 'pause' | 'resume' | 'stop' | 'restart' } | { action: 'speed'; speed: PlaybackSpeed } | { action: 'seek'; tSec: number };
export type Zone = ZoneLike & { address?: string | null };
interface Live {
  children: ChildDTO[] | null; child: ChildDTO | null; selectChild: (id: string) => void; reloadChildren: () => Promise<void>;
  overview: OverviewDTO | null; error: unknown; reloadOverview: () => Promise<void>;
  zones: Zone[]; reloadZones: () => Promise<void>; unread: number; reloadUnread: () => Promise<void>;
  banner: NotificationDTO | null; dismiss: () => void; online: boolean;
  sim: SimulationStateDTO | null; startSim: (what: { scenarioId: ScenarioId } | { route: LngLat[] }) => Promise<void>; controlSim: (c: SimCommand) => Promise<void>;
  /** Changes whenever new notifications or trips may exist, so lists can refetch. */
  version: number;
}
const Ctx = createContext<Live | null>(null);
export const useLive = () => useContext(Ctx)!;

export function LiveProvider({ children }: { children: ReactNode }) {
  const [kids, setKids] = useState<ChildDTO[] | null>(null);
  const [childId, setChildId] = useState<string | null>(null);
  const [overview, setOverview] = useState<OverviewDTO | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const [unread, setUnread] = useState(0);
  const [banner, setBanner] = useState<NotificationDTO | null>(null);
  const [sim, setSim] = useState<SimulationStateDTO | null>(null);
  const [online, setOnline] = useState(true);
  const [version, setVersion] = useState(0);
  const child = kids?.find((k) => k.id === childId) ?? null;
  const current = useRef<string | null>(null);
  useEffect(() => { current.current = childId; }, [childId]);

  const reloadChildren = useCallback(async () => {
    try {
      const list = await api<ChildDTO[]>('/children');
      setKids(list); setError(null);
      setChildId((id) => (list.some((c) => c.id === id) ? id : list[0]?.id ?? null));
      if (!list.length) setOverview(null);
    } catch (e) { setError(e); }
  }, []);
  const reloadOverview = useCallback(async () => {
    if (!childId) return;
    try { const o = await api<OverviewDTO>(`/children/${childId}/overview`); if (current.current === childId) { setOverview(o); setError(null); } } catch (e) { setError(e); }
  }, [childId]);
  const reloadZones = useCallback(async () => { if (childId) { const z = await api<Zone[]>(`/children/${childId}/zones`); if (current.current === childId) setZones(z); } }, [childId]);
  const reloadSim = useCallback(async () => { if (childId) { const s = await api<SimulationStateDTO | null>(`/children/${childId}/simulation`); if (current.current === childId) setSim(s); } }, [childId]);
  const reloadUnread = useCallback(async () => setUnread((await api<{ unread: number }>('/notifications?unread=true')).unread), []);

  useEffect(() => { void reloadChildren(); reloadUnread().catch(() => undefined); }, [reloadChildren, reloadUnread]);
  useEffect(() => {
    setOverview(null); setZones([]); setSim(null);
    void reloadOverview(); reloadZones().catch(() => undefined); reloadSim().catch(() => undefined);
  }, [reloadOverview, reloadZones, reloadSim]);

  useEffect(() => {
    let hide: ReturnType<typeof setTimeout>;
    const socket = io(API_URL, { auth: (cb) => cb({ token: getAccess() }), transports: ['websocket'] });
    socket.on('connect', () => setOnline(true));
    socket.on('disconnect', () => setOnline(false));
    socket.on('connect_error', async (e) => {
      setOnline(false);
      if (e.message === 'UNAUTHENTICATED' && (await refreshSession().catch(() => null))) setTimeout(() => socket.connect(), 500);
    });
    socket.on('notification', (n: NotificationDTO) => {
      setBanner(n); clearTimeout(hide); hide = setTimeout(() => setBanner(null), 8000);
      setUnread((u) => u + 1); setVersion((v) => v + 1);
    });
    socket.on('device', (d: DeviceDTO) => {
      setKids((ks) => ks && ks.map((k) => (k.id === d.childId ? { ...k, device: d } : k)));
      setOverview((o) => (o && o.child.id === d.childId ? { ...o, child: { ...o.child, device: d } } : o));
    });
    socket.on('location', (l: LocationDTO) => setOverview((o) => (o && o.child.id === l.childId && o.mode === 'LIVE' ? { ...o, location: l } : o)));
    socket.on('pulse', (p: NonNullable<OverviewDTO['pulse']> & { childId: string }) => setOverview((o) => (o && o.child.id === p.childId ? { ...o, pulse: p } : o)));
    socket.on('simulation:state', (s: SimulationStateDTO) => { if (s.childId === current.current) { setSim(s); if (s.snapshot.status === 'finished' || s.snapshot.status === 'stopped') setVersion((v) => v + 1); } });
    socket.on('simulation:tick', (x: { childId: string; snapshot: SimulationSnapshot }) => { if (x.childId === current.current) setSim((s) => s && { ...s, snapshot: x.snapshot }); });
    return () => { clearTimeout(hide); socket.disconnect(); };
  }, []);

  // Phones pause apps in the background, so catch up on return.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { void reloadOverview(); reloadSim().catch(() => undefined); reloadUnread().catch(() => undefined); } });
    return () => sub.remove();
  }, [reloadOverview, reloadSim, reloadUnread]);
  useEffect(() => { if (version) void reloadOverview(); }, [version, reloadOverview]);

  // While a walk runs, the overview shows the simulated shoe's current reading.
  const shown = useMemo<OverviewDTO | null>(() => {
    const s = sim?.snapshot;
    if (!overview || !s || overview.mode !== 'DEMO' || sim.childId !== overview.child.id || (s.status !== 'running' && s.status !== 'paused')) return overview;
    const recordedAt = new Date().toISOString(), d = overview.child.device;
    return {
      ...overview, pulse: { bpm: s.pulseBpm, source: 'SIMULATED', recordedAt },
      location: { childId: sim.childId, lat: s.lat, lng: s.lng, speedKmh: s.speedKmh, heading: s.heading, accuracyM: 5, movement: s.movement, source: 'SIMULATED', recordedAt },
      child: d ? { ...overview.child, device: { ...d, batteryPct: s.batteryPct, lastSeenAt: recordedAt, lastFixAt: recordedAt } } : overview.child,
    };
  }, [overview, sim]);

  const value: Live = {
    children: kids, child, selectChild: setChildId, reloadChildren, overview: shown, error, reloadOverview, zones, reloadZones, unread, reloadUnread,
    banner, dismiss: () => setBanner(null), online, version, sim,
    startSim: async (what) => setSim(await api(`/children/${childId}/simulation`, 'POST', what)),
    controlSim: async (c) => setSim(await api(`/children/${childId}/simulation/control`, 'POST', c)),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
