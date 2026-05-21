import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { formatDuration, getAppColor, getAppInitial } from '@/utils/riskCalculator';

interface AppCardProps {
  appName: string;
  packageName: string;
  usageDuration: number;
  lastUsed: string;
  dailyLimit?: number;
  icon?: string; // Base64 encoded icon
}

export const AppCard = ({ appName, packageName, usageDuration, lastUsed, dailyLimit = 7200000, icon }: AppCardProps) => {
  const color = getAppColor(packageName);
  const pct   = Math.min((usageDuration / dailyLimit) * 100, 100);
  const barColor = pct > 80 ? '#F44336' : pct > 50 ? '#FF9800' : '#4CAF50';

  return (
    <View style={styles.container}>
      <View style={[styles.icon, { backgroundColor: icon ? 'transparent' : color + '20' }]}>
        {icon ? (
          <Image
            source={{ uri: `data:image/png;base64,${icon}` }}
            style={styles.appIcon}
            resizeMode="contain"
          />
        ) : (
          <Text style={[styles.iconText, { color }]}>{getAppInitial(appName)}</Text>
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.appName}>{appName}</Text>
        <Text style={styles.pkgName}>{packageName}</Text>
        <View style={styles.barBg}>
          <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: barColor }]} />
        </View>
      </View>
      <View style={styles.right}>
        <Text style={[styles.duration, { color }]}>{formatDuration(usageDuration)}</Text>
        <Text style={styles.lastUsed}>
          {new Date(lastUsed).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    padding: 16, borderRadius: 16, marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 3,
  },
  icon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  appIcon: { width: 32, height: 32, borderRadius: 8 },
  iconText: { fontSize: 22, fontWeight: '700' },
  info: { flex: 1 },
  appName: { fontSize: 15, fontWeight: '700', color: '#1a1a2e', marginBottom: 2 },
  pkgName: { fontSize: 11, color: '#aaa', marginBottom: 6 },
  barBg: { height: 5, backgroundColor: '#eee', borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
  right: { alignItems: 'flex-end', marginLeft: 12 },
  duration: { fontSize: 16, fontWeight: '800' },
  lastUsed: { fontSize: 11, color: '#bbb', marginTop: 3 },
});
