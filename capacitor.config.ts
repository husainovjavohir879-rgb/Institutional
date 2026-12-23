import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.husainov.copytrading',
  appName: 'Copy Trading Platform',
  webDir: 'www',
  server: {
    // Set APP_URL in GitHub Actions to your deployed Vercel URL.
    url: process.env.APP_URL || 'https://example.com',
    cleartext: false,
    androidScheme: 'https',
  },
};

export default config;
