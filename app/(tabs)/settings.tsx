import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, Switch, Modal,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { formatDuration } from '@/utils/riskCalculator';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PRESET_LIMITS = [
  { label: '1 hour',   ms: 3600000 },
  { label: '2 hours',  ms: 7200000 },
  { label: '3 hours',  ms: 10800000 },
  { label: '4 hours',  ms: 14400000 },
  { label: '5 hours',  ms: 18000000 },
];

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  const [loading,        setLoading]        = useState(true);
  const [saving,         setSaving]         = useState(false);
  const [dailyLimit,     setDailyLimit]     = useState(7200000);
  const [customHours,    setCustomHours]    = useState('');
  const [customMins,     setCustomMins]     = useState('');
  const [notifications,  setNotifications]  = useState(true);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [customMode,     setCustomMode]     = useState(false);

  const loadData = async () => {
    if (!user) return;
    try {
      const goal = await api.getUserGoal(user.id);
      const limit = goal?.daily_limit ?? 7200000;
      setDailyLimit(limit);
      // Pre-fill custom fields
      setCustomHours(String(Math.floor(limit / 3600000)));
      setCustomMins(String(Math.floor((limit % 3600000) / 60000)));
    } catch (e) {
      console.warn('Settings load error', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { loadData(); }, [user]));

  const savePreset = async (ms: number) => {
    if (!user) return;
    setSaving(true);
    try {
      await api.setUserGoal(user.id, ms);
      setDailyLimit(ms);
      setCustomMode(false);
      Alert.alert('✅ Goal Updated', `Daily limit set to ${formatDuration(ms)}`);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const saveCustom = async () => {
    const h = parseInt(customHours) || 0;
    const m = parseInt(customMins)  || 0;
    const ms = h * 3600000 + m * 60000;
    if (ms < 600000) {
      Alert.alert('Too low', 'Minimum goal is 10 minutes.'); return;
    }
    if (ms > 86400000) {
      Alert.alert('Too high', 'Maximum goal is 24 hours.'); return;
    }
    await savePreset(ms);
  };

  const handleResetData = async () => {
    if (!user) return;
    setResetModalOpen(false);
    try {
      // Clear all app usage data for the user
      await api.clearTodayUsage(user.id);
      Alert.alert('Reset Complete', "Today's usage data has been cleared.");
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: async () => { await signOut(); router.replace('/login'); } },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#FF9800" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Profile Card */}
      <View style={styles.profileCard}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{user?.email?.charAt(0).toUpperCase()}</Text>
        </View>
        <View>
          <Text style={styles.profileEmail}>{user?.email}</Text>
          <Text style={styles.profileSub}>Daily Goal: {formatDuration(dailyLimit)}</Text>
        </View>
      </View>

      {/* Goal Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🎯 Daily Screen Time Goal</Text>
        <Text style={styles.sectionSub}>Current: {formatDuration(dailyLimit)}</Text>

        {/* Preset Chips */}
        <View style={styles.presetsRow}>
          {PRESET_LIMITS.map(p => (
            <TouchableOpacity
              key={p.ms}
              style={[styles.preset, dailyLimit === p.ms && !customMode && styles.presetActive]}
              onPress={() => { setCustomMode(false); savePreset(p.ms); }}
              disabled={saving}
            >
              <Text style={[styles.presetText, dailyLimit === p.ms && !customMode && styles.presetTextActive]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.preset, customMode && styles.presetActive]}
            onPress={() => setCustomMode(!customMode)}
          >
            <Text style={[styles.presetText, customMode && styles.presetTextActive]}>Custom</Text>
          </TouchableOpacity>
        </View>

        {/* Custom Inputs */}
        {customMode && (
          <View style={styles.customRow}>
            <View style={styles.customInputWrap}>
              <TextInput
                style={styles.customInput}
                value={customHours}
                onChangeText={setCustomHours}
                keyboardType="numeric"
                maxLength={2}
                placeholder="0"
                placeholderTextColor="#bbb"
              />
              <Text style={styles.customUnit}>hrs</Text>
            </View>
            <Text style={styles.customColon}>:</Text>
            <View style={styles.customInputWrap}>
              <TextInput
                style={styles.customInput}
                value={customMins}
                onChangeText={setCustomMins}
                keyboardType="numeric"
                maxLength={2}
                placeholder="0"
                placeholderTextColor="#bbb"
              />
              <Text style={styles.customUnit}>min</Text>
            </View>
            <TouchableOpacity style={styles.saveCustomBtn} onPress={saveCustom} disabled={saving}>
              {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveCustomText}>Save</Text>}
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Notifications */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🔔 Notifications</Text>
        <View style={styles.toggleRow}>
          <View>
            <Text style={styles.toggleLabel}>Usage Alerts</Text>
            <Text style={styles.toggleSub}>Notify when approaching daily limit</Text>
          </View>
          <Switch
            value={notifications}
            onValueChange={setNotifications}
            trackColor={{ false: '#eee', true: '#BBDEFB' }}
            thumbColor={notifications ? '#2196F3' : '#ccc'}
          />
        </View>
        <View style={styles.toggleRow}>
          <View>
            <Text style={styles.toggleLabel}>Daily Summary</Text>
            <Text style={styles.toggleSub}>End-of-day usage report</Text>
          </View>
          <Switch
            value={true}
            onValueChange={() => {}}
            trackColor={{ false: '#eee', true: '#BBDEFB' }}
            thumbColor="#2196F3"
          />
        </View>
      </View>

      {/* About */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>ℹ️ About</Text>
        {[
          { label: 'App Version',   value: '1.0.0' },
          { label: 'Student',       value: 'Syed Umer Mujahid Hassni' },
          { label: 'Reg. No.',      value: '2022-AG-7831' },
          { label: 'Section',       value: 'BSCS-C' },
        ].map((item, i) => (
          <View key={i} style={styles.infoRow}>
            <Text style={styles.infoLabel}>{item.label}</Text>
            <Text style={styles.infoValue}>{item.value}</Text>
          </View>
        ))}
      </View>

      {/* Danger Zone */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: '#F44336' }]}>⚠️ Data</Text>
        <TouchableOpacity style={styles.dangerBtn} onPress={() => setResetModalOpen(true)}>
          <Ionicons name="trash-outline" size={18} color="#F44336" />
          <Text style={styles.dangerText}>Reset Today's Usage Data</Text>
        </TouchableOpacity>
      </View>

      {/* Sign Out */}
      <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
        <Ionicons name="log-out-outline" size={20} color="#F44336" />
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>

      <View style={{ height: 40 }} />

      {/* Reset Confirm Modal */}
      <Modal visible={resetModalOpen} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reset Today's Data?</Text>
            <Text style={styles.modalBody}>This will delete all app usage records for today. This action cannot be undone.</Text>
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setResetModalOpen(false)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={handleResetData}>
                <Text style={styles.modalConfirmText}>Reset</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4ff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  profileCard: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
    backgroundColor: '#fff', padding: 24,
  },
  avatarCircle: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: '#2196F3',
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { color: '#fff', fontSize: 24, fontWeight: '700' },
  profileEmail: { fontSize: 16, fontWeight: '700', color: '#1a1a2e' },
  profileSub: { fontSize: 13, color: '#888', marginTop: 2 },
  section: {
    backgroundColor: '#fff', margin: 16, marginBottom: 0, padding: 20, borderRadius: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 4 },
  sectionSub: { fontSize: 13, color: '#888', marginBottom: 16 },
  presetsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: {
    paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20,
    borderWidth: 1.5, borderColor: '#e0e0e0', backgroundColor: '#f7f8fc',
  },
  presetActive: { borderColor: '#2196F3', backgroundColor: '#E3F2FD' },
  presetText: { fontSize: 13, fontWeight: '600', color: '#666' },
  presetTextActive: { color: '#2196F3' },
  customRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16, gap: 10 },
  customInputWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  customInput: {
    width: 56, height: 48, backgroundColor: '#f7f8fc',
    borderRadius: 12, borderWidth: 1.5, borderColor: '#e0e0e0',
    textAlign: 'center', fontSize: 18, fontWeight: '700', color: '#333',
  },
  customUnit: { fontSize: 13, color: '#888' },
  customColon: { fontSize: 22, fontWeight: '700', color: '#aaa' },
  saveCustomBtn: {
    flex: 1, backgroundColor: '#2196F3', height: 48,
    borderRadius: 12, justifyContent: 'center', alignItems: 'center',
  },
  saveCustomText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  toggleRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f5f5f5',
  },
  toggleLabel: { fontSize: 15, fontWeight: '600', color: '#333' },
  toggleSub: { fontSize: 12, color: '#aaa', marginTop: 2 },
  infoRow: {
    flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#f5f5f5',
  },
  infoLabel: { fontSize: 14, color: '#888' },
  infoValue: { fontSize: 14, fontWeight: '600', color: '#333' },
  dangerBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: 14, borderRadius: 12, backgroundColor: '#FFF5F5',
    borderWidth: 1, borderColor: '#FFCDD2',
  },
  dangerText: { fontSize: 15, fontWeight: '600', color: '#F44336' },
  signOutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, margin: 16, padding: 16, borderRadius: 16,
    backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#FFCDD2',
    marginTop: 16,
  },
  signOutText: { fontSize: 16, fontWeight: '700', color: '#F44336' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 32 },
  modalCard: { backgroundColor: '#fff', borderRadius: 20, padding: 28 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#1a1a2e', marginBottom: 10 },
  modalBody: { fontSize: 14, color: '#666', lineHeight: 20, marginBottom: 24 },
  modalBtns: { flexDirection: 'row', gap: 12 },
  modalCancel: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#f5f5f5', alignItems: 'center' },
  modalCancelText: { fontWeight: '600', color: '#666', fontSize: 15 },
  modalConfirm: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#F44336', alignItems: 'center' },
  modalConfirmText: { fontWeight: '700', color: '#fff', fontSize: 15 },
});
