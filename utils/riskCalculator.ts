export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface RiskAssessment {
  level: RiskLevel;
  score: number;
  message: string;
}

export const calculateRiskLevel = (dailyUsageMs: number, goalLimitMs: number): RiskAssessment => {
  const pct = (dailyUsageMs / goalLimitMs) * 100;
  if (pct < 50) return { level: 'low',      score: pct, message: 'Great job! Usage is well within limits.' };
  if (pct < 80) return { level: 'medium',   score: pct, message: 'Moderate usage. Consider taking breaks.' };
  if (pct < 100) return { level: 'high',    score: pct, message: 'High usage! Time to reduce screen time.' };
  return             { level: 'critical',   score: pct, message: 'Daily limit exceeded. Take action now!' };
};

export const predictFutureUsage = (historicalData: number[]): number => {
  if (historicalData.length === 0) return 0;
  const avg = historicalData.reduce((s, v) => s + v, 0) / historicalData.length;
  const recent = historicalData.slice(-3);
  const recentAvg = recent.reduce((s, v) => s + v, 0) / recent.length;
  return Math.round(recentAvg * 0.7 + avg * 0.3);
};

export const formatDuration = (ms: number): string => {
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};

export const getRiskColor = (level: RiskLevel): string => {
  switch (level) {
    case 'low':      return '#4CAF50';
    case 'medium':   return '#FF9800';
    case 'high':     return '#FF5722';
    case 'critical': return '#F44336';
  }
};

export const getRiskBg = (level: RiskLevel): string => {
  switch (level) {
    case 'low':      return '#E8F5E9';
    case 'medium':   return '#FFF3E0';
    case 'high':     return '#FBE9E7';
    case 'critical': return '#FFEBEE';
  }
};

export const APP_COLORS: Record<string, string> = {
  'com.google.youtube':       '#FF0000',
  'com.instagram.android':    '#C13584',
  'com.whatsapp':             '#25D366',
  'com.zhiliaoapp.musically': '#010101',
  'com.android.chrome':       '#4285F4',
  'com.facebook.katana':      '#1877F2',
  'com.twitter.android':      '#1DA1F2',
  'com.snapchat.android':     '#FFFC00',
  'com.spotify.music':        '#1DB954',
};

export const getAppColor = (packageName: string): string =>
  APP_COLORS[packageName] ?? '#2196F3';

export const getAppInitial = (appName: string): string =>
  appName.trim().charAt(0).toUpperCase();
