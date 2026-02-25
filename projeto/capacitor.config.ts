import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.whatsaiclone.app',
  appName: 'LOVA',
  webDir: 'dist',
  android: {
    // Keyboard handling - make layout resize when keyboard appears
    // This works together with android:windowSoftInputMode="adjustResize"
    adjustResize: true
  }
};

export default config;
