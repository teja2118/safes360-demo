'use client';
import { useCallback, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { CircleAlert, Info, LoaderCircle, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { api, errorText } from '@/lib/api';

export function Logo({ light, small }: { light?: boolean; small?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-bold tracking-tight ${small ? 'text-lg' : 'text-xl'} ${light ? 'text-white' : 'text-ink'}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={small ? 30 : 36} height={small ? 30 : 36} />
      <span>SafeS <span className={light ? 'text-sky' : 'text-brand'}>360°</span></span>
    </span>
  );
}

export function LangSwitch({ light }: { light?: boolean }) {
  const { lang, setLang } = useI18n();
  return (
    <div role="group" aria-label="Јазик / Language" className={`inline-flex rounded-lg p-0.5 text-sm font-semibold ${light ? 'bg-white/10' : 'bg-mist'}`}>
      {(['mk', 'en'] as const).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} title={l === 'mk' ? 'Македонски' : 'English'}
          className={`min-h-8 rounded-md px-2.5 ${lang === l ? (light ? 'bg-white text-ink' : 'bg-white text-brand shadow-sm') : light ? 'text-white/75 hover:text-white' : 'text-muted hover:text-ink'}`}>
          {l === 'mk' ? 'МК' : 'EN'}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, error, ...p }: { label: string; hint?: string; error?: string } & ComponentProps<'input'>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={hint || error ? `${id}-h` : undefined} {...p} />
      {(error || hint) && <p id={`${id}-h`} className={`mt-1.5 text-sm ${error ? 'font-medium text-bad' : 'text-muted'}`}>{error || hint}</p>}
    </div>
  );
}
export function Select({ label, children, ...p }: { label: string } & ComponentProps<'select'>) {
  const id = useId();
  return <div><label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label><select id={id} className="input" {...p}>{children}</select></div>;
}
export function TextArea({ label, ...p }: { label: string } & ComponentProps<'textarea'>) {
  const id = useId();
  return <div><label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label><textarea id={id} rows={5} className="input" {...p} /></div>;
}
export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-6 py-3.5">
      <span><span className="block font-semibold">{label}</span>{hint && <span className="mt-0.5 block text-sm leading-relaxed text-muted">{hint}</span>}</span>
      <span className="relative mt-0.5 shrink-0">
        <input type="checkbox" role="switch" className="peer absolute inset-0 size-full cursor-pointer opacity-0" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="block h-7 w-12 rounded-full bg-[#a9b9cd] transition peer-checked:bg-brand peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand/50" />
        <span className="absolute top-1 left-1 size-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
export function Check({ children, ...p }: { children: ReactNode } & ComponentProps<'input'>) {
  return <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-brand" {...p} /><span>{children}</span></label>;
}

export function Note({ tone = 'info', children, className = '' }: { tone?: 'info' | 'error' | 'ok' | 'warn'; children: ReactNode; className?: string }) {
  const c = { info: 'border-brand/25 bg-[#edf4ff] text-ink', error: 'border-bad/30 bg-[#fdf0f1] text-[#8b1a29]', ok: 'border-ok/30 bg-[#ecf8f2] text-[#0a5a3c]', warn: 'border-warn/30 bg-[#fff6e6] text-[#6e4100]' }[tone];
  const Icon = tone === 'info' || tone === 'ok' ? Info : CircleAlert;
  return <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm leading-relaxed ${c} ${className}`}><Icon size={18} className="mt-0.5 shrink-0" /><div>{children}</div></div>;
}
export function Loading({ className = 'py-20' }: { className?: string }) {
  const { t } = useI18n();
  return <div role="status" className={`flex items-center justify-center gap-3 text-muted ${className}`}><LoaderCircle className="animate-spin" size={22} />{t('Се вчитува…', 'Loading…')}</div>;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="grid justify-items-center gap-3 px-6 py-12 text-center"><p className="text-lg font-semibold">{title}</p>{children && <div className="max-w-[46ch] text-muted">{children}</div>}</div>;
}
export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  const { lang, t } = useI18n();
  return <div className="grid justify-items-start gap-3 p-6"><Note tone="error">{errorText(error, lang)}</Note><button className="btn btn-ghost btn-sm" onClick={retry}>{t('Обиди се повторно', 'Try again')}</button></div>;
}
export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'ok' | 'warn' | 'bad' | 'brand' | 'navy'; children: ReactNode }) {
  const c = { neutral: 'bg-[#e9eff7] text-[#3d4f6b]', ok: 'bg-[#e0f4ea] text-[#0a5a3c]', warn: 'bg-[#ffefd1] text-[#6e4100]', bad: 'bg-[#fde4e7] text-[#8b1a29]', brand: 'bg-[#e1ecff] text-[#0f43ad]', navy: 'bg-navy text-white' }[tone];
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${c}`}>{children}</span>;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useI18n();
  useEffect(() => { const d = ref.current!; d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} className="m-auto max-h-[90dvh] w-[min(94vw,560px)] rounded-2xl p-0 shadow-lift backdrop:bg-navy/55">
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5"><h2 className="text-lg font-bold">{title}</h2><button className="grid size-10 place-items-center rounded-lg hover:bg-mist" onClick={onClose} aria-label={t('Затвори', 'Close')}><X size={20} /></button></div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}
export function Confirm({ title, body, action, onYes, onClose }: { title: string; body: ReactNode; action: string; onYes: () => Promise<unknown>; onClose: () => void }) {
  const { t } = useI18n();
  const a = useAction();
  return (
    <Modal title={title} onClose={onClose}>
      <div className="leading-relaxed text-muted">{body}</div>
      {a.error && <Note tone="error" className="mt-4">{a.error}</Note>}
      <div className="mt-6 flex justify-end gap-2.5"><button className="btn btn-ghost" onClick={onClose}>{t('Откажи', 'Cancel')}</button><button className="btn btn-danger" disabled={a.busy} onClick={() => a.run(onYes).then((ok) => ok && onClose())}>{action}</button></div>
    </Modal>
  );
}

/** Runs an async action with busy and translated error state. Resolves to true on success. */
export function useAction() {
  const { lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [raw, setRaw] = useState<unknown>(null);
  const run = useCallback(async (f: () => Promise<unknown>) => {
    setBusy(true); setRaw(null);
    try { await f(); return true; } catch (e) { setRaw(e); return false; } finally { setBusy(false); }
  }, []);
  return { busy, run, error: raw ? errorText(raw, lang) : null, clear: () => setRaw(null) };
}
export function useFetch<T>(path: string | null) {
  const [s, set] = useState<{ path: string | null; data: T | null; error: unknown }>({ path: null, data: null, error: null });
  const current = useRef(path);
  current.current = path;
  const reload = useCallback(async () => {
    if (!path) return;
    try { const data = await api<T>(path); if (current.current === path) set({ path, data, error: null }); } catch (error) { if (current.current === path) set((p) => ({ path, data: p.path === path ? p.data : null, error })); }
  }, [path]);
  useEffect(() => { void reload(); }, [reload]);
  const fresh = s.path === path;
  return { data: fresh ? s.data : null, error: fresh ? s.error : null, loading: !!path && !fresh, reload };
}
