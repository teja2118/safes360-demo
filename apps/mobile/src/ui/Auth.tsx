import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '@/lib/i18n';
import { C, IconBtn, T } from './index';

export function AuthScreen({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.white }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingTop: 8, gap: 18, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
          <IconBtn icon="arrow-left" label={t('Назад', 'Back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ marginLeft: -10 }} />
          <T size={30} weight={700} accessibilityRole="header">{title}</T>
          <View style={{ gap: 16 }}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>);
}
export function LangSwitch({ dark }: { dark?: boolean }) {
  const { lang, setLang } = useI18n();
  return (
    <View style={{ flexDirection: 'row', borderRadius: 12, padding: 3, backgroundColor: dark ? 'rgba(255,255,255,0.12)' : '#e6edf6' }}>
      {(['mk', 'en'] as const).map((l) => <T key={l} onPress={() => setLang(l)} accessibilityRole="button" accessibilityState={{ selected: l === lang }} accessibilityLabel={l === 'mk' ? 'Македонски' : 'English'} size={14} weight={600} color={l === lang ? C.brand : dark ? C.white : C.muted} style={{ paddingHorizontal: 13, paddingVertical: 10, borderRadius: 9, overflow: 'hidden', backgroundColor: l === lang ? C.white : 'transparent' }}>{l.toUpperCase()}</T>)}
    </View>);
}
