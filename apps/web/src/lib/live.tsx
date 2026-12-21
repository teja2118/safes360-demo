'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { io, type Socket } from 'socket.io-client';
import type { DeviceDTO, LocationDTO, NotificationDTO, OverviewDTO, PlaybackSpeed, ChildDTO, LngLat, ScenarioId, SimulationSnapshot, SimulationStateDTO, UserDTO, ZoneLike } from '@safes360/shared';
import { API_URL, api, getAccess, refreshSession, setAccess } from './api';
import { useI18n } from './i18n';

export type SimCommand = { action: 'pause' | 'resume' | 'stop' | 'restart' } | { action: 'speed'; speed: PlaybackSpeed } | { action: 'seek'; tSec: number };
/** The control panel talks to this. The public demo runs it in the browser; the dashboard runs it on the server. */
export interface SimController {
  state: SimulationStateDTO | null;
  start: (what: { scenarioId: ScenarioId } | { route: LngLat[] }) => Promise<unknown>;
  control: (c: SimCommand) => Promise<unknown>;
}
export type Zone = ZoneLike & { address?: string | null };

interface Live {
  user: UserDTO; setUser: (u: UserDTO) => void; logout: () => Promise<void>;
  children: ChildDTO[]; child: ChildDTO | null; selectChild: (id: string) => void; reloadChildren: () => Promise<void>;
  overview: OverviewDTO | null; overviewError: unknown; reloadOverview: () => Promise<void>;
  zones: Zone[]; reloadZones: () => Promise<void>;
  unread: number; reloadUnread: () => Promise<void>;
  toasts: NotificationDTO[]; dismiss: (id: string) => void;
  sim: SimController; online: boolean;
  /** Changes whenever new notifications or trips may exist, so lists can refetch. */
  version: number;
}
const Ctx = createContext<Live | null>(null);
export const useLive = () => { const c = useContext(Ctx); if (!c) throw new Error('LiveProvider is missing'); return c; };

/** Restores the session, or sends the visitor to the login page. */
export function useSession(role: UserDTO['role']) {
  const router = useRouter();
  const { setLang } = useI18n();
  const [user, setUser] = useState<UserDTO | null>(null);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(() => {
    setError(null);
    refreshSession().then((u) => {
      if (!u) router.replace(`/login?next=${encodeURIComponent(location.pathname)}`);
      else if (u.role !== role) router.replace(u.role === 'ADMIN' ? '/admin' : '/dashboard');
      else { setUser(u); if (!u.isDemo) setLang(u.settings.language); }
    }).catch(setError);
  }, [role, router, setLang]);
  useEffect(load, [load]);
  const logout = useCallback(async () => { await api('/auth/logout', 'POST').catch(() => undefined); setAccess(null); router.replace('/'); }, [router]);
  return { user, setUser, error, retry: load, logout };
}

