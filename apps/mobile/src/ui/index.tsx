import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LABELS, formatDateTime, describeNotification, type ChildDTO, type NotificationDTO, type OverviewDTO } from '@safes360/shared';
import { api, errorText } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

/** The same colours as the website. */
export const C = { ink: '#0a1b36', navy: '#071a36', navy2: '#0d2850', brand: '#1b63ee', brandDeep: '#124bc0', sky: '#8fc8ff', mist: '#f3f7fc', line: '#dbe5f1', muted: '#52647f', ok: '#0f7a52', warn: '#8a5200', bad: '#b9283a', white: '#fff' };
export type IconName = ComponentProps<typeof Feather>['name'];
const FONT = { 400: 'Onest_400Regular', 600: 'Onest_600SemiBold', 700: 'Onest_700Bold' } as const;

interface TProps extends TextProps { size?: number; weight?: keyof typeof FONT; color?: string; center?: boolean }
export const T = ({ size = 16, weight = 400, color = C.ink, center, style, ...p }: TProps) => (
  <Text {...p} style={[{ fontFamily: FONT[weight], fontSize: size, lineHeight: Math.round(size * (size > 22 ? 1.2 : 1.45)), color, textAlign: center ? 'center' : undefined }, style]} />);
export const H = (p: TProps) => <T accessibilityRole="header" size={18} weight={700} {...p} />;
export const Muted = (p: TProps) => <T size={14} color={C.muted} {...p} />;
export const Icon = ({ name, size = 20, color = C.ink }: { name: IconName; size?: number; color?: string }) => <Feather name={name} size={size} color={color} accessible={false} />;

export function Btn({ label, onPress, kind = 'primary', icon, busy, disabled, small, style }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger' | 'light' | 'glass'; icon?: IconName; busy?: boolean; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const [bg, fg, border] = { primary: [C.brand, C.white, C.brand], ghost: [C.white, C.ink, '#c9d7e8'], danger: [C.white, C.bad, '#e6b4bb'], light: [C.white, C.navy, C.white], glass: ['rgba(255,255,255,0.1)', C.white, 'rgba(255,255,255,0.3)'] }[kind];
  const off = busy || disabled;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, borderColor: border, minHeight: small ? 44 : 52, paddingHorizontal: small ? 14 : 20, opacity: off ? 0.5 : pressed ? 0.8 : 1 }, style]}>
      {busy ? <ActivityIndicator color={fg} size="small" /> : icon && <Icon name={icon} size={small ? 16 : 18} color={fg} />}
      <T size={small ? 14 : 16} weight={600} color={fg} center style={{ flexShrink: 1 }}>{label}</T>
    </Pressable>);
}
export function IconBtn({ icon, label, onPress, active, color, style }: { icon: IconName; label: string; onPress: () => void; active?: boolean; color?: string; style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }} onPress={onPress} style={({ pressed }) => [s.iconBtn, active && { backgroundColor: C.brand }, pressed && { opacity: 0.7 }, style]}><Icon name={icon} size={20} color={active ? C.white : color ?? C.ink} /></Pressable>;
}
export const Card = ({ children, style, title, action }: { children?: ReactNode; style?: StyleProp<ViewStyle>; title?: string; action?: ReactNode }) => (
  <View style={[s.card, style]}>{title && <View style={s.cardHead}><H style={{ flex: 1 }}>{title}</H>{action}</View>}{children}</View>);

