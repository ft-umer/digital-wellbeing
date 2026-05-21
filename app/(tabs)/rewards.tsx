import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '@/contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { api, Reward } from '@/services/api';

const REWARD_CONFIG: Record<string, { icon: string; color: string; bg: string }> = {
  daily_goal:       { icon: '🎯', color: '#4CAF50', bg: '#E8F5E9' },
  weekly_streak:    { icon: '🔥', color: '#FF5722', bg: '#FBE9E7' },
  usage_reduction:  { icon: '📉', color: '#2196F3', bg: '#E3F2FD' },
  balanced_usage:   { icon: '⚖️', color: '#9C27B0', bg: '#F3E5F5' },
  early_completion: { icon: '🐦', color: '#FF9800', bg: '#FFF3E0' },
  milestone:        { icon: '🏆', color: '#FF9800', bg: '#FFF3E0' },
  default:          { icon: '⭐', color: '#9C27B0', bg: '#F3E5F5' },
};

const getRewardConfig = (type: string) => REWARD_CONFIG[type] ?? REWARD_CONFIG.default;

const LEVELS = [
  { label: 'Bronze',   minPts: 0,    icon: '🥉', color: '#CD7F32' },
  { label: 'Silver',   minPts: 300,  icon: '🥈', color: '#9E9E9E' },
  { label: 'Gold',     minPts: 600,  icon: '🥇', color: '#FF9800' },
  { label: 'Platinum', minPts: 1200, icon: '💎', color: '#29B6F6' },
  { label: 'Diamond',  minPts: 2500, icon: '👑', color: '#AB47BC' },
];

const getLevel = (pts: number) => {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (pts >= LEVELS[i].minPts) return LEVELS[i];
  }
  return LEVELS[0];
};

const getNextLevel = (pts: number) => {
  for (const lv of LEVELS) {
    if (pts < lv.minPts) return lv;
  }
  return null;
};