export function LiveProvider({ user, setUser, logout, children }: { user: UserDTO; setUser: (u: UserDTO) => void; logout: () => Promise<void>; children: ReactNode }) {
  const [kids, setKids] = useState<ChildDTO[]>([]);
  const [childId, setChildId] = useState<string | null>(null);
  const [overview, setOverview] = useState<OverviewDTO | null>(null);
  const [overviewError, setOverviewError] = useState<unknown>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const [unread, setUnread] = useState(0);
  const [toasts, setToasts] = useState<NotificationDTO[]>([]);
  const [simState, setSim] = useState<SimulationStateDTO | null>(null);
  const [online, setOnline] = useState(true);
  const [version, setVersion] = useState(0);
  const current = useRef<string | null>(null);
  const lastStored = useRef(0);
  const child = kids.find((k) => k.id === childId) ?? null;
  current.current = child?.id ?? null;

  const reloadChildren = useCallback(async () => {
    const list = await api<ChildDTO[]>('/children');
    setKids(list);
    setChildId((id) => (list.some((c) => c.id === id) ? id : list.find((c) => c.id === localStorage.getItem('safes360.child'))?.id ?? list[0]?.id ?? null));
    if (!list.length) setOverview(null);
  }, []);
  const reloadOverview = useCallback(async () => {
    const id = childId;
    if (!id) return;
    try { const o = await api<OverviewDTO>(`/children/${id}/overview`); if (current.current === id) { setOverview(o); setOverviewError(null); } } catch (e) { setOverviewError(e); }
  }, [childId]);
  const reloadZones = useCallback(async () => { if (childId) { const id = childId; const z = await api<Zone[]>(`/children/${id}/zones`); if (current.current === id) setZones(z); } }, [childId]);
  const reloadUnread = useCallback(async () => { setUnread((await api<{ unread: number }>('/notifications?unread=true')).unread); }, []);

  useEffect(() => { reloadChildren().catch(setOverviewError); reloadUnread().catch(() => undefined); }, [reloadChildren, reloadUnread]);
  useEffect(() => {
    if (!childId) return;
    localStorage.setItem('safes360.child', childId);
    setOverview(null); setZones([]); setSim(null);
    void reloadOverview(); reloadZones().catch(() => undefined);
    api<SimulationStateDTO | null>(`/children/${childId}/simulation`).then((s) => current.current === childId && setSim(s)).catch(() => undefined);
  }, [childId, reloadOverview, reloadZones]);

  const patchDevice = useCallback((d: DeviceDTO) => {
    setKids((ks) => ks.map((k) => (k.id === d.childId ? { ...k, device: d } : k)));
    setOverview((o) => (o && o.child.id === d.childId ? { ...o, child: { ...o.child, device: d } } : o));
  }, []);

  useEffect(() => {
    const socket: Socket = io(API_URL, { auth: (cb) => cb({ token: getAccess() }), transports: ['websocket', 'polling'] });
    socket.on('connect', () => { setOnline(true); void reloadUnread().catch(() => undefined); });
    socket.on('disconnect', () => setOnline(false));
    socket.on('connect_error', async (e) => {
      setOnline(false);
      if (e.message === 'UNAUTHENTICATED' && (await refreshSession().catch(() => null))) setTimeout(() => socket.connect(), 500);
    });
    socket.on('notification', (n: NotificationDTO) => {
      setToasts((ts) => [n, ...ts].slice(0, 3));
      setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== n.id)), 9000);
      setUnread((u) => u + 1); setVersion((v) => v + 1);
      setOverview((o) => (o && o.child.id === n.childId ? { ...o, notifications: [n, ...o.notifications].slice(0, 5) } : o));
    });
    socket.on('device', patchDevice);
    socket.on('location', (l: LocationDTO) => setOverview((o) => (o && o.child.id === l.childId && o.mode === 'LIVE' ? { ...o, location: l } : o)));
    socket.on('pulse', (p: OverviewDTO['pulse'] & { childId: string }) => setOverview((o) => (o && o.child.id === p.childId ? { ...o, pulse: p } : o)));
    socket.on('simulation:state', (s: SimulationStateDTO) => { if (s.childId === current.current) { setSim(s); if (s.snapshot.status === 'finished' || s.snapshot.status === 'stopped') setVersion((v) => v + 1); } });
    socket.on('simulation:tick', ({ childId: id, snapshot }: { childId: string; snapshot: SimulationSnapshot }) => { if (id === current.current) setSim((s) => s && { ...s, snapshot }); });
    return () => void socket.disconnect();
  }, [patchDevice, reloadUnread]);

  // While a walk is running, the overview shows the simulated shoe's current reading.
  const snap = simState?.snapshot;
  useEffect(() => {
    if (!snap || !simState || (snap.status !== 'running' && Date.now() - lastStored.current < 1000)) return;
    lastStored.current = Date.now();
    const recordedAt = new Date().toISOString();
    setOverview((o) => (o && o.child.id === simState.childId && o.mode === 'DEMO' ? {
      ...o, pulse: { bpm: snap.pulseBpm, source: 'SIMULATED', recordedAt },
      location: { childId: simState.childId, lat: snap.lat, lng: snap.lng, speedKmh: snap.speedKmh, heading: snap.heading, accuracyM: 5, movement: snap.movement, source: 'SIMULATED', recordedAt },
      child: o.child.device ? { ...o.child, device: { ...o.child.device, batteryPct: snap.batteryPct, lastSeenAt: recordedAt, lastFixAt: recordedAt } } : o.child,
    } : o));
  }, [snap, simState]);
  useEffect(() => { if (version) void reloadOverview(); }, [version, reloadOverview]);

  const sim = useMemo<SimController>(() => ({
    state: simState,
    start: async (what) => setSim(await api(`/children/${childId}/simulation`, 'POST', what)),
    control: async (c) => setSim(await api(`/children/${childId}/simulation/control`, 'POST', c)),
  }), [simState, childId]);

  const value: Live = {
    user, setUser, logout, children: kids, child, selectChild: setChildId, reloadChildren, overview, overviewError, reloadOverview, zones, reloadZones, unread, reloadUnread,
    toasts, dismiss: (id) => setToasts((ts) => ts.filter((x) => x.id !== id)), sim, online, version,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