export function Screen({ children, refresh, pad = 16 }: { children: ReactNode; refresh?: () => Promise<unknown>; pad?: number }) {
  const [busy, setBusy] = useState(false);
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.mist }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={{ padding: pad, gap: 14, paddingBottom: 40, width: '100%', maxWidth: 720, alignSelf: 'center' }} keyboardShouldPersistTaps="handled"
        refreshControl={refresh && <RefreshControl refreshing={busy} tintColor={C.brand} onRefresh={() => { setBusy(true); void refresh().catch(() => undefined).finally(() => setBusy(false)); }} />}>{children}</ScrollView>
    </KeyboardAvoidingView>);
}
export function Field({ label, hint, error, secure, style, ...p }: TextInputProps & { label: string; hint?: string; error?: string | null; secure?: boolean }) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ gap: 6 }, style as ViewStyle]}>
      <T size={14} weight={600}>{label}</T>
      <View>
        <TextInput accessibilityLabel={label} placeholderTextColor="#7587a0" {...p} secureTextEntry={secure && !show} onFocus={() => setFocus(true)} onBlur={(e) => { setFocus(false); p.onBlur?.(e); }}
          style={[s.input, p.multiline && { minHeight: 120, textAlignVertical: 'top' }, secure && { paddingRight: 52 }, focus && { borderColor: C.brand }, !!error && { borderColor: C.bad }]} />
        {secure && <Pressable accessibilityRole="button" accessibilityLabel={show ? t('Сокриј лозинка', 'Hide password') : t('Прикажи лозинка', 'Show password')} onPress={() => setShow(!show)} style={s.eye}><Icon name={show ? 'eye-off' : 'eye'} color={C.muted} /></Pressable>}
      </View>
      {error ? <T size={14} color={C.bad} accessibilityRole="alert">{error}</T> : hint ? <Muted size={13}>{hint}</Muted> : null}
    </View>);
}
export function Choice<V extends string | number>({ options, value, onChange, label }: { options: [V, string][]; value: V | null; onChange: (v: V) => void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(([v, text]) => <Pressable key={String(v)} accessibilityRole="radio" accessibilityLabel={text} accessibilityState={{ checked: v === value }} onPress={() => onChange(v)} style={[s.chip, v === value && { backgroundColor: C.brand, borderColor: C.brand }]}><T size={14} weight={600} color={v === value ? C.white : C.ink}>{text}</T></Pressable>)}
    </View>);
}
export function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return <View style={s.toggle}><View style={{ flex: 1 }}><T weight={600}>{label}</T>{hint && <Muted size={13}>{hint}</Muted>}</View><Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: C.brand, false: '#a9b9cd' }} thumbColor={C.white} {...(Platform.OS === 'web' ? { activeThumbColor: C.white } : null)} /></View>;
}
export function Check({ value, onChange, children, label }: { value: boolean; onChange: (v: boolean) => void; children: ReactNode; label: string }) {
  return <View style={{ flexDirection: 'row', gap: 12 }}><Pressable hitSlop={10} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={[s.check, value && { backgroundColor: C.brand, borderColor: C.brand }]}>{value && <Icon name="check" size={16} color={C.white} />}</Pressable><View style={{ flex: 1 }}>{children}</View></View>;
}
const TONES = { info: ['#eaf2ff', '#c8dcfb', C.brand, 'info'], ok: ['#e3f4ec', '#b9e0cd', C.ok, 'check-circle'], warn: ['#fff4e0', '#f1d8a9', C.warn, 'alert-circle'], error: ['#fdebed', '#f2c3c9', C.bad, 'alert-triangle'] } as const;
export function Note({ tone = 'info', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  const [bg, border, fg, icon] = TONES[tone];
  return <View accessibilityRole={tone === 'error' ? 'alert' : undefined} style={[s.note, { backgroundColor: bg, borderColor: border }]}><Icon name={icon} size={18} color={fg} /><T size={14} style={{ flex: 1 }}>{children}</T></View>;
}
export function Badge({ tone = 'info', children }: { tone?: keyof typeof TONES | 'plain'; children: ReactNode }) {
  const [bg, , fg] = tone === 'plain' ? ['#e6edf6', '', C.muted] : TONES[tone];
  return <View style={{ backgroundColor: bg, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }}><T size={12} weight={600} color={fg}>{children}</T></View>;
}
export function ModeBadge({ mode }: { mode: OverviewDTO['mode'] }) {
  const { t } = useI18n();
  return <Badge tone={mode === 'LIVE' ? 'ok' : 'warn'}>{mode === 'LIVE' ? t('УРЕД ВО ЖИВО', 'LIVE DEVICE') : mode === 'DEMO' ? t('ДЕМО РЕЖИМ', 'DEMO MODE') : t('НЕМА УРЕД', 'NO DEVICE')}</Badge>;
}
export const Row = ({ k, v, last }: { k: string; v: ReactNode; last?: boolean }) => (
  <View style={[s.row, last && { borderBottomWidth: 0 }]}><Muted>{k}</Muted>{typeof v === 'string' || typeof v === 'number' ? <T size={15} weight={600} style={{ flexShrink: 1, textAlign: 'right' }}>{v}</T> : v}</View>);
export function Avatar({ child, size = 52 }: { child: Pick<ChildDTO, 'name' | 'avatar'>; size?: number }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  return child.avatar ? <Image source={{ uri: child.avatar }} style={box} accessibilityLabel={child.name} />
    : <View style={[box, { backgroundColor: '#dce8fd', alignItems: 'center', justifyContent: 'center' }]}><T size={size * 0.36} weight={700} color={C.brandDeep}>{child.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</T></View>;
}
export const Loading = ({ label }: { label?: string }) => <View style={s.center} accessibilityRole="progressbar"><ActivityIndicator color={C.brand} size="large" />{label && <Muted>{label}</Muted>}</View>;
export const Empty = ({ icon = 'inbox', title, children }: { icon?: IconName; title: string; children?: ReactNode }) => <View style={[s.center, { paddingVertical: 34 }]}><Icon name={icon} size={30} color="#8ba0bb" /><H center>{title}</H>{typeof children === 'string' ? <Muted center>{children}</Muted> : children}</View>;
export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  const { t, lang } = useI18n();
  return <View style={[s.center, { padding: 28 }]} accessibilityRole="alert"><Icon name="wifi-off" size={30} color={C.bad} /><T center>{errorText(error, lang)}</T><Btn small label={t('Обиди се повторно', 'Try again')} onPress={retry} /></View>;
}
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.shade}>
        <Pressable accessibilityLabel={t('Затвори', 'Close')} style={StyleSheet.absoluteFill} onPress={onClose} />
        <View accessibilityViewIsModal style={s.sheet}><View style={{ flexDirection: 'row', alignItems: 'center' }}><H style={{ flex: 1 }}>{title}</H><IconBtn icon="x" label={t('Затвори', 'Close')} onPress={onClose} /></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14 }}>{children}</ScrollView></View>
      </KeyboardAvoidingView>
    </Modal>);
}
export function Confirm({ title, body, action, onYes, onClose }: { title: string; body: string; action: string; onYes: () => Promise<unknown>; onClose: () => void }) {
  const { t } = useI18n();
  const a = useAction();
  return <Sheet title={title} onClose={onClose}><T color={C.muted}>{body}</T>{a.error && <Note tone="error">{a.error}</Note>}<Btn kind="danger" label={action} busy={a.busy} onPress={() => void a.run(onYes).then((ok) => ok && onClose())} /><Btn kind="ghost" label={t('Откажи', 'Cancel')} onPress={onClose} /></Sheet>;
}
const NOTIF = { success: ['#e3f4ec', C.ok], info: ['#e4edff', C.brand], warning: ['#fff0d6', C.warn], critical: ['#fde3e6', C.bad] } as const;
export function NotifIcon({ n }: { n: Pick<NotificationDTO, 'type' | 'params'> }) {
  const { lang } = useI18n();
  const d = describeNotification(n.type, n.params, lang);
  const [bg, fg] = NOTIF[d.severity];
  return <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={d.category === 'location' ? 'map-pin' : d.category === 'pulse' ? 'heart' : 'cpu'} color={fg} /></View>;
}
export function NotifRow({ n, onPress, action }: { n: NotificationDTO; onPress?: () => void; action?: ReactNode }) {
  const { t, lang } = useI18n();
  const d = describeNotification(n.type, n.params, lang);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} style={{ flex: 1, flexDirection: 'row', gap: 12, paddingVertical: 12 }}>
        <NotifIcon n={n} />
        <View style={{ flex: 1 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><T size={15} weight={600} style={{ flexShrink: 1 }}>{d.title}</T>{!n.readAt && <View accessibilityLabel={t('Непрочитано', 'Unread')} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.brand }} />}</View><Muted>{d.body}</Muted><Muted size={12}>{n.childName} · {formatDateTime(n.createdAt, lang)}{n.source === 'SIMULATED' ? ` · ${t('симулација', 'simulation')}` : ''}</Muted></View>
      </Pressable>{action}
    </View>);
}
export const sourceLabel = (src: 'SIMULATED' | 'DEVICE', lang: 'mk' | 'en') => LABELS.source[src][lang];