export default function RewardsScreen() {
  const { user } = useAuth();
  const [loading,     setLoading]     = useState(true);
  const [refreshing,  setRefreshing]  = useState(false);
  const [rewards,     setRewards]     = useState<Reward[]>([]);
  const [totalPoints, setTotalPoints] = useState(0);

  const loadData = async () => {
    if (!user) return;
    try {
      const [r, pts] = await Promise.all([
        api.getRewards(user.id),
        api.getTotalPoints(user.id),
      ]);
      setRewards(r);
      setTotalPoints(pts);
    } catch (e) {
      console.warn('Rewards load error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(useCallback(() => { loadData(); }, [user]));

  const claimDailyReward = async () => {
    if (!user) return;
    try {
      const alreadyClaimed = await api.hasTodayReward(user.id, 'daily_goal');
      if (alreadyClaimed) {
        Alert.alert('Already claimed!', 'Come back tomorrow to earn more points. 🎯');
        return;
      }
      const reward = await api.addReward({
        user_id: user.id,
        points: 50,
        reward_type: 'daily_goal',
        description: 'Daily check-in reward 🎯',
      });
      setRewards(prev => [reward, ...prev]);
      setTotalPoints(prev => prev + 50);
      Alert.alert('🎉 You earned 50 points!', 'Keep checking in every day to maintain your streak!');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const currentLevel = getLevel(totalPoints);
  const nextLevel    = getNextLevel(totalPoints);
  const levelPct     = nextLevel
    ? ((totalPoints - currentLevel.minPts) / (nextLevel.minPts - currentLevel.minPts)) * 100
    : 100;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#FF9800" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor="#FF9800" />}
    >
      {/* Points Hero */}
      <View style={styles.hero}>
        <View style={styles.trophyCircle}>
          <Text style={styles.trophyEmoji}>🏆</Text>
        </View>
        <Text style={styles.pointsValue}>{totalPoints}</Text>
        <Text style={styles.pointsLabel}>Total Points</Text>
      </View>

      {/* Level Card */}
      <View style={styles.levelCard}>
        <View style={styles.levelRow}>
          <Text style={styles.levelBadge}>{currentLevel.icon} {currentLevel.label}</Text>
          {nextLevel && <Text style={styles.nextLevel}>{nextLevel.icon} {nextLevel.label} in {nextLevel.minPts - totalPoints} pts</Text>}
        </View>
        <View style={styles.levelBarBg}>
          <View style={[styles.levelBarFill, { width: `${levelPct}%`, backgroundColor: currentLevel.color }]} />
        </View>
        <View style={styles.levelRange}>
          <Text style={styles.levelRangeText}>{currentLevel.minPts} pts</Text>
          {nextLevel && <Text style={styles.levelRangeText}>{nextLevel.minPts} pts</Text>}
        </View>
      </View>

      {/* Claim Daily */}
      <TouchableOpacity style={styles.claimBtn} onPress={claimDailyReward}>
        <Ionicons name="gift-outline" size={22} color="#fff" />
        <Text style={styles.claimText}>Claim Daily Reward (+50 pts)</Text>
      </TouchableOpacity>

      {/* How to earn */}
      <View style={styles.earnSection}>
        <Text style={styles.sectionTitle}>💡 How to Earn Points</Text>
        <View style={styles.earnGrid}>
          {[
            { icon: '🎯', label: 'Daily Goal',       pts: '+50', desc: 'Stay under limit' },
            { icon: '⚖️', label: 'Balanced Usage',   pts: '+75', desc: 'Use multiple apps mindfully' },
            { icon: '🐦', label: 'Early Completion', pts: '+50', desc: 'Finish goals before evening' },
            { icon: '📉', label: 'Usage Reduction',  pts: 'Var', desc: 'Reduce compared to yesterday' },
            { icon: '🔥', label: 'Weekly Streak',    pts: '+200', desc: '7 days in a row' },
            { icon: '📅', label: 'Daily Check-in',   pts: '+50', desc: 'Open app daily' },
          ].map((item, i) => (
            <View key={i} style={styles.earnCard}>
              <Text style={styles.earnIcon}>{item.icon}</Text>
              <Text style={styles.earnPts}>{item.pts}</Text>
              <Text style={styles.earnLabel}>{item.label}</Text>
              <Text style={styles.earnDesc}>{item.desc}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* History */}
      <View style={styles.histSection}>
        <Text style={styles.sectionTitle}>📋 Reward History</Text>
        {rewards.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No rewards yet. Claim your first one above! 🎁</Text>
          </View>
        ) : (
          rewards.map((r, i) => {
            const cfg = getRewardConfig(r.reward_type);
            return (
              <View key={r.id ?? i} style={styles.rewardRow}>
                <View style={[styles.rewardIcon, { backgroundColor: cfg.bg }]}>
                  <Text style={styles.rewardEmoji}>{cfg.icon}</Text>
                </View>
                <View style={styles.rewardInfo}>
                  <Text style={styles.rewardDesc}>{r.description}</Text>
                  <Text style={styles.rewardDate}>
                    {new Date(r.earned_at!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </Text>
                </View>
                <View style={[styles.pointsBadge, { backgroundColor: cfg.bg }]}>
                  <Text style={[styles.pointsBadgeText, { color: cfg.color }]}>+{r.points}</Text>
                </View>
              </View>
            );
          })
        )}
      </View>
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4ff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  hero: {
    backgroundColor: '#fff', paddingVertical: 32, paddingHorizontal: 24,
    alignItems: 'center', gap: 8,
  },
  trophyCircle: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFF8E1',
    justifyContent: 'center', alignItems: 'center', marginBottom: 4,
  },
  trophyEmoji: { fontSize: 40 },
  pointsValue: { fontSize: 56, fontWeight: '800', color: '#1a1a2e', letterSpacing: -2 },
  pointsLabel: { fontSize: 16, color: '#888', fontWeight: '600' },
  levelCard: {
    backgroundColor: '#fff', margin: 16, marginTop: 0, padding: 20, borderRadius: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  levelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  levelBadge: { fontSize: 16, fontWeight: '700', color: '#1a1a2e' },
  nextLevel: { fontSize: 12, color: '#888' },
  levelBarBg: { height: 8, backgroundColor: '#eee', borderRadius: 4, overflow: 'hidden', marginBottom: 6 },
  levelBarFill: { height: '100%', borderRadius: 4 },
  levelRange: { flexDirection: 'row', justifyContent: 'space-between' },
  levelRangeText: { fontSize: 11, color: '#aaa' },
  claimBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, marginHorizontal: 16, padding: 18, borderRadius: 16, backgroundColor: '#4CAF50',
    shadowColor: '#4CAF50', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35, shadowRadius: 8, elevation: 8,
  },
  claimText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  earnSection: {
    backgroundColor: '#fff', margin: 16, padding: 20, borderRadius: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 16 },
  earnGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  earnCard: {
    width: '47%', backgroundColor: '#f7f8fc', borderRadius: 14,
    padding: 14, alignItems: 'center', gap: 4,
  },
  earnIcon: { fontSize: 26 },
  earnPts: { fontSize: 16, fontWeight: '800', color: '#4CAF50' },
  earnLabel: { fontSize: 13, fontWeight: '600', color: '#333' },
  earnDesc: { fontSize: 11, color: '#aaa', textAlign: 'center' },
  histSection: {
    backgroundColor: '#fff', margin: 16, marginTop: 4, padding: 20, borderRadius: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  empty: { paddingVertical: 24, alignItems: 'center' },
  emptyText: { fontSize: 14, color: '#bbb', textAlign: 'center' },
  rewardRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f5f5f5', gap: 12 },
  rewardIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  rewardEmoji: { fontSize: 24 },
  rewardInfo: { flex: 1 },
  rewardDesc: { fontSize: 14, fontWeight: '600', color: '#333' },
  rewardDate: { fontSize: 12, color: '#aaa', marginTop: 2 },
  pointsBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  pointsBadgeText: { fontSize: 14, fontWeight: '800' },
});
