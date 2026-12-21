import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import type { ChildDTO, PlaceDTO } from '@safes360/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { Btn, C, Empty, ErrorState, Icon, Loading, Muted, Note, T, type IconName, useAction } from './index';

/** Waits for the child list, and guides a new parent to create the first profile. */
export function WithChild({ children }: { children: (c: ChildDTO) => ReactNode }) {
  const { t } = useI18n();
  const l = useLive();
  if (l.child) return children(l.child);
  if (l.error) return <ErrorState error={l.error} retry={() => void l.reloadChildren()} />;
  if (!l.children) return <Loading />;
  return <Empty icon="user-plus" title={t('Додадете го вашето дете', 'Add your child')}><Muted center>{t('Потоа поврзете чевли или демо чевел.', 'Then connect shoes or a demo shoe.')}</Muted><Btn label={t('Додади дете', 'Add a child')} onPress={() => router.push('/child')} /></Empty>;
}
/** Street address for a position. While moving it refreshes at most every 12 seconds. */
export function useAddress(lat?: number, lng?: number, moving?: boolean) {
  const { lang } = useI18n();
  const [text, setText] = useState<string | null>(null);
  const key = lat == null || lng == null ? null : moving ? 'moving' : `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const [tick, setTick] = useState(0);
  useEffect(() => { if (!moving) return; const id = setInterval(() => setTick((n) => n + 1), 12_000); return () => clearInterval(id); }, [moving]);
  useEffect(() => {
    if (!key) return setText(null);
    let on = true;
    api<PlaceDTO | null>(`/geo/reverse?lat=${lat}&lng=${lng}&lang=${lang}`).then((r) => on && setText(r ? [r.label, r.sublabel].filter(Boolean).join(', ') : null)).catch(() => undefined);
    return () => { on = false; };
  }, [key, tick, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  return text;
}
export function PlaceSearch({ placeholder, value, icon = 'search', onPick }: { placeholder: string; value?: string; icon?: IconName; onPick: (p: PlaceDTO) => void }) {
  const { t, lang } = useI18n();
  const a = useAction();
  const [q, setQ] = useState(value ?? '');
  const [res, setRes] = useState<PlaceDTO[] | null>(null);
  useEffect(() => setQ(value ?? ''), [value]);
  const go = () => { if (q.trim().length > 1) void a.run(async () => setRes(await api<PlaceDTO[]>(`/geo/search?lang=${lang}&q=${encodeURIComponent(q.trim())}`))); };
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: '#bccbdd', paddingLeft: 14 }}>
        <Icon name={icon} size={18} color={C.muted} />
        <TextInput accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor="#667a96" value={q} onChangeText={(v) => { setQ(v); setRes(null); }} returnKeyType="search" onSubmitEditing={go} style={{ flex: 1, minHeight: 48, paddingHorizontal: 10, fontSize: 16, fontFamily: 'Onest_400Regular', color: C.ink }} />
        <Pressable accessibilityRole="button" accessibilityLabel={t('Пребарај', 'Search')} disabled={a.busy} onPress={go} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>{a.busy ? <ActivityIndicator color={C.brand} /> : <Icon name="arrow-right" color={C.brand} />}</Pressable>
      </View>
      {a.error && <Note tone="error">{a.error}</Note>}
      {res && (
        <View style={{ backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: C.line, maxHeight: 250, overflow: 'hidden' }}>
          <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            {!res.length && <Muted style={{ padding: 14 }}>{t('Нема резултати. Проверете го правописот или додадете град.', 'No results. Check the spelling or add a city.')}</Muted>}
            {res.map((p, i) => <Pressable key={i} accessibilityRole="button" onPress={() => { setQ(p.label); setRes(null); onPick(p); }} style={({ pressed }) => ({ padding: 12, minHeight: 48, backgroundColor: pressed ? C.mist : C.white, borderTopWidth: i ? 1 : 0, borderTopColor: C.line })}><T size={15} weight={600}>{p.label}</T>{!!p.sublabel && <Muted size={12} numberOfLines={1}>{p.sublabel}</Muted>}</Pressable>)}
          </ScrollView>
        </View>)}
    </View>);
}
