import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { C, Icon, type IconName } from '@/ui';

export const unstable_settings = { initialRouteName: 'home' };
const icon = (name: IconName) => function TabIcon({ color }: { color: unknown }) { return <Icon name={name} size={21} color={color as string} />; };
export default function TabsLayout() {
  const { t } = useI18n();
  const { unread } = useLive();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: C.brand, tabBarInactiveTintColor: C.muted, tabBarLabelStyle: { fontFamily: 'Onest_600SemiBold', fontSize: 10, lineHeight: 14 }, tabBarItemStyle: { paddingHorizontal: 0 }, tabBarStyle: { backgroundColor: C.white, borderTopColor: C.line, height: 62 + bottom, paddingTop: 5, paddingBottom: bottom + 7 }, headerTitleAlign: 'left', headerTitleStyle: { fontFamily: 'Onest_700Bold', fontSize: 22 }, headerStyle: { backgroundColor: C.mist }, headerShadowVisible: false, sceneStyle: { backgroundColor: C.mist } }}>
      <Tabs.Screen name="home" options={{ title: t('Преглед', 'Overview'), headerShown: false, tabBarIcon: icon('home') }} />
      <Tabs.Screen name="map" options={{ title: t('Мапа', 'Map'), headerShown: false, tabBarIcon: icon('map') }} />
      <Tabs.Screen name="alerts" options={{ title: t('Известувања', 'Alerts'), tabBarIcon: icon('bell'), tabBarBadge: unread ? (unread > 99 ? '99+' : unread) : undefined, tabBarBadgeStyle: { backgroundColor: C.bad, color: C.white } }} />
      <Tabs.Screen name="health" options={{ title: t('Здравје', 'Health'), headerTitle: t('Здравје и активност', 'Health and activity'), tabBarIcon: icon('activity') }} />
      <Tabs.Screen name="more" options={{ title: t('Повеќе', 'More'), tabBarIcon: icon('menu') }} />
    </Tabs>);
}
