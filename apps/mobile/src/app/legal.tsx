import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PRIVACY, TERMS } from '@safes360/shared';
import { useI18n } from '@/lib/i18n';
import { C, Card, H, IconBtn, Muted, Note, Screen, T } from '@/ui';

export default function Legal() {
  const { t } = useI18n();
  const terms = useLocalSearchParams<{ tab?: string }>().tab === 'terms';
  const doc = terms ? TERMS : PRIVACY;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.mist }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8 }}>
        <T size={24} weight={700} accessibilityRole="header" style={{ flex: 1 }}>{terms ? t('Услови за користење', 'Terms of use') : t('Безбедност и приватност', 'Safety and privacy')}</T>
        <IconBtn icon="x" label={t('Затвори', 'Close')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
      <Screen>
        <Card style={{ gap: 18 }}>{doc.map(([title, body]) => <View key={title[0]} style={{ gap: 4 }}><H size={16}>{t(...title)}</H><Muted size={15}>{t(...body)}</Muted></View>)}</Card>
        <Note>{t('Ова е опис на прототипот, а не правен документ.', 'This describes the prototype and is not a legal document.')}</Note>
      </Screen>
    </SafeAreaView>);
}
