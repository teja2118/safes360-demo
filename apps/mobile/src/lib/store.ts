import * as SecureStore from 'expo-secure-store';

/** Keychain on iOS, Keystore-encrypted storage on Android. */
export const store = {
  get: (k: string) => SecureStore.getItemAsync(`safes360.${k}`),
  set: (k: string, v: string | null) => (v == null ? SecureStore.deleteItemAsync(`safes360.${k}`) : SecureStore.setItemAsync(`safes360.${k}`, v)),
};
