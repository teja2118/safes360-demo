import { Pressable, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '@/lib/i18n';
import { LiveProvider, useLive } from '@/lib/live';
import { C, Icon, NotifRow, T } from '@/ui';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function AppLayout() {
  const { t } = useI18n();
  return (
    <LiveProvider>
      <Stack screenOptions={{ headerTitleStyle: { fontFamily: 'Onest_700Bold', fontSize: 18 }, headerTintColor: C.ink, headerStyle: { backgroundColor: C.white }, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: C.mist } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="simulation" options={{ title: t('GPS симулација', 'GPS simulation') }} />
        <Stack.Screen name="child" options={{ title: t('Профил на дете', 'Child profile') }} />
        <Stack.Screen name="device" options={{ title: t('Уреди', 'Device management') }} />
        <Stack.Screen name="zones" options={{ title: t('Безбедни зони', 'Safe zones') }} />
        <Stack.Screen name="history" options={{ title: t('Историја на рути', 'Route history') }} />
        <Stack.Screen name="settings" options={{ title: t('Поставки', 'Settings') }} />
        <Stack.Screen name="help" options={{ title: t('Помош и поддршка', 'Help and support') }} />
      </Stack>
      <Banner />
    </LiveProvider>);
}
/** New events appear over any screen. */
function Banner() {
  const { t } = useI18n();
  const { banner, dismiss, online } = useLive();
  const { top } = useSafeAreaInsets();
  if (!banner && online) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: top + 8, left: 12, right: 12, alignItems: 'center', gap: 8 }}>
      {!online && <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.navy, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 8 }}><Icon name="wifi-off" size={15} color={C.white} /><T size={13} weight={600} color={C.white}>{t('Повторно поврзување…', 'Reconnecting…')}</T></View>}
      {banner && <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{ width: '100%', maxWidth: 560, backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, boxShadow: '0 12px 32px rgba(7,26,54,0.25)' }}>
        <NotifRow n={banner} onPress={() => { dismiss(); router.navigate('/alerts'); }} action={<Pressable accessibilityRole="button" accessibilityLabel={t('Затвори', 'Close')} onPress={dismiss} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" color={C.muted} /></Pressable>} />
      </View>}
    </View>);
}
