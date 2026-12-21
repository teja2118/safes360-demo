const fs = require('node:fs');
const path = require('node:path');

// The project keeps one .env at its root. Only public values are read from it here.
const env = { ...process.env };
try {
  for (const line of fs.readFileSync(path.join(__dirname, '../../.env'), 'utf8').split(/\r?\n/)) {
    const m = /^(EXPO_PUBLIC_[A-Z_]+|API_PORT)=(.*)$/.exec(line);
    if (m) env[m[1]] ||= m[2].trim().replace(/^"|"$/g, '');
  }
} catch { /* No .env yet: the app falls back to the address of the Expo server. */ }

module.exports = {
  name: 'SafeS 360°', slug: 'safes360', scheme: 'safes360', version: '0.1.0',
  orientation: 'portrait', userInterfaceStyle: 'light', icon: './assets/icon.png',
  ios: { bundleIdentifier: 'com.safesteptechnologies.safes360', supportsTablet: true },
  android: { package: 'com.safesteptechnologies.safes360', adaptiveIcon: { foregroundImage: './assets/adaptive.png', backgroundColor: '#071a36' }, blockedPermissions: ['android.permission.RECORD_AUDIO', 'android.permission.CAMERA'] },
  web: { bundler: 'metro', output: 'single', favicon: './assets/icon.png' },
  plugins: [
    ['expo-router', { root: './src/app' }], 'expo-secure-store', 'expo-font',
    ['expo-splash-screen', { image: './assets/adaptive.png', imageWidth: 220, backgroundColor: '#071a36' }],
    ['expo-image-picker', { photosPermission: 'Choose a photo for your child’s profile.', cameraPermission: false, microphonePermission: false }],
  ],
  extra: { apiUrl: env.EXPO_PUBLIC_API_URL || '', apiPort: env.API_PORT || '4000', googleMapsKey: env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || '' },
};
