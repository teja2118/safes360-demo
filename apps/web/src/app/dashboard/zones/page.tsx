'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { LABELS, formatDistance, type LngLat, type PlaceDTO, type ZoneType } from '@safes360/shared';
import { PlaceSearch } from '@/components/MapWorkspace';
import { MapView, ZONE_COLORS, type MapHandle } from '@/components/map/MapView';
import { Panel, WithChild } from '@/components/parts';
import { Confirm, Empty, Field, Note, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive, type Zone } from '@/lib/live';

type Draft = { id?: string; name: string; type: ZoneType; lat: number | null; lng: number | null; radiusM: number; address: string | null };
export default function Page() { return <WithChild>{(c) => <Zones key={c.id} childId={c.id} />}</WithChild>; }

function Zones({ childId }: { childId: string }) {
  const { t, lang } = useI18n();
  const { zones, reloadZones } = useLive();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [del, setDel] = useState<Zone | null>(null);
  const a = useAction();
  const map = useRef<MapHandle>(null);
  const begin = (type: ZoneType) => { a.clear(); setDraft({ name: type === 'OTHER' ? '' : LABELS.zone[type][lang], type, lat: null, lng: null, radiusM: type === 'SCHOOL' ? 200 : 150, address: null }); };
  const place = (lng: number, lat: number, address: string | null) => setDraft((d) => d && { ...d, lng, lat, address });
  const clickMap = async (p: LngLat) => {
    if (!draft) return;
    place(p[0], p[1], null);
    const r = await api<PlaceDTO | null>(`/geo/reverse?lat=${p[1]}&lng=${p[0]}&lang=${lang}`).catch(() => null);
    if (r) setDraft((d) => (d && d.lng === p[0] && d.lat === p[1] ? { ...d, address: [r.label, r.sublabel].filter(Boolean).join(', ').slice(0, 300) } : d));
  };
  const save = () => void a.run(async () => {
    const { id, ...body } = draft!;
    await api(`/children/${childId}/zones${id ? `/${id}` : ''}`, id ? 'PATCH' : 'POST', { ...body, name: body.name.trim() });
    await reloadZones(); setDraft(null);
  });
  const { circles, markers } = useMemo(() => {
    const all = [...zones.filter((z) => z.id !== draft?.id), ...(draft?.lat != null ? [{ ...draft, id: 'draft', lat: draft.lat, lng: draft.lng! }] : [])];
    return { circles: all.map((z) => ({ id: z.id, center: [z.lng, z.lat] as LngLat, radiusM: z.radiusM, color: ZONE_COLORS[z.type] })), markers: all.map((z) => ({ id: `m${z.id}`, at: [z.lng, z.lat] as LngLat, kind: 'zone' as const, zoneType: z.type, label: z.name })) };
  }, [zones, draft]);
  const fitted = useRef(false);
  const fit = (m: MapHandle | null = map.current) => { if (!fitted.current && zones.length && m) { fitted.current = true; if (zones.length > 1) m.fit(zones.map((z) => [z.lng, z.lat]), 110); else m.flyTo([zones[0].lng, zones[0].lat]); } };
  useEffect(() => fit(), [zones]);
  return (
    <div className="grid gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
      <div className="grid content-start gap-5 max-xl:order-2">
        {draft ? (
          <Panel title={draft.id ? t('Измени зона', 'Edit zone') : t('Нова безбедна зона', 'New safe zone')}>
            <div className="grid gap-4">
              <Field label={t('Име', 'Name')} value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              <div><p className="mb-1.5 text-sm font-semibold">{t('Локација', 'Location')}</p><PlaceSearch placeholder={t('Пребарај адреса', 'Search an address')} onPick={(p) => { place(p.lng, p.lat, [p.label, p.sublabel].filter(Boolean).join(', ').slice(0, 300)); map.current?.flyTo([p.lng, p.lat], 16); }} />
                <p className="mt-2 text-sm text-muted">{draft.lat == null ? t('Или кликнете на мапата за да го поставите центарот.', 'Or click the map to place the centre.') : draft.address ?? `${draft.lat.toFixed(5)}, ${draft.lng!.toFixed(5)}`}</p></div>
              <div><label htmlFor="radius" className="mb-2 flex justify-between text-sm font-semibold"><span>{t('Радиус', 'Radius')}</span><span>{draft.radiusM} {t('метри', 'metres')}</span></label>
                <input id="radius" type="range" className="slider" min={50} max={1000} step={10} style={{ ['--p' as string]: `${((Math.min(1000, draft.radiusM) - 50) / 950) * 100}%` }} value={draft.radiusM} onChange={(e) => setDraft({ ...draft, radiusM: Number(e.target.value) })} /></div>
              {a.error && <Note tone="error">{a.error}</Note>}
              <div className="flex gap-2.5"><button className="btn btn-primary flex-1" disabled={a.busy || draft.lat == null || !draft.name.trim()} onClick={save}>{t('Зачувај зона', 'Save zone')}</button><button className="btn btn-ghost" onClick={() => setDraft(null)}>{t('Откажи', 'Cancel')}</button></div>
            </div>
          </Panel>
        ) : (
          <Panel title={t('Додади безбедна зона', 'Add a safe zone')}><div className="grid grid-cols-2 gap-2">{(Object.keys(LABELS.zone) as ZoneType[]).map((k) => <button key={k} className="btn btn-ghost justify-start! px-3! text-left text-sm!" onClick={() => begin(k)}><Plus size={16} className="shrink-0" style={{ color: ZONE_COLORS[k] }} />{LABELS.zone[k][lang]}</button>)}</div></Panel>)}
        <Panel title={t('Зачувани зони', 'Saved zones')} flush>
          {zones.length ? <ul className="divide-y divide-line border-t border-line">{zones.map((z) => (
            <li key={z.id} className="flex items-center gap-3 px-5 py-3.5"><span className="size-3.5 shrink-0 rounded-full" style={{ background: ZONE_COLORS[z.type] }} />
              <button className="min-w-0 flex-1 text-left" onClick={() => map.current?.flyTo([z.lng, z.lat], 16)}><span className="block font-semibold">{z.name}</span><span className="block text-sm text-muted">{LABELS.zone[z.type][lang]} · {formatDistance(z.radiusM, lang)}</span></button>
              <button className="grid size-10 place-items-center rounded-lg text-muted hover:bg-mist hover:text-brand" aria-label={`${t('Измени', 'Edit')} ${z.name}`} onClick={() => { a.clear(); setDraft({ ...z, address: z.address ?? null }); map.current?.flyTo([z.lng, z.lat], 16); }}><Pencil size={17} /></button>
              <button className="grid size-10 place-items-center rounded-lg text-muted hover:bg-mist hover:text-bad" aria-label={`${t('Избриши', 'Delete')} ${z.name}`} onClick={() => setDel(z)}><Trash2 size={17} /></button></li>))}</ul>
            : <Empty title={t('Нема безбедни зони', 'No safe zones')}>{t('Додадете дом и училиште за да добивате известувања за влез и излез.', 'Add home and school to be told when your child enters or leaves.')}</Empty>}
        </Panel>
      </div>
      <div className="card overflow-hidden"><MapView ref={map} picking={!!draft} onClick={clickMap} onReady={fit} markers={markers} circles={circles} className="h-[calc(100dvh-7.5rem)] min-h-[420px] max-xl:h-[55dvh]" /></div>
      {del && <Confirm title={t(`Да се избрише „${del.name}“?`, `Delete “${del.name}”?`)} body={t('Повеќе нема да добивате известувања за оваа зона.', 'You will stop receiving notifications for this zone.')} action={t('Избриши зона', 'Delete zone')} onClose={() => setDel(null)} onYes={async () => { await api(`/children/${childId}/zones/${del.id}`, 'DELETE'); await reloadZones(); }} />}
    </div>
  );
}
