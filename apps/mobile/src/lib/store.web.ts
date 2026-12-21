/** Browser preview of the app only. It keeps the session for the open tab; real phones use store.ts. */
export const store = {
  get: async (k: string) => sessionStorage.getItem(`safes360.${k}`),
  set: async (k: string, v: string | null) => { if (v == null) sessionStorage.removeItem(`safes360.${k}`); else sessionStorage.setItem(`safes360.${k}`, v); },
};
