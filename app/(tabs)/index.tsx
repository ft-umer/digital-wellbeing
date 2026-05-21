import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { aiService } from '@/services/ai';
import { NudgeCard } from '@/components/NudgeCard';
import { SuggestionCard } from '@/components/SuggestionCard';
import {
  calculateRiskLevel, formatDuration,
  getRiskColor, getRiskBg,
} from '@/utils/riskCalculator';

export default function DashboardScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);
  const [totalUsage,   setTotalUsage]   = useState(0);
  const [dailyLimit,   setDailyLimit]   = useState(7200000);
  const [totalPoints,  setTotalPoints]  = useState(0);
  const [topApps,      setTopApps]      = useState<any[]>([]);
  const [weeklyData,   setWeeklyData]   = useState<{ date: string; total: number }[]>([]);
  const [nudges,       setNudges]       = useState<any[]>([]);
  const [suggestions,  setSuggestions]  = useState<any[]>([]);

const loadData = async () => {
  if (!user) return;
  try {
    await api.seedDemoDataIfEmpty(user.id);

   const isSystemApp = (packageName: string): boolean => {
  // Filter out the app itself
  if (
    packageName === 'com.appusagemonitor' ||
    packageName === 'pk.com.telenor.phoenix' ||
    packageName === 'com.google.android.gm' ||
    packageName.includes('digitalwelbeing') ||
    packageName.includes('digitalwellbeing')
  )
    return true;

  // Explicit allow-list — only show these categories of apps
  const USER_APP_PREFIXES = [
    'com.instagram',
    'com.facebook',
    'com.twitter',
    'com.snapchat',
    'com.tiktok',
    'com.zhiliaoapp',
    'com.whatsapp',
    'com.telegram',
    'com.netflix',
    'com.spotify',
    'com.amazon',
    'com.uber',
    'com.google.android.youtube',
    'com.google.android.gm',
    'com.google.android.apps',
    'com.google.android.calendar',
    'com.google.android.keep',
    'com.google.android.maps',
    'com.microsoft',
    'com.linkedin',
    'com.pinterest',
    'com.reddit',
    'com.discord',
    'com.twitch',
    'org.mozilla',
    'com.opera',
    'com.brave',
    'com.samsung.android.app',
  ];

  if (USER_APP_PREFIXES.some((p) => packageName.startsWith(p))) return false;

  if (packageName === 'android') return true;
  if (packageName.startsWith('com.android.')) return true;
  if (
    packageName.startsWith('com.google.android.') &&
    !packageName.startsWith('com.google.android.apps') &&
    packageName !== 'com.google.android.youtube' &&
    packageName !== 'com.google.android.gm' &&
    packageName !== 'com.google.android.calendar' &&
    packageName !== 'com.google.android.keep' &&
    packageName !== 'com.google.android.maps'
  )
    return true;
  if (packageName.startsWith('com.qualcomm.')) return true;
  if (packageName.startsWith('com.qti.')) return true;
  if (packageName.startsWith('com.miui.')) return true;
  if (packageName.startsWith('com.xiaomi.')) return true;
  if (packageName.startsWith('com.huawei.')) return true;
  if (packageName.startsWith('com.samsung.')) return true;
  if (packageName.startsWith('com.sec.')) return true;
  if (packageName.startsWith('com.lge.')) return true;
  if (packageName.startsWith('com.motorola.')) return true;
  if (packageName.startsWith('com.oneplus.')) return true;
  if (packageName.startsWith('net.oneplus.')) return true;
  if (packageName.startsWith('com.oppo.')) return true;
  if (packageName.startsWith('com.realme.')) return true;
  if (packageName.startsWith('com.vivo.')) return true;
  if (packageName.startsWith('com.asus.')) return true;
  if (packageName.startsWith('org.codeaurora.')) return true;

  return false;
};

   const [goal, allToday, points, weekly] = await Promise.all([
  api.getUserGoal(user.id),
  api.getAppUsage(user.id, new Date().toISOString().split('T')[0]),
  api.getTotalPoints(user.id),
  api.getLast7DaysUsage(user.id),
]);

const today = allToday
  .filter((app) => {
    const blocked = isSystemApp(app.package_name);
    if (blocked) console.log('[Filter] Blocked system app:', app.package_name);
    return !blocked;
  })
  .filter((app) => app.usage_duration > 60000)
  .sort((a, b) => b.usage_duration - a.usage_duration);
  
    const limit = goal?.daily_limit ?? 7200000;
    const usage = today.reduce((s, a) => s + a.usage_duration, 0);

    setDailyLimit(limit);
    setTotalUsage(usage);
    setTotalPoints(points);
    setTopApps(today.slice(0, 3));
    setWeeklyData(weekly);

    // AI Features
    await aiService.learnVulnerabilityPatterns(user.id);
    const activeNudges = await aiService.generateNudges(user.id);
    const userSuggestions = await aiService.generateSuggestions(user.id);
    await aiService.checkAndAwardSmartRewards(user.id);

    setNudges(activeNudges);
    setSuggestions(userSuggestions);

    if (usage <= limit && usage > 0) {
      const alreadyClaimed = await api.hasTodayReward(user.id, 'daily_goal');
      if (!alreadyClaimed) {
        await api.addReward({
          user_id: user.id, points: 50,
          reward_type: 'daily_goal',
          description: 'Stayed within daily limit! 🎯',
        });
      }
    }
  } catch (e) {
    console.warn('Dashboard load error', e);
  } finally {
    setLoading(false);
    setRefreshing(false);
  }
};

  useFocusEffect(useCallback(() => { loadData(); }, [user]));

  const onRefresh = () => { setRefreshing(true); loadData(); };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: async () => { await signOut(); router.replace('/login'); } },
    ]);
  };

  const handleNudgeDismiss = async (nudgeId: string) => {
    await aiService.markNudgeShown(nudgeId);
    setNudges(prev => prev.filter(n => n.id !== nudgeId));
  };

  const handleNudgeAction = (nudge: any) => {
    if (nudge.type === 'break') {
      Alert.alert('Take a Break', 'Try this 2-minute breathing exercise:\n\n1. Inhale for 4 seconds\n2. Hold for 4 seconds\n3. Exhale for 4 seconds\n4. Repeat', [
        { text: 'Done', style: 'default' }
      ]);
    } else if (nudge.type === 'limit') {
      router.push('/(tabs)/usage');
    } else if (nudge.type === 'habit') {
      Alert.alert('Quick Exercise', 'Stand up, stretch, and look out the window for 30 seconds. Notice 3 things you can see.', [
        { text: 'Completed', style: 'default' }
      ]);
    }
  };

  const risk = calculateRiskLevel(totalUsage, dailyLimit);
  const riskColor = getRiskColor(risk.level);
  const riskBg = getRiskBg(risk.level);
  const pct = Math.min((totalUsage / dailyLimit) * 100, 100);
  const maxWeekly = Math.max(...weeklyData.map(d => d.total), 1);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2196F3" />
        <Text style={styles.loadingText}>Loading your data…</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2196F3" />}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello 👋</Text>
          <Text style={styles.email}>{user?.email}</Text>
        </View>
        <TouchableOpacity onPress={handleSignOut} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={22} color="#666" />
        </TouchableOpacity>
      </View>

      {/* AI Nudges */}
      {nudges.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🤖 AI Insights</Text>
          {nudges.map((nudge) => (
            <NudgeCard
              key={nudge.id}
              nudge={nudge}
              onDismiss={() => handleNudgeDismiss(nudge.id)}
              onAction={() => handleNudgeAction(nudge)}
            />
          ))}
        </View>
      )}

      {/* AI Suggestions */}
      {suggestions.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>💡 Personalized Suggestions</Text>
          {suggestions.slice(0, 2).map((suggestion) => (
            <SuggestionCard
              key={suggestion.id}
              suggestion={suggestion}
              onAction={() => {
                if (suggestion.suggestion_type === 'app_limit') {
                  router.push('/(tabs)/settings');
                } else if (suggestion.suggestion_type === 'break_reminder') {
                  Alert.alert('Break Reminder', 'Take a 5-minute break. Step away from your screen and do something enjoyable!', [
                    { text: 'Got it', style: 'default' }
                  ]);
                } else {
                  Alert.alert('Alternative Activity', suggestion.content, [
                    { text: 'Try it', style: 'default' }
                  ]);
                }
              }}
            />
          ))}
        </View>
      )}

      {/* Main Usage Card */}
      <View style={styles.usageCard}>
        <Text style={styles.cardLabel}>Today's Screen Time</Text>
        <Text style={styles.usageTime}>{formatDuration(totalUsage)}</Text>
        <Text style={styles.usageLimit}>of {formatDuration(dailyLimit)} daily limit</Text>

        {/* Progress bar */}
        <View style={styles.barBg}>
          <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: riskColor }]} />
        </View>
        <Text style={[styles.pctText, { color: riskColor }]}>{Math.round(pct)}% used</Text>

        {/* Risk badge */}
        <View style={[styles.riskBadge, { backgroundColor: riskBg }]}>
          <View style={[styles.riskDot, { backgroundColor: riskColor }]} />
          <Text style={[styles.riskText, { color: riskColor }]}>
            {risk.level.toUpperCase()} — {risk.message}
          </Text>
        </View>
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Ionicons name="trophy-outline" size={26} color="#FF9800" />
          <Text style={styles.statValue}>{totalPoints}</Text>
          <Text style={styles.statLabel}>Points</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="time-outline" size={26} color="#2196F3" />
          <Text style={styles.statValue}>{formatDuration(dailyLimit - totalUsage > 0 ? dailyLimit - totalUsage : 0)}</Text>
          <Text style={styles.statLabel}>Remaining</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="apps-outline" size={26} color="#9C27B0" />
          <Text style={styles.statValue}>{topApps.length}</Text>
          <Text style={styles.statLabel}>Apps Today</Text>
        </View>
      </View>

      {/* Weekly Chart */}
      {weeklyData.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📊 This Week</Text>
          <View style={styles.chartRow}>
            {weeklyData.map((d, i) => {
              const h = (d.total / maxWeekly) * 80;
              const isToday = i === weeklyData.length - 1;
              const dayLabel = new Date(d.date).toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2);
              return (
                <View key={d.date} style={styles.chartCol}>
                  <View style={[styles.bar, { height: Math.max(h, 4), backgroundColor: isToday ? '#2196F3' : '#C5E3FF' }]} />
                  <Text style={[styles.dayLabel, isToday && { fontWeight: '700', color: '#2196F3' }]}>{dayLabel}</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Top Apps */}
      {topApps.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📱 Top Apps Today</Text>
          {topApps.map((app, i) => {
            const appPct = Math.min((app.usage_duration / dailyLimit) * 100, 100);
            return (
              <View key={app.id ?? i} style={styles.appRow}>
                <View style={[styles.appDot, { backgroundColor: ['#2196F3', '#E91E63', '#4CAF50'][i] }]}>
                  <Text style={styles.appDotText}>{app.app_name.charAt(0)}</Text>
                </View>
                <View style={styles.appInfo}>
                  <Text style={styles.appName}>{app.app_name}</Text>
                  <View style={styles.miniBarBg}>
                    <View style={[styles.miniBarFill, { width: `${appPct}%`, backgroundColor: ['#2196F3', '#E91E63', '#4CAF50'][i] }]} />
                  </View>
                </View>
                <Text style={styles.appTime}>{formatDuration(app.usage_duration)}</Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>⚡ Quick Actions</Text>
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/usage')}>
            <Ionicons name="bar-chart-outline" size={22} color="#2196F3" />
            <Text style={styles.actionBtnText}>View Usage</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/prediction')}>
            <Ionicons name="trending-up-outline" size={22} color="#9C27B0" />
            <Text style={styles.actionBtnText}>Predictions</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/(tabs)/settings')}>
            <Ionicons name="settings-outline" size={22} color="#FF9800" />
            <Text style={styles.actionBtnText}>Set Goal</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4ff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f0f4ff' },
  loadingText: { marginTop: 12, color: '#888', fontSize: 14 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#fff',
  },
  greeting: { fontSize: 22, fontWeight: '800', color: '#1a1a2e' },
  email: { fontSize: 13, color: '#888', marginTop: 2 },
  logoutBtn: { padding: 8, borderRadius: 10, backgroundColor: '#f5f5f5' },
  usageCard: {
    backgroundColor: '#fff', margin: 16, padding: 24, borderRadius: 20,
    shadowColor: '#2196F3', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12, shadowRadius: 12, elevation: 6,
  },
  cardLabel: { fontSize: 13, color: '#888', fontWeight: '600', marginBottom: 8 },
  usageTime: { fontSize: 52, fontWeight: '800', color: '#1a1a2e', letterSpacing: -1 },
  usageLimit: { fontSize: 14, color: '#aaa', marginBottom: 16 },
  barBg: { height: 10, backgroundColor: '#eee', borderRadius: 5, overflow: 'hidden', marginBottom: 6 },
  barFill: { height: '100%', borderRadius: 5 },
  pctText: { fontSize: 13, fontWeight: '700', textAlign: 'right', marginBottom: 14 },
  riskBadge: {
    flexDirection: 'row', alignItems: 'center',
    padding: 12, borderRadius: 12, gap: 8,
  },
  riskDot: { width: 8, height: 8, borderRadius: 4 },
  riskText: { fontSize: 13, fontWeight: '600', flex: 1 },
  statsRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 12, marginBottom: 4 },
  statCard: {
    flex: 1, backgroundColor: '#fff', padding: 16, borderRadius: 16,
    alignItems: 'center', gap: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 3,
  },
  statValue: { fontSize: 20, fontWeight: '800', color: '#1a1a2e' },
  statLabel: { fontSize: 11, color: '#888', fontWeight: '600' },
  section: {
    backgroundColor: '#fff', margin: 16, marginTop: 12, padding: 20,
    borderRadius: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 16 },
  chartRow: { flexDirection: 'row', alignItems: 'flex-end', height: 100, gap: 6 },
  chartCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  bar: { width: '100%', borderRadius: 4 },
  dayLabel: { fontSize: 11, color: '#aaa' },
  appRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 12 },
  appDot: {
    width: 40, height: 40, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center',
  },
  appDotText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  appInfo: { flex: 1 },
  appName: { fontSize: 14, fontWeight: '600', color: '#1a1a2e', marginBottom: 6 },
  miniBarBg: { height: 5, backgroundColor: '#eee', borderRadius: 3, overflow: 'hidden' },
  miniBarFill: { height: '100%', borderRadius: 3 },
  appTime: { fontSize: 13, fontWeight: '700', color: '#555' },
  actionsRow: { flexDirection: 'row', gap: 10 },
  actionBtn: {
    flex: 1, backgroundColor: '#f7f8fc', padding: 14, borderRadius: 14,
    alignItems: 'center', gap: 6, borderWidth: 1.5, borderColor: '#eee',
  },
  actionBtnText: { fontSize: 12, fontWeight: '600', color: '#555' },
});
