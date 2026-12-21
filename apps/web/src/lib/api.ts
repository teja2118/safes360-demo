import { errorMessage, type Lang, type UserDTO } from '@safes360/shared';

export const API_URL = process.env.NEXT_PUBLIC_API_URL!;

export class ApiError extends Error {
  constructor(public status: number, public code: string, public fields: { path: string }[] = []) { super(code); }
}

/** The access token stays in memory only. The refresh token is an httpOnly cookie that scripts cannot read. */
let access: string | null = null;
let refreshing: Promise<UserDTO | null> | null = null;
export const getAccess = () => access;
export const setAccess = (t: string | null) => { access = t; };

async function raw(path: string, init: RequestInit = {}) {
  let res: Response;
  try {
    // Proxy REST requests through the web origin so auth cookies remain first-party in the browser.
    res = await fetch(`/api/v1${path}`, {
      ...init, credentials: 'include',
      headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(access ? { Authorization: `Bearer ${access}` } : {}) },
    });
  } catch { throw new ApiError(0, 'OFFLINE'); }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body?.error?.code ?? 'INTERNAL', body?.error?.fields);
  return body;
}

export function refreshSession(): Promise<UserDTO | null> {
  refreshing ??= raw('/auth/refresh', { method: 'POST' })
    .then((r) => { access = r.accessToken; return r.user as UserDTO; })
    .catch((e) => { access = null; if (e instanceof ApiError && e.status === 401) return null; throw e; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const init = { method, body: body === undefined ? undefined : JSON.stringify(body) };
  try { return await raw(path, init); } catch (e) {
    if (e instanceof ApiError && e.code === 'UNAUTHENTICATED' && (await refreshSession())) return raw(path, init);
    throw e;
  }
}

export const errorText = (e: unknown, lang: Lang) => errorMessage(e instanceof ApiError ? e.code : null, lang);
