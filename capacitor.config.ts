import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.smarttask.app',
  appName: 'SmartTask',
  webDir: 'dist',
  server: {
    url: 'https://to-do-so-ai-task-management.vercel.app',
    androidScheme: 'https',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#09090b',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_smarttask',
      iconColor: '#4F46E5',
    },
  },
};

export default config;
