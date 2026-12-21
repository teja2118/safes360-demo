import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { UserDTO } from '@safes360/shared';
import { ApiError, api, endSession, keep, refreshSession } from './api';
import { useI18n } from './i18n';

interface Session {
  /** undefined while the saved session is being checked. */
  user: UserDTO | null | undefined; error: unknown; retry: () => void;
  enter: (path: string, body: object) => Promise<void>; setUser: (u: UserDTO) => void; logout: () => Promise<void>;
}
const Ctx = createContext<Session | null>(null);
export const useSession = () => useContext(Ctx)!;

export function SessionProvider({ children }: { children: ReactNode }) {
  const { setLang } = useI18n();
  const [user, setUser] = useState<UserDTO | null | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const retry = useCallback(() => { setError(null); refreshSession().then(setUser).catch(setError); }, []);
  useEffect(retry, [retry]);
  const value = useMemo<Session>(() => ({
    user, error, retry, setUser,
    enter: async (path, body) => {
      const u = await keep(await api(path, 'POST', body));
      if (u.role === 'ADMIN') { await endSession(); throw new ApiError(403, 'ADMIN_WEB'); }
      if (!u.isDemo) setLang(u.settings.language);
      setUser(u);
    },
    logout: async () => { await endSession(); setUser(null); },
  }), [user, error, retry, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
