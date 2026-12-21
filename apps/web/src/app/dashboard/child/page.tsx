'use client';
import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { SHOE_SIZES, type ChildDTO } from '@safes360/shared';
import { Avatar, Panel } from '@/components/parts';
import { Confirm, Field, Note, Select, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';

/** Shrinks a photo in the browser before upload, which also strips its location metadata. */
async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height), c = document.createElement('canvas');
  c.width = c.height = 320;
  c.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 320, 320);
  return c.toDataURL('image/jpeg', 0.85);
}
export default function ChildPage() {
  const { child, children } = useLive();
  const [adding, setAdding] = useState(false);
  const isNew = adding || !children.length;
  return <ChildForm key={isNew ? 'new' : child?.id} child={isNew ? null : child} onAdd={() => setAdding(true)} onDone={() => setAdding(false)} canCancel={adding && !!children.length} />;
}
const num = (s: string) => (s.trim() === '' ? null : Number(s));

function ChildForm({ child, onAdd, onDone, canCancel }: { child: ChildDTO | null; onAdd: () => void; onDone: () => void; canCancel: boolean }) {
  const { t } = useI18n();
  const live = useLive();
  const a = useAction();
  const b = useAction();
  const [ok, setOk] = useState('');
  const [del, setDel] = useState(false);
  const [f, setF] = useState({ name: child?.name ?? '', dateOfBirth: child?.dateOfBirth ?? '', shoeSize: String(child?.shoeSize ?? ''), avatar: child?.avatar ?? null });
  const s = child?.safety;
  const [g, setG] = useState({ deviationM: String(s?.deviationM ?? 70), maxSpeedKmh: String(s?.maxSpeedKmh ?? 15), prolongedStopMin: String(s?.prolongedStopMin ?? 5), lowBatteryPct: String(s?.lowBatteryPct ?? 20), pulseMin: String(s?.pulseMin ?? ''), pulseMax: String(s?.pulseMax ?? '') });
  useEffect(() => { if (ok) { const id = setTimeout(() => setOk(''), 4000); return () => clearTimeout(id); } }, [ok]);
  const save = () => a.run(async () => {
    const body = { name: f.name.trim(), dateOfBirth: f.dateOfBirth || null, shoeSize: num(f.shoeSize), avatar: f.avatar };
    const c = await api<ChildDTO>(child ? `/children/${child.id}` : '/children', child ? 'PATCH' : 'POST', body);
    await live.reloadChildren();
    live.selectChild(c.id);
    await live.reloadOverview();
    setOk('profile');
    onDone();
  });
  const saveSafety = () => b.run(async () => {
    await api(`/children/${child!.id}`, 'PATCH', { deviationM: Number(g.deviationM), maxSpeedKmh: Number(g.maxSpeedKmh), prolongedStopMin: Number(g.prolongedStopMin), lowBatteryPct: Number(g.lowBatteryPct), pulseMin: num(g.pulseMin), pulseMax: num(g.pulseMax) });
    await live.reloadChildren();
    setOk('safety');
  });
  const field = (k: keyof typeof g, label: string, min: number, max: number, hint?: string) => <Field label={label} hint={hint} type="number" min={min} max={max} value={g[k]} onChange={(e) => setG({ ...g, [k]: e.target.value })} />;
  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <Panel title={child ? t('Основни податоци', 'Basic information') : t('Додади дете', 'Add a child')} action={child && <button className="btn btn-ghost btn-sm" onClick={onAdd}><Plus size={16} />{t('Додади дете', 'Add a child')}</button>}>
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="grid gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar child={{ name: f.name || '?', avatar: f.avatar }} size={84} />
            <div className="flex flex-wrap gap-2">
              <label className="btn btn-ghost btn-sm cursor-pointer focus-within:outline-3 focus-within:outline-brand/50">{t('Избери слика', 'Choose photo')}<input type="file" accept="image/*" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) void a.run(async () => { const avatar = await shrink(file); setF((x) => ({ ...x, avatar })); }); }} /></label>
              {f.avatar && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setF({ ...f, avatar: null })}>{t('Тргни слика', 'Remove photo')}</button>}
            </div>
          </div>
          <div className="grid items-end gap-4 sm:grid-cols-3">
            <Field label={t('Име и презиме', 'Full name')} required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <Field label={t('Датум на раѓање (незадолжително)', 'Date of birth (optional)')} type="date" max={new Date().toISOString().slice(0, 10)} value={f.dateOfBirth} onChange={(e) => setF({ ...f, dateOfBirth: e.target.value })} />
            <Select label={t('Број на чевли', 'Shoe size')} value={f.shoeSize} onChange={(e) => setF({ ...f, shoeSize: e.target.value })}><option value="">{t('Не е избран', 'Not set')}</option>{SHOE_SIZES.map((n) => <option key={n}>{n}</option>)}</Select>
          </div>
          {a.error && <Note tone="error">{a.error}</Note>}
          {ok === 'profile' && <Note tone="ok">{t('Профилот е зачуван.', 'Profile saved.')}</Note>}
          <div className="flex gap-2.5"><button className="btn btn-primary" disabled={a.busy || !f.name.trim()}>{child ? t('Зачувај профил', 'Save profile') : t('Додади дете', 'Add child')}</button>{canCancel && <button type="button" className="btn btn-ghost" onClick={onDone}>{t('Откажи', 'Cancel')}</button>}</div>
        </form>
      </Panel>
      {child && (
        <Panel title={t('Лични безбедносни поставки', 'Personal safety settings')}>
          <form onSubmit={(e) => { e.preventDefault(); void saveSafety(); }} className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {field('deviationM', t('Отстапување од рутата (метри)', 'Route deviation (metres)'), 20, 1000, t('Колку далеку од вообичаената рута за да добиете предупредување.', 'How far from the usual route before you are warned.'))}
              {field('maxSpeedKmh', t('Невообичаена брзина (км/ч)', 'Unusual speed (km/h)'), 5, 120, t('Брзина над која движењето се смета за невообичаено.', 'Speed above which movement counts as unusual.'))}
              {field('prolongedStopMin', t('Подолго застанување (минути)', 'Prolonged stop (minutes)'), 1, 120, t('Важи само надвор од безбедните зони.', 'Applies only outside safe zones.'))}
              {field('lowBatteryPct', t('Слаба батерија (%)', 'Low battery (%)'), 5, 50)}
            </div>
            <fieldset className="rounded-xl border border-line p-4">
              <legend className="px-1.5 text-sm font-semibold">{t('Известувања за пулс', 'Pulse notifications')}</legend>
              <p className="mb-3 text-sm leading-relaxed text-muted">{t('Оставете празно за да бидат исклучени. Платформата не препорачува граници. Ако ви требаат, договорете ги со лекар.', 'Leave empty to keep them off. The platform recommends no limits. If you need them, agree them with a doctor.')}</p>
              <div className="grid gap-4 sm:grid-cols-2">{field('pulseMin', t('Извести под (bpm)', 'Notify below (bpm)'), 20, 250)}{field('pulseMax', t('Извести над (bpm)', 'Notify above (bpm)'), 20, 250)}</div>
            </fieldset>
            {b.error && <Note tone="error">{b.error}</Note>}
            {ok === 'safety' && <Note tone="ok">{t('Зачувано. Поставките важат од следното движење.', 'Saved. The settings apply from the next trip.')}</Note>}
            <div><button className="btn btn-primary" disabled={b.busy}>{t('Зачувај поставки', 'Save settings')}</button></div>
          </form>
        </Panel>)}
      {child && <Panel title={t('Бришење на профилот', 'Delete profile')}><p className="mb-4 text-muted">{t('Трајно се бришат профилот, локациите, рутите, зоните, пулсот и известувањата.', 'Permanently deletes the profile, locations, routes, zones, pulse data and notifications.')}</p><button className="btn btn-danger" onClick={() => setDel(true)}>{t('Избриши профил на дете', 'Delete child profile')}</button></Panel>}
      {del && child && <Confirm title={t(`Да се избрише профилот на ${child.name}?`, `Delete ${child.name}’s profile?`)} body={t('Ова не може да се врати.', 'This cannot be undone.')} action={t('Избриши трајно', 'Delete permanently')} onClose={() => setDel(false)} onYes={async () => { await api(`/children/${child.id}`, 'DELETE'); await live.reloadChildren(); }} />}
    </div>
  );
}
