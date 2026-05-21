import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Image,
  NativeEventEmitter,
  NativeModules,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '@/contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { api, AppUsage } from '@/services/api';
import { getUsageStats, resolveAppName } from '@/services/usage';
import {
  formatDuration,
  getAppColor,
  getAppInitial,
} from '@/utils/riskCalculator';
import { aiService } from '@/services/ai';
import * as IntentLauncher from 'expo-intent-launcher';
import { Platform } from 'react-native';

export default function UsageScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [apps, setApps] = useState<AppUsage[]>([]);
  const [dailyLimit, setDailyLimit] = useState(7200000);
  const [modalVisible, setModalVisible] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [newApp, setNewApp] = useState({
    appName: '',
    packageName: '',
    usageDuration: '',
  });
  const [patterns, setPatterns] = useState<any[]>([]);

  const loadData = async () => {
    const SYSTEM_PACKAGES_TO_HIDE = [
      'android',
      'com.android.systemui',
      'com.android.launcher',
      'com.android.launcher3',
      'com.google.android.launcher',
      'com.android.phone',
      'com.android.settings',
      'com.android.dialer',
      'com.android.contacts',
      'com.android.mms',
      'com.android.providers',
      'com.android.inputmethod',
      'com.google.android.inputmethod',
      'com.android.externalstorage',
      'com.android.packageinstaller',
      'com.android.permissioncontroller',
      'com.android.managedprovisioning',
      'com.android.server',
      'com.google.android.gms',
      'com.google.android.gsf',
      'com.google.android.backdrop',
      'com.google.android.setupwizard',
      'com.android.wallpaper',
      'com.android.keychain',
      'com.android.bluetooth',
      'com.android.nfc',
      'com.android.wifi',
      'com.android.vpndialogs',
    ];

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
        'com.samsung.android.app', // samsung user apps
      ];

      // If it matches a known user app prefix, it's NOT a system app
      if (USER_APP_PREFIXES.some((p) => packageName.startsWith(p)))
        return false;

      // Block all of these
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
      if (packageName.startsWith('com.miui.')) return true; // Xiaomi system
      if (packageName.startsWith('com.xiaomi.')) return true;
      if (packageName.startsWith('com.huawei.')) return true;
      if (packageName.startsWith('com.samsung.')) return true; // Samsung system
      if (packageName.startsWith('com.sec.')) return true;
      if (packageName.startsWith('com.lge.')) return true; // LG system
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

    if (!user) return;
    try {
      const today = new Date().toISOString().split('T')[0];
      const [todayApps, goal] = await Promise.all([
        api.getAppUsage(user.id, today),
        api.getUserGoal(user.id),
      ]);

      // Filter out system apps and zero-usage entries
      const filteredApps = todayApps
        .filter((app) => {
          const blocked = isSystemApp(app.package_name);
          if (blocked)
            console.log('[Filter] Blocked system app:', app.package_name);
          return !blocked;
        })
        .filter((app) => app.usage_duration > 60000)
        .sort((a, b) => b.usage_duration - a.usage_duration);

      setApps(filteredApps);
      setDailyLimit(goal?.daily_limit ?? 7200000);

      // Load AI patterns
      const userPatterns = await aiService.getVulnerabilityPatterns(user.id);
      setPatterns(userPatterns);
    } catch (e) {
      console.warn('Usage load error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [user]),
  );
  
  useEffect(() => {
  const eventEmitter = new NativeEventEmitter(NativeModules.ToastExample);

  const subscription = eventEmitter.addListener(
    'USAGE_ACCESS_RESULT',
    (hasAccess: boolean) => {
      if (hasAccess) {
        loadData(); // auto refresh when permission granted
      }
    }
  );

  return () => subscription.remove();
}, []);
  
  const openUsageSettings = async () => {
  if (Platform.OS === 'android') {
    await IntentLauncher.startActivityAsync(
      IntentLauncher.ActivityAction.USAGE_ACCESS_SETTINGS
    );
  }
};

  const syncFromDevice = async () => {
  if (!user) return;
  setSyncing(true);

  try {
    const stats = await getUsageStats();

    // ❗ Permission NOT granted → open settings
    if (!stats || stats.length === 0) {
      Alert.alert(
        'Permission Required',
        'Enable Usage Access to sync your apps.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open Settings',
            onPress: openUsageSettings,
          },
        ]
      );

      setSyncing(false);
      return;
    }

    const today = new Date().toISOString().split('T')[0];

    for (const s of stats) {
      await api.upsertAppUsage({
        user_id: user.id,
        app_name: resolveAppName(s.packageName),
        package_name: s.packageName,
        usage_duration: s.usageTime,
        last_used: new Date(s.lastTimeUsed).toISOString(),
        date: today,
        icon: s.icon,
      });
    }

    await loadData();
    Alert.alert('Synced!', `${stats.length} apps updated.`);
  } catch (e: any) {
    Alert.alert('Sync Failed', e.message);
  } finally {
    setSyncing(false);
  }
};

  const handleAddApp = async () => {
    if (!user) return;
    const mins = parseInt(newApp.usageDuration);
    if (!newApp.appName.trim() || isNaN(mins) || mins <= 0) {
      Alert.alert('Error', 'Please fill in all fields correctly');
      return;
    }
    try {
      const today = new Date().toISOString().split('T')[0];
      await api.upsertAppUsage({
        user_id: user.id,
        app_name: newApp.appName.trim(),
        package_name:
          newApp.packageName.trim() ||
          newApp.appName.toLowerCase().replace(/\s/g, '.'),
        usage_duration: mins * 60000,
        last_used: new Date().toISOString(),
        date: today,
      });
      setNewApp({ appName: '', packageName: '', usageDuration: '' });
      setModalVisible(false);
      await loadData();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const totalUsage = apps.reduce((s, a) => s + a.usage_duration, 0);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2196F3" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor="#2196F3"
          />
        }
      >
        {/* Summary header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Today's Usage</Text>
            <Text style={styles.subtitle}>
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </Text>
          </View>
          <View style={styles.totalBadge}>
            <Text style={styles.totalTime}>{formatDuration(totalUsage)}</Text>
            <Text style={styles.totalLabel}>total</Text>
          </View>
        </View>

        {/* Sync button */}
        <TouchableOpacity
          style={styles.syncBtn}
          onPress={syncFromDevice}
          disabled={syncing}
        >
          {syncing ? (
            <ActivityIndicator size="small" color="#2196F3" />
          ) : (
            <Ionicons name="sync-outline" size={18} color="#2196F3" />
          )}
          <Text style={styles.syncText}>
            {syncing ? 'Syncing device usage…' : 'Sync from Device'}
          </Text>
        </TouchableOpacity>

        {/* AI Insights */}
        {patterns.length > 0 && (
          <View style={styles.insightsSection}>
            <Text style={styles.sectionTitle}>🤖 AI Insights</Text>
            <Text style={styles.insightsDesc}>
              Patterns I've learned about your usage:
            </Text>
            {patterns.map((pattern, i) => (
              <View key={i} style={styles.insightCard}>
                <View style={styles.insightHeader}>
                  <Ionicons name="bulb-outline" size={20} color="#2196F3" />
                  <Text style={styles.insightType}>
                    {pattern.trigger_type === 'time'
                      ? 'Time-based'
                      : pattern.trigger_type === 'frequency'
                        ? 'Frequency-based'
                        : 'Duration-based'}
                  </Text>
                  <View style={styles.confidenceBadge}>
                    <Text style={styles.confidenceText}>
                      {Math.round(pattern.confidence * 100)}% confident
                    </Text>
                  </View>
                </View>
                <Text style={styles.insightDesc}>
                  {pattern.trigger_type === 'time' &&
                  pattern.trigger_value === '22:00-02:00'
                    ? "You're most vulnerable to excessive usage during late night hours (10 PM - 2 AM)"
                    : pattern.trigger_type === 'frequency' &&
                        pattern.app_pattern === 'social_media'
                      ? `You tend to open social media apps frequently (${pattern.trigger_value}+ times), which may indicate boredom or stress`
                      : `Pattern detected: ${pattern.trigger_value} for ${pattern.app_pattern}`}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* App list */}
        <View style={styles.listContainer}>
          {apps.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="phone-portrait-outline" size={56} color="#ddd" />
              <Text style={styles.emptyTitle}>No usage data yet</Text>
              <Text style={styles.emptySub}>
                Tap + to add manually or sync from your device
              </Text>
            </View>
          ) : (
            apps.map((app, i) => {
              const pct = Math.min(
                (app.usage_duration / dailyLimit) * 100,
                100,
              );
              const color =
                pct > 80 ? '#F44336' : pct > 50 ? '#FF9800' : '#4CAF50';
              const appColor = getAppColor(app.package_name);
              return (
                <View key={app.id ?? i} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View
                      style={[
                        styles.appIcon,
                        { backgroundColor: appColor + '20' },
                      ]}
                    >
                      {app.icon ? (
                        <Image
                          source={{ uri: `data:image/png;base64,${app.icon}` }}
                          style={styles.actualAppIcon}
                          resizeMode="contain"
                          onError={() => {}} // silently fail, shows nothing → falls to initials below
                        />
                      ) : (
                        <Text style={[styles.appIconText, { color: appColor }]}>
                          {getAppInitial(app.app_name)}
                        </Text>
                      )}
                    </View>
                    <View style={styles.appInfo}>
                      <Text style={styles.appName}>{app.app_name}</Text>
                      <Text style={styles.packageName}>{app.package_name}</Text>
                    </View>
                    <View style={styles.rightCol}>
                      <Text style={[styles.duration, { color: appColor }]}>
                        {formatDuration(app.usage_duration)}
                      </Text>
                      <Text style={styles.lastUsed}>
                        {new Date(app.last_used).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.barBg}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${pct}%`, backgroundColor: color },
                      ]}
                    />
                  </View>
                  <Text style={styles.pctLabel}>
                    {Math.round(pct)}% of daily limit
                  </Text>
                </View>
              );
            })
          )}
        </View>
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setModalVisible(true)}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      {/* Add Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add App Usage</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              placeholder="App Name (e.g. YouTube)"
              value={newApp.appName}
              onChangeText={(t) => setNewApp({ ...newApp, appName: t })}
              placeholderTextColor="#bbb"
            />
            <TextInput
              style={styles.input}
              placeholder="Package (e.g. com.google.youtube) — optional"
              value={newApp.packageName}
              onChangeText={(t) => setNewApp({ ...newApp, packageName: t })}
              placeholderTextColor="#bbb"
              autoCapitalize="none"
            />
            <TextInput
              style={styles.input}
              placeholder="Usage in minutes"
              value={newApp.usageDuration}
              onChangeText={(t) => setNewApp({ ...newApp, usageDuration: t })}
              keyboardType="numeric"
              placeholderTextColor="#bbb"
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.addBtn} onPress={handleAddApp}>
                <Text style={styles.addText}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4ff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
  },
  title: { fontSize: 22, fontWeight: '800', color: '#1a1a2e' },
  subtitle: { fontSize: 13, color: '#888', marginTop: 2 },
  totalBadge: {
    alignItems: 'center',
    backgroundColor: '#f0f4ff',
    padding: 12,
    borderRadius: 14,
  },
  totalTime: { fontSize: 20, fontWeight: '800', color: '#2196F3' },
  totalLabel: { fontSize: 11, color: '#888' },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 16,
    marginBottom: 4,
    padding: 14,
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#2196F320',
    shadowColor: '#2196F3',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  syncText: { fontSize: 14, fontWeight: '600', color: '#2196F3' },
  insightsSection: {
    backgroundColor: '#fff',
    margin: 16,
    marginTop: 0,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 8,
  },
  insightsDesc: { fontSize: 13, color: '#666', marginBottom: 16 },
  insightCard: {
    backgroundColor: '#f8f9ff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#2196F3',
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  insightType: { fontSize: 14, fontWeight: '600', color: '#2196F3', flex: 1 },
  confidenceBadge: {
    backgroundColor: '#2196F320',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  confidenceText: { fontSize: 11, color: '#2196F3', fontWeight: '600' },
  insightDesc: { fontSize: 13, color: '#555', lineHeight: 18 },
  listContainer: { padding: 16 },
  empty: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#aaa' },
  emptySub: { fontSize: 13, color: '#ccc', textAlign: 'center' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  appIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actualAppIcon: { width: 32, height: 32, borderRadius: 8 },
  appIconText: { fontSize: 20, fontWeight: '700' },
  appInfo: { flex: 1 },
  appName: { fontSize: 15, fontWeight: '700', color: '#1a1a2e' },
  packageName: { fontSize: 11, color: '#aaa', marginTop: 2 },
  rightCol: { alignItems: 'flex-end' },
  duration: { fontSize: 16, fontWeight: '800' },
  lastUsed: { fontSize: 11, color: '#bbb', marginTop: 2 },
  barBg: {
    height: 6,
    backgroundColor: '#eee',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 4,
  },
  barFill: { height: '100%', borderRadius: 3 },
  pctLabel: { fontSize: 11, color: '#aaa', textAlign: 'right' },
  fab: {
    position: 'absolute',
    right: 24,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2196F3',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 28,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#1a1a2e' },
  input: {
    backgroundColor: '#f7f8fc',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    marginBottom: 12,
    color: '#333',
    borderWidth: 1,
    borderColor: '#eee',
  },
  modalBtns: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
  },
  cancelText: { fontWeight: '600', color: '#666', fontSize: 15 },
  addBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#2196F3',
    alignItems: 'center',
  },
  addText: { fontWeight: '700', color: '#fff', fontSize: 15 },
});