export function useAction() {
  const { lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (fn: () => Promise<unknown>) => {
    setBusy(true); setError(null);
    try { await fn(); return true; } catch (e) { setError(errorText(e, lang)); return false; } finally { setBusy(false); }
  }, [lang]);
  return { busy, error, run, clear: useCallback(() => setError(null), []) };
}
export function useFetch<V>(path: string | null, version = 0) {
  const [data, setData] = useState<V | null>(null);
  const [error, setError] = useState<unknown>(null);
  const latest = useRef(path);
  useEffect(() => { latest.current = path; setData(null); }, [path]);
  const reload = useCallback(async () => {
    if (!path) return;
    try { const d = await api<V>(path); if (latest.current === path) { setData(d); setError(null); } } catch (e) { if (latest.current === path) setError(e); }
  }, [path]);
  useEffect(() => { void reload(); }, [reload, version]);
  return { data, error, reload, setData };
}

const s = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: 14, borderWidth: 1, paddingVertical: 8 },
  iconBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 16, gap: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { borderWidth: 1, borderColor: '#bccbdd', borderRadius: 12, minHeight: 50, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, fontFamily: FONT[400], color: C.ink, backgroundColor: C.white },
  eye: { position: 'absolute', right: 2, top: 0, bottom: 0, width: 48, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#c9d7e8', backgroundColor: C.white, paddingHorizontal: 14, justifyContent: 'center' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 },
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 1.5, borderColor: '#8ba0bb', alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 14, padding: 13 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 },
  shade: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(7,26,54,0.55)' },
  sheet: { backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 34, gap: 12, maxHeight: '86%', width: '100%', maxWidth: 720, alignSelf: 'center' },
});
