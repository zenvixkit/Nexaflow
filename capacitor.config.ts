import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nexaflow.app',
  appName: 'NexaFlow',
  webDir: 'www',
  android: {
    allowMixedContent: false
  }
};

export default config;
