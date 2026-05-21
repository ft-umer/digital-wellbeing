import { NativeModules, Platform } from 'react-native';

const { UsageModule } = NativeModules;

export interface NativeUsageItem {
  packageName: string;
  usageTime: number;
  lastTimeUsed: number;
  icon?: string; // Base64 encoded PNG
}

// Friendly app name lookup
const APP_NAMES: Record<string, string> = {
  'com.google.youtube':       'YouTube',
  'com.instagram.android':    'Instagram',
  'com.whatsapp':             'WhatsApp',
  'com.zhiliaoapp.musically': 'TikTok',
  'com.android.chrome':       'Chrome',
  'com.facebook.katana':      'Facebook',
  'com.twitter.android':      'Twitter / X',
  'com.snapchat.android':     'Snapchat',
  'com.spotify.music':        'Spotify',
  'com.google.android.gm':    'Gmail',
  'com.google.android.apps.maps': 'Google Maps',
};

export const resolveAppName = (packageName: string): string =>
  APP_NAMES[packageName] ?? packageName.split('.').pop() ?? packageName;

export const getUsageStats = async (): Promise<NativeUsageItem[]> => {
  if (Platform.OS !== 'android' || !UsageModule) return [];
  try {
    const data: NativeUsageItem[] = await UsageModule.getTodayUsage();
    return data.filter(d => d.usageTime > 60000); // only apps used > 1 min
  } catch (e) {
    console.warn('UsageModule error:', e);
    return [];
  }
};

export const getAppIcon = async (packageName: string): Promise<string | null> => {
  if (Platform.OS !== 'android' || !UsageModule) return null;
  try {
    const iconBase64: string = await UsageModule.getAppIcon(packageName);
    return iconBase64;
  } catch (e) {
    console.warn('Failed to get app icon for', packageName, e);
    return null;
  }
};
