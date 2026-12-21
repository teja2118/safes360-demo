import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { Btn, C, Card, Icon, Muted, Screen, T, useAction, type IconName } from '@/ui';

export default function More() {
  const { t } = useI18n();
  const { user, logout } = useSession();
  const a = useAction();
  const items: [Href, IconName, string, string][] = [
    ['/simulation', 'play-circle', t('GPS симулација', 'GPS simulation'), t('Сценарија и сопствени рути', 'Scenarios and your own routes')],
    ['/history', 'clock', t('Историја на рути', 'Route history'), t('Поминати рути и настани', 'Past routes and events')],
    ['/zones', 'shield', t('Безбедни зони', 'Safe zones'), t('Дом, училиште и други места', 'Home, school and other places')],
    ['/child', 'user', t('Профил на дете', 'Child profile'), t('Податоци и безбедносни прагови', 'Details and safety thresholds')],
    ['/device', 'cpu', t('Уреди', 'Device management'), t('Спарување, батерија и сензори', 'Pairing, battery and sensors')],
    ['/settings', 'settings', t('Поставки', 'Settings'), t('Јазик, известувања и приватност', 'Language, notifications and privacy')],
    ['/help', 'help-circle', t('Помош и поддршка', 'Help and support'), t('Чести прашања и пријава на проблем', 'Common questions and problem reports')],
  ];
  return (
    <Screen>
      <Card style={{ gap: 2 }}><T weight={700} size={18}>{user?.fullName}</T><Muted>{user?.email}</Muted></Card>
      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>{items.map(([href, icon, title, sub], i) => (
        <Pressable key={title} accessibilityRole="button" accessibilityLabel={title} onPress={() => router.push(href)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 15, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, backgroundColor: pressed ? C.mist : C.white })}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#e4edff', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} color={C.brand} /></View>
          <View style={{ flex: 1 }}><T weight={600}>{title}</T><Muted size={13}>{sub}</Muted></View><Icon name="chevron-right" color="#8ba0bb" />
        </Pressable>))}
      </Card>
      <Btn kind="ghost" icon="log-out" busy={a.busy} label={t('Одјави се', 'Log out')} onPress={() => void a.run(logout)} />
    </Screen>);
}
