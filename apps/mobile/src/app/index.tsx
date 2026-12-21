import { Image, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { LangSwitch } from '@/ui/Auth';
import { Btn, C, Note, T, useAction } from '@/ui';

export default function Welcome() {
  const { t } = useI18n();
  const { enter } = useSession();
  const { height, width } = useWindowDimensions();
  const a = useAction();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.navy }}>
      <StatusBar style="light" />
      <View style={{ flex: 1, padding: 24, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><T size={20} weight={700} color={C.white}>SafeS <T size={20} weight={700} color={C.sky}>360°</T></T><LangSwitch dark /></View>
        <View style={{ flex: 1, justifyContent: 'center' }}><Image source={require('../../assets/shoe.webp')} accessibilityLabel={t('SafeS 360° чевли', 'SafeS 360° shoes')} resizeMode="contain" style={{ width: '112%', marginLeft: '-6%', height: Math.min(height * 0.36, width * 0.85) }} /></View>
        <View style={{ gap: 12 }}>
          <T size={38} weight={700} color={C.white} accessibilityRole="header">{t('Секој чекор е важен.', 'Every Step Matters.')}</T>
          <T size={17} color="rgba(255,255,255,0.78)" style={{ marginBottom: 12 }}>{t('Знајте дека детето стигнало, без да му ѕвоните.', 'Know your child has arrived, without a phone call.')}</T>
          {a.error && <Note tone="error">{a.error}</Note>}
          <Btn kind="light" label={t('Создади сметка', 'Create an account')} onPress={() => router.push('/register')} />
          <Btn kind="glass" label={t('Најави се', 'Log in')} onPress={() => router.push('/login')} />
          <T center weight={600} color={C.sky} accessibilityRole="button" onPress={() => { if (!a.busy) void a.run(() => enter('/auth/demo', {})); }} style={{ padding: 14 }}>{a.busy ? t('Се отвора…', 'Opening…') : t('Испробај со демо сметка', 'Try the demo account')}</T>
        </View>
      </View>
    </SafeAreaView>);
}
