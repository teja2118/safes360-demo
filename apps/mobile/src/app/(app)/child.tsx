import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { SHOE_SIZES, type ChildDTO } from '@safes360/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { Avatar, Btn, Card, Choice, Confirm, Field, Loading, Muted, Note, Screen, T, useAction } from '@/ui';

export default function ChildScreen() {
  const l = useLive();
  const [adding, setAdding] = useState(false);
  if (!l.children) return <Loading />;
  const child = adding ? null : l.child;
  return <Form key={child?.id ?? 'new'} child={child} onAdd={() => setAdding(true)} onDone={() => setAdding(false)} canCancel={adding && !!l.children.length} />;
}
const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));
const validDate = (s: string) => { const d = new Date(`${s}T00:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(+d) && d.toISOString().startsWith(s) && +d < Date.now(); };

function Form({ child, onAdd, onDone, canCancel }: { child: ChildDTO | null; onAdd: () => void; onDone: () => void; canCancel: boolean }) {
  const { t } = useI18n();
  const l = useLive();
  const a = useAction(), b = useAction();
  const [ok, setOk] = useState<'profile' | 'safety' | null>(null);
  const [del, setDel] = useState(false);
  const [tried, setTried] = useState(false);
  const [f, setF] = useState({ name: child?.name ?? '', dob: child?.dateOfBirth ?? '', shoeSize: child?.shoeSize ?? null, avatar: child?.avatar ?? null });
  const s = child?.safety;
  const [g, setG] = useState({ deviationM: String(s?.deviationM ?? 70), maxSpeedKmh: String(s?.maxSpeedKmh ?? 15), prolongedStopMin: String(s?.prolongedStopMin ?? 5), lowBatteryPct: String(s?.lowBatteryPct ?? 20), pulseMin: String(s?.pulseMin ?? ''), pulseMax: String(s?.pulseMax ?? '') });

  const photo = () => void a.run(async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.25, base64: true, exif: false });
    const img = r.canceled ? null : r.assets[0];
    if (!img?.base64) return;
    const avatar = `data:${img.mimeType === 'image/png' || img.mimeType === 'image/webp' ? img.mimeType : 'image/jpeg'};base64,${img.base64}`;
    if (avatar.length > 400_000) return setTooBig(true);
    setTooBig(false);
    setF((x) => ({ ...x, avatar }));
  });
  const [tooBig, setTooBig] = useState(false);
  const nameBad = !f.name.trim() ? t('Внесете име.', 'Enter a name.') : null;
  const dobBad = f.dob && !validDate(f.dob) ? t('Користете формат ГГГГ-ММ-ДД, на пример 2017-04-12.', 'Use the format YYYY-MM-DD, for example 2017-04-12.') : null;
  const save = () => {
    setTried(true); setOk(null);
    if (nameBad || dobBad) return;
    void a.run(async () => {
      const c = await api<ChildDTO>(child ? `/children/${child.id}` : '/children', child ? 'PATCH' : 'POST', { name: f.name.trim(), dateOfBirth: f.dob || null, shoeSize: f.shoeSize, avatar: f.avatar });
      await l.reloadChildren();
      l.selectChild(c.id);
      if (child) { await l.reloadOverview(); setOk('profile'); } else { onDone(); router.replace('/device'); }
    });
  };
  const saveSafety = () => { setOk(null); void b.run(async () => {
    await api(`/children/${child!.id}`, 'PATCH', { deviationM: num(g.deviationM), maxSpeedKmh: num(g.maxSpeedKmh), prolongedStopMin: num(g.prolongedStopMin), lowBatteryPct: num(g.lowBatteryPct), pulseMin: num(g.pulseMin), pulseMax: num(g.pulseMax) });
    await l.reloadChildren();
    setOk('safety');
  }); };
  const field = (k: keyof typeof g, label: string, lo: number, hi: number, hint?: string) => {
    const v = num(g[k]), optional = k === 'pulseMin' || k === 'pulseMax';
    return <Field label={label} hint={hint} keyboardType="number-pad" value={g[k]} onChangeText={(x) => setG({ ...g, [k]: x })} error={(v == null ? !optional : !(v >= lo && v <= hi)) ? t(`Внесете број од ${lo} до ${hi}.`, `Enter a number from ${lo} to ${hi}.`) : null} />;
  };
  return (
    <Screen>
      <Card title={child ? t('Основни податоци', 'Basic information') : t('Додади дете', 'Add a child')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Avatar child={{ name: f.name || '?', avatar: f.avatar }} size={84} />
          <View style={{ flex: 1, gap: 8 }}><Btn small kind="ghost" icon="image" label={t('Избери слика', 'Choose photo')} onPress={photo} />{f.avatar && <Btn small kind="ghost" label={t('Тргни слика', 'Remove photo')} onPress={() => setF({ ...f, avatar: null })} />}</View>
        </View>
        {tooBig && <Note tone="error">{t('Сликата е преголема. Изберете помала или исечете ја.', 'The photo is too large. Choose a smaller one or crop it.')}</Note>}
        <Field label={t('Име и презиме', 'Full name')} value={f.name} maxLength={80} onChangeText={(name) => setF({ ...f, name })} error={tried ? nameBad : null} />
        <Field label={t('Датум на раѓање (незадолжително)', 'Date of birth (optional)')} value={f.dob} placeholder={t('ГГГГ-ММ-ДД', 'YYYY-MM-DD')} maxLength={10} onChangeText={(dob) => setF({ ...f, dob })} error={tried ? dobBad : null} />
        <View style={{ gap: 6 }}><T size={14} weight={600}>{t('Број на чевли', 'Shoe size')}</T><Choice label={t('Број на чевли', 'Shoe size')} value={f.shoeSize} onChange={(v) => setF({ ...f, shoeSize: v === f.shoeSize ? null : v })} options={SHOE_SIZES.map((n) => [n, String(n)])} /></View>
        {a.error && <Note tone="error">{a.error}</Note>}
        {ok === 'profile' && <Note tone="ok">{t('Профилот е зачуван.', 'Profile saved.')}</Note>}
        <Btn label={child ? t('Зачувај профил', 'Save profile') : t('Додади дете', 'Add child')} busy={a.busy} onPress={save} />
        {canCancel && <Btn kind="ghost" label={t('Откажи', 'Cancel')} onPress={onDone} />}
        {child && <Btn kind="ghost" icon="plus" label={t('Додади друго дете', 'Add another child')} onPress={onAdd} />}
      </Card>
      {child && <Card title={t('Лични безбедносни поставки', 'Personal safety settings')}>
        {field('deviationM', t('Отстапување од рутата (метри)', 'Route deviation (metres)'), 20, 1000, t('Колку далеку од вообичаената рута за да добиете предупредување.', 'How far from the usual route before you are warned.'))}
        {field('maxSpeedKmh', t('Невообичаена брзина (км/ч)', 'Unusual speed (km/h)'), 5, 120)}
        {field('prolongedStopMin', t('Подолго застанување (минути)', 'Prolonged stop (minutes)'), 1, 120, t('Важи само надвор од безбедните зони.', 'Applies only outside safe zones.'))}
        {field('lowBatteryPct', t('Слаба батерија (%)', 'Low battery (%)'), 5, 50)}
        <T weight={700}>{t('Известувања за пулс', 'Pulse notifications')}</T>
        <Muted>{t('Оставете празно за да бидат исклучени. Платформата не препорачува граници. Ако ви требаат, договорете ги со лекар.', 'Leave empty to keep them off. The platform recommends no limits. If you need them, agree them with a doctor.')}</Muted>
        {field('pulseMin', t('Извести под (bpm)', 'Notify below (bpm)'), 20, 250)}{field('pulseMax', t('Извести над (bpm)', 'Notify above (bpm)'), 20, 250)}
        {b.error && <Note tone="error">{b.error}</Note>}
        {ok === 'safety' && <Note tone="ok">{t('Зачувано. Поставките важат од следното движење.', 'Saved. The settings apply from the next trip.')}</Note>}
        <Btn label={t('Зачувај поставки', 'Save settings')} busy={b.busy} onPress={saveSafety} />
      </Card>}
      {child && <Btn kind="danger" icon="trash-2" label={t('Избриши профил на дете', 'Delete child profile')} onPress={() => setDel(true)} />}
      {del && child && <Confirm title={t(`Да се избрише профилот на ${child.name}?`, `Delete ${child.name}’s profile?`)} body={t('Трајно се бришат профилот, локациите, рутите, зоните, пулсот и известувањата. Ова не може да се врати.', 'Permanently deletes the profile, locations, routes, zones, pulse data and notifications. This cannot be undone.')} action={t('Избриши трајно', 'Delete permanently')} onClose={() => setDel(false)} onYes={async () => { await api(`/children/${child.id}`, 'DELETE'); await l.reloadChildren(); }} />}
    </Screen>);
}
