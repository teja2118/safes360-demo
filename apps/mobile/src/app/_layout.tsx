import { useEffect } from 'react';
import { View } from 'react-native';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { I18nProvider } from '@/lib/i18n';
import { SessionProvider, useSession } from '@/lib/session';
import { C, ErrorState } from '@/ui';

void SplashScreen.preventAutoHideAsync();

export default function Root() {
  const [fonts, fontError] = useFonts({ Onest_400Regular, Onest_600SemiBold, Onest_700Bold });
  if (!fonts && !fontError) return null;
  return <I18nProvider><SessionProvider><Gate /></SessionProvider></I18nProvider>;
}
function Gate() {
  const { user, error, retry } = useSession();
  const waiting = user === undefined && !error;
  useEffect(() => { if (!waiting) SplashScreen.hide(); }, [waiting]);
  if (waiting) return <View style={{ flex: 1, backgroundColor: C.navy }} />;
  if (user === undefined) return <View style={{ flex: 1, backgroundColor: C.white }}><ErrorState error={error} retry={retry} /></View>;
  return (
    <>
      <StatusBar style={user ? 'dark' : 'auto'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.mist } }}>
        <Stack.Protected guard={!!user}><Stack.Screen name="(app)" /></Stack.Protected>
        <Stack.Protected guard={!user}><Stack.Screen name="index" /><Stack.Screen name="login" /><Stack.Screen name="register" /><Stack.Screen name="forgot" /></Stack.Protected>
        <Stack.Screen name="legal" options={{ presentation: 'modal' }} />
      </Stack>
    </>);
}
