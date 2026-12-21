import Constants from 'expo-constants';
import { errorMessage, type Lang, type UserDTO } from '@safes360/shared';
import { store } from './store';

const extra = Constants.expoConfig?.extra as Record<string, unknown> | undefined;
const text = (v: unknown) => (typeof v === 'string' && v ? v : null);
const expoHost = Constants.expoConfig?.hostUri?.split(':')[0];
/** Set EXPO_PUBLIC_API_URL, or in development the API is expected on the same computer as Expo. */
export const API_URL = (text(extra?.apiUrl) || `http://${expoHost || 'localhost'}:${text(extra?.apiPort) || '4000'}`).replace(/\/$/, '');
export const GOOGLE_KEY = text(extra?.googleMapsKey);

export class ApiError extends Error {
  constructor(public status: number, public code: string) { super(code); }
}
interface Auth { accessToken: string; refreshToken: string; user: UserDTO }
let access: string | null = null;
let refreshing: Promise<UserDTO | null> | null = null;
export const getAccess = () => access;

async function raw(path: string, method: string, body?: unknown) {
  let res: Response;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 30_000);
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, {
      method, signal: ctl.signal, credentials: 'omit', body: body === undefined ? undefined : JSON.stringify(body),
      headers: { 'X-Client': 'mobile', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(access ? { Authorization: `Bearer ${access}` } : {}) },
    });
  } catch { throw new ApiError(0, 'OFFLINE'); } finally { clearTimeout(timer); }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? 'INTERNAL');
  return json;
}
export async function keep(a: Auth) { access = a.accessToken; await store.set('refresh', a.refreshToken); return a.user; }

/** Returns null when there is no valid session. Throws when the server cannot be reached, so a parent is not logged out by a bad connection. */
export function refreshSession(): Promise<UserDTO | null> {
  refreshing ??= (async () => {
    const refreshToken = await store.get('refresh');
    if (!refreshToken) return null;
    try { return await keep(await raw('/auth/refresh', 'POST', { refreshToken })); } catch (e) {
      if (e instanceof ApiError && e.status === 401) { access = null; await store.set('refresh', null); return null; }
      throw e;
    }
  })().finally(() => { refreshing = null; });
  return refreshing;
}
export async function endSession() {
  const refreshToken = await store.get('refresh');
  if (refreshToken) await raw('/auth/logout', 'POST', { refreshToken }).catch(() => undefined);
  access = null;
  await store.set('refresh', null);
}
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  try { return await raw(path, method, body); } catch (e) {
    if (e instanceof ApiError && e.code === 'UNAUTHENTICATED' && (await refreshSession())) return raw(path, method, body);
    throw e;
  }
}
export const errorText = (e: unknown, lang: Lang) => errorMessage(e instanceof ApiError ? e.code : null, lang);
