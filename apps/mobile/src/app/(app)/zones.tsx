import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { LABELS, formatDistance, type ChildDTO, type LngLat, type PlaceDTO, type ZoneLike, type ZoneType } from '@safes360/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive, type Zone } from '@/lib/live';
import { Map, ZONE_COLORS, type MapHandle } from '@/map/Map';
import { PlaceSearch, WithChild } from '@/ui/parts';
import { Slider } from '@/ui/Slider';
import { Btn, C, Card, Choice, Confirm, Field, IconBtn, Muted, Note, Screen, T, useAction } from '@/ui';

interface Draft { id?: string; name: string; type: ZoneType; at: LngLat | null; radiusM: number; address: string | null }
const TYPES: ZoneType[] = ['HOME', 'SCHOOL', 'GRANDPARENTS', 'OTHER'];
export default function Page() { return <WithChild>{(c) => <Zones key={c.id} child={c} />}</WithChild>; }

function Zones({ child }: { child: ChildDTO }) {
  const { t, lang } = useI18n();
  const l = useLive();
  const a = useAction();
  const map = useRef<MapHandle>(null);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [del, setDel] = useState<Zone | null>(null);
  const fitted = useRef(false);
  useEffect(() => {
    if (!ready || fitted.current || !l.zones.length) return;
    fitted.current = true;
    if (l.zones.length > 1) map.current?.fit(l.zones.map((z) => [z.lng, z.lat])); else map.current?.fly([l.zones[0].lng, l.zones[0].lat], 15);
  }, [ready, l.zones]);

  const shown = useMemo<ZoneLike[]>(() => [...l.zones.filter((z) => z.id !== draft?.id), ...(draft?.at ? [{ id: 'draft', name: draft.name, type: draft.type, lng: draft.at[0], lat: draft.at[1], radiusM: draft.radiusM }] : [])], [l.zones, draft]);
  const press = async (p: LngLat) => {
    if (!draft) return;
    setDraft({ ...draft, at: p, address: null });
    const r = await api<PlaceDTO | null>(`/geo/reverse?lat=${p[1]}&lng=${p[0]}&lang=${lang}`).catch(() => null);
    if (r) setDraft((d) => (d && d.at === p ? { ...d, address: [r.label, r.sublabel].filter(Boolean).join(', ').slice(0, 300) } : d));
  };
  const setType = (type: ZoneType) => setDraft((d) => d && { ...d, type, name: !d.name || TYPES.some((x) => LABELS.zone[x][lang] === d.name) ? (type === 'OTHER' ? '' : LABELS.zone[type][lang]) : d.name });
  const save = () => void a.run(async () => {
    const { id, at, ...b } = draft!;
    await api(`/children/${child.id}/zones${id ? `/${id}` : ''}`, id ? 'PATCH' : 'POST', { ...b, name: b.name.trim(), lng: at![0], lat: at![1] });
    await l.reloadZones();
    setDraft(null);
  });
  return (
    <View style={{ flex: 1 }}>
      <Map ref={map} zones={shown} style={{ height: '42%' }} onPress={(p) => void press(p)} onReady={() => setReady(true)} />
      <View style={{ flex: 1 }}><Screen>
        {draft ? (
          <Card title={draft.id ? t('Измени зона', 'Edit zone') : t('Нова безбедна зона', 'New safe zone')}>
            <Choice label={t('Вид', 'Type')} value={draft.type} onChange={setType} options={TYPES.map((x) => [x, LABELS.zone[x][lang]])} />
            <Field label={t('Име', 'Name')} value={draft.name} maxLength={60} onChangeText={(name) => setDraft({ ...draft, name })} />
            <View style={{ gap: 6 }}>
              <T size={14} weight={600}>{t('Локација', 'Location')}</T>
              <PlaceSearch placeholder={t('Пребарај адреса', 'Search an address')} onPick={(p) => { setDraft({ ...draft, at: [p.lng, p.lat], address: [p.label, p.sublabel].filter(Boolean).join(', ').slice(0, 300) }); map.current?.fly([p.lng, p.lat], 16); }} />
              <Muted>{draft.address ?? (draft.at ? `${draft.at[1].toFixed(5)}, ${draft.at[0].toFixed(5)}` : t('Или допрете место на мапата.', 'Or tap a place on the map.'))}</Muted>
            </View>
            <View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={14} weight={600}>{t('Радиус', 'Radius')}</T><T size={14} weight={700}>{formatDistance(draft.radiusM, lang)}</T></View>
              <Slider min={50} max={1000} step={10} value={Math.min(1000, draft.radiusM)} label={t('Радиус', 'Radius')} text={formatDistance(draft.radiusM, lang)} onChange={(radiusM) => setDraft((d) => d && { ...d, radiusM })} />
            </View>
            {a.error && <Note tone="error">{a.error}</Note>}
            <Btn label={t('Зачувај зона', 'Save zone')} busy={a.busy} disabled={!draft.at || !draft.name.trim()} onPress={save} />
            <Btn kind="ghost" label={t('Откажи', 'Cancel')} onPress={() => setDraft(null)} />
          </Card>
        ) : <>
          <Btn icon="plus" label={t('Додади безбедна зона', 'Add a safe zone')} onPress={() => { a.clear(); const type = TYPES.find((x) => !l.zones.some((z) => z.type === x)) ?? 'OTHER'; setDraft({ name: type === 'OTHER' ? '' : LABELS.zone[type][lang], type, at: null, radiusM: 150, address: null }); }} />
          <Card style={{ gap: 0, paddingVertical: 6 }}>
            {!l.zones.length && <Muted style={{ paddingVertical: 10 }}>{t('Додадете дом и училиште за да добивате известувања за влез и излез.', 'Add home and school to be told when your child enters or leaves.')}</Muted>}
            {l.zones.map((z, i) => (
              <View key={z.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: ZONE_COLORS[z.type] }} />
                <Pressable accessibilityRole="button" style={{ flex: 1 }} onPress={() => map.current?.fly([z.lng, z.lat], 16)}><T weight={600}>{z.name}</T><Muted size={13}>{LABELS.zone[z.type][lang]} · {formatDistance(z.radiusM, lang)}</Muted></Pressable>
                <IconBtn icon="edit-2" color={C.muted} label={`${t('Измени', 'Edit')} ${z.name}`} onPress={() => { a.clear(); setDraft({ id: z.id, name: z.name, type: z.type, at: [z.lng, z.lat], radiusM: z.radiusM, address: z.address ?? null }); map.current?.fly([z.lng, z.lat], 16); }} />
                <IconBtn icon="trash-2" color={C.muted} label={`${t('Избриши', 'Delete')} ${z.name}`} onPress={() => setDel(z)} />
              </View>))}
          </Card>
        </>}
      </Screen></View>
      {del && <Confirm title={t(`Да се избрише „${del.name}“?`, `Delete “${del.name}”?`)} body={t('Повеќе нема да добивате известувања за оваа зона.', 'You will stop receiving notifications for this zone.')} action={t('Избриши зона', 'Delete zone')} onClose={() => setDel(null)} onYes={async () => { await api(`/children/${child.id}/zones/${del.id}`, 'DELETE'); await l.reloadZones(); }} />}
    </View>);
}
