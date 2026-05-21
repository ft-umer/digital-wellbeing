import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface BadgeProps {
  points: number;
  type: string;
  description: string;
  earnedAt: string;
}

const CONFIG: Record<string, { icon: string; color: string; bg: string }> = {
  daily_goal:      { icon: '🎯', color: '#4CAF50', bg: '#E8F5E9' },
  weekly_streak:   { icon: '🔥', color: '#FF5722', bg: '#FBE9E7' },
  usage_reduction: { icon: '📉', color: '#2196F3', bg: '#E3F2FD' },
  milestone:       { icon: '🏆', color: '#FF9800', bg: '#FFF3E0' },
  default:         { icon: '⭐', color: '#9C27B0', bg: '#F3E5F5' },
};

export const Badge = ({ points, type, description, earnedAt }: BadgeProps) => {
  const cfg = CONFIG[type] ?? CONFIG.default;
  return (
    <View style={styles.container}>
      <View style={[styles.icon, { backgroundColor: cfg.bg }]}>
        <Text style={styles.emoji}>{cfg.icon}</Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.desc}>{description}</Text>
        <Text style={styles.date}>
          {new Date(earnedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </Text>
      </View>
      <View style={[styles.pts, { backgroundColor: cfg.bg }]}>
        <Text style={[styles.ptsText, { color: cfg.color }]}>+{points}</Text>
        <Text style={styles.ptsLabel}>pts</Text>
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
  icon: { width: 56, height: 56, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  emoji: { fontSize: 28 },
  info: { flex: 1 },
  desc: { fontSize: 15, fontWeight: '600', color: '#1a1a2e' },
  date: { fontSize: 12, color: '#aaa', marginTop: 2 },
  pts: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, alignItems: 'center' },
  ptsText: { fontSize: 18, fontWeight: '800' },
  ptsLabel: { fontSize: 10, color: '#999' },
});
