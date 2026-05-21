import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '@/contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { aiService } from '@/services/ai';
import { NudgeCard } from '@/components/NudgeCard';
import { SuggestionCard } from '@/components/SuggestionCard';
import {
  predictFutureUsage, calculateRiskLevel,
  formatDuration, getRiskColor, getRiskBg,
} from '@/utils/riskCalculator';

export default function PredictionScreen() {
  const { user } = useAuth();
  const [loading,     setLoading]     = useState(true);
  const [refreshing,  setRefreshing]  = useState(false);
  const [analyzing,   setAnalyzing]   = useState(false);
  const [nudges,      setNudges]      = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [patterns,    setPatterns]    = useState<any[]>([]);
  const [dailyLimit,  setDailyLimit]  = useState(7200000);
  const [weeklyData,  setWeeklyData]  = useState<{ date: string; total: number }[]>([]);

  const loadData = async () => {
    if (!user) return;
    try {
      const [goal, weekly] = await Promise.all([
        api.getUserGoal(user.id),
        api.getLast7DaysUsage(user.id),
      ]);
      setDailyLimit(goal?.daily_limit ?? 7200000);
      setWeeklyData(weekly);

      // Load AI insights
      await aiService.learnVulnerabilityPatterns(user.id);
      const activeNudges = await aiService.generateAINudges(user.id);
      const userSuggestions = await aiService.generateAISuggestions(user.id);
      const userPatterns = await aiService.getVulnerabilityPatterns(user.id);

      setNudges(activeNudges);
      setSuggestions(userSuggestions);
      setPatterns(userPatterns);
    } catch (e) {
      console.warn('AI Insights load error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(useCallback(() => { loadData(); }, [user]));

  const analyzePatterns = async () => {
    if (!user) return;
    setAnalyzing(true);
    try {
      console.log('🚀 Starting AI pattern analysis for user:', user.id);

      // Force re-analysis of patterns with AI
      console.log('📚 Learning vulnerability patterns...');
      await aiService.learnVulnerabilityPatterns(user.id);
      console.log('✓ Learned vulnerability patterns');

      console.log('🔔 Generating AI nudges...');
      const activeNudges = await aiService.generateAINudges(user.id);
      console.log('✓ Generated AI nudges:', activeNudges.length);

      console.log('💡 Generating AI suggestions...');
      const userSuggestions = await aiService.generateAISuggestions(user.id);
      console.log('✓ Generated AI suggestions:', userSuggestions.length);

      console.log('🎯 Analyzing patterns with AI...');
      const userPatterns = await aiService.analyzePatternsWithAI(user.id);
      console.log('✓ Analyzed patterns with AI:', userPatterns.length);

      setNudges(activeNudges);
      setSuggestions(userSuggestions);
      setPatterns(userPatterns);

      Alert.alert('🎉 AI Analysis Complete!', `Found:\n• ${userPatterns.length} vulnerability patterns\n• ${activeNudges.length} personalized nudges\n• ${userSuggestions.length} actionable suggestions`);
    } catch (e: any) {
      console.error('❌ AI Analysis error:', e.message || e);
      const errorMsg = e.message || 'Unable to analyze patterns';
      
      if (errorMsg.includes('API key')) {
        Alert.alert('⚙️ Configuration Error', 'OpenAI API key not set.\n\nPlease:\n1. Check your .env file\n2. Add EXPO_PUBLIC_GEMINI_API_KEY=sk-...\n3. Restart the app');
      } else if (errorMsg.includes('401')) {
        Alert.alert('🔑 Auth Error', 'Invalid OpenAI API key. Check your credentials.');
      } else if (errorMsg.includes('429')) {
        Alert.alert('⏱️ Rate Limited', 'Too many requests. Please wait and try again.');
      } else {
        Alert.alert('❌ Analysis Failed', errorMsg);
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const latest = patterns.length > 0 ? patterns[0] : null;
  const avgUsage = weeklyData.length > 0
    ? weeklyData.reduce((s, d) => s + d.total, 0) / weeklyData.filter(d => d.total > 0).length
    : 0;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#9C27B0" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor="#9C27B0" />}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>AI Insights</Text>
        <Text style={styles.subtitle}>Smart nudges & vulnerability detection</Text>
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Ionicons name="bulb-outline" size={24} color="#9C27B0" />
          <Text style={styles.statValue}>{patterns.length}</Text>
          <Text style={styles.statLabel}>Patterns Learned</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="notifications-outline" size={24} color="#2196F3" />
          <Text style={styles.statValue}>{nudges.length}</Text>
          <Text style={styles.statLabel}>Active Nudges</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="sparkles-outline" size={24} color="#4CAF50" />
          <Text style={styles.statValue}>{suggestions.length}</Text>
          <Text style={styles.statLabel}>Suggestions</Text>
        </View>
      </View>

      {/* Active Nudges */}
      {nudges.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🚨 Active Nudges</Text>
          {nudges.map((nudge) => (
            <NudgeCard
              key={nudge.id}
              nudge={nudge}
              onDismiss={() => {
                aiService.markNudgeShown(nudge.id);
                setNudges(prev => prev.filter(n => n.id !== nudge.id));
              }}
              onAction={() => {
                if (nudge.type === 'break') {
                  Alert.alert('Take a Break', 'Try this 2-minute breathing exercise:\n\n1. Inhale for 4 seconds\n2. Hold for 4 seconds\n3. Exhale for 4 seconds\n4. Repeat', [
                    { text: 'Done', style: 'default' }
                  ]);
                } else if (nudge.type === 'limit') {
                  // Navigate to usage screen
                } else if (nudge.type === 'habit') {
                  Alert.alert('Quick Exercise', 'Stand up, stretch, and look out the window for 30 seconds. Notice 3 things you can see.', [
                    { text: 'Completed', style: 'default' }
                  ]);
                }
              }}
            />
          ))}
        </View>
      )}

      {/* Vulnerability Patterns */}
      {patterns.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🎯 Learned Patterns</Text>
          <Text style={styles.sectionDesc}>AI has identified when you're most vulnerable to excessive usage</Text>
          {patterns.slice(0, 3).map((pattern, i) => (
            <View key={i} style={styles.patternCard}>
              <View style={styles.patternHeader}>
                <Ionicons name="warning-outline" size={20} color="#FF9800" />
                <Text style={styles.patternType}>
                  {pattern.trigger_type === 'time' ? 'Time-based' :
                   pattern.trigger_type === 'frequency' ? 'Frequency-based' : 'Duration-based'}
                </Text>
                <View style={styles.confidenceBadge}>
                  <Text style={styles.confidenceText}>{Math.round(pattern.confidence * 100)}% confident</Text>
                </View>
              </View>
              <Text style={styles.patternDesc}>
                {pattern.trigger_type === 'time' && pattern.trigger_value === '22:00-02:00'
                  ? "You're most vulnerable to excessive scrolling during late night hours (10 PM - 2 AM). Consider setting app limits during this time."
                  : pattern.trigger_type === 'frequency' && pattern.app_pattern === 'social_media'
                  ? `You tend to open social media apps frequently (${pattern.trigger_value}+ times in short periods). This may indicate boredom or stress.`
                  : `Pattern detected: ${pattern.trigger_value} for ${pattern.app_pattern}`}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Personalized Suggestions */}
      {suggestions.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>💡 AI Suggestions</Text>
          {suggestions.slice(0, 2).map((suggestion) => (
            <SuggestionCard
              key={suggestion.id}
              suggestion={suggestion}
              onAction={() => {
                if (suggestion.suggestion_type === 'app_limit') {
                  // Navigate to settings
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

      {/* Empty State */}
      {nudges.length === 0 && patterns.length === 0 && suggestions.length === 0 && (
        <View style={styles.emptyCard}>
          <Ionicons name="bulb-outline" size={52} color="#ddd" />
          <Text style={styles.emptyTitle}>AI is learning your patterns</Text>
          <Text style={styles.emptySub}>Add more usage data to unlock personalized insights and nudges</Text>
        </View>
      )}

      {/* Analyze Button */}
      <TouchableOpacity
        style={[styles.genBtn, analyzing && styles.genBtnDisabled]}
        onPress={analyzePatterns}
        disabled={analyzing}
      >
        {analyzing ? (
          <>
            <ActivityIndicator color="#fff" size="small" />
            <Text style={styles.genBtnText}>Analyzing patterns…</Text>
          </>
        ) : (
          <>
            <Ionicons name="analytics-outline" size={20} color="#fff" />
            <Text style={styles.genBtnText}>Analyze My Patterns</Text>
          </>
        )}
      </TouchableOpacity>

      {/* How AI Works */}
      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>🤖 How AI Learns</Text>
        <Text style={styles.infoText}>
          The AI analyzes your usage patterns to identify vulnerability triggers like late-night scrolling or frequent app switching.
          {'\n\n'}It sends personalized nudges at the right moments to help you build healthier digital habits.
          {'\n\n'}The more you use the app, the smarter the AI becomes at understanding your behavior.
        </Text>
      </View>

      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4ff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { padding: 20, backgroundColor: '#fff' },
  title: { fontSize: 22, fontWeight: '800', color: '#1a1a2e' },
  subtitle: { fontSize: 13, color: '#888', marginTop: 2 },
  statsRow: { flexDirection: 'row', padding: 16, paddingBottom: 4, gap: 12 },
  statCard: {
    flex: 1, backgroundColor: '#fff', padding: 14, borderRadius: 16,
    alignItems: 'center', gap: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 3,
  },
  statValue: { fontSize: 16, fontWeight: '800', color: '#1a1a2e' },
  statLabel: { fontSize: 10, color: '#888', fontWeight: '600' },
  predCard: {
    backgroundColor: '#fff', margin: 16, padding: 24, borderRadius: 20,
    shadowColor: '#9C27B0', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12, shadowRadius: 12, elevation: 6,
  },
  predHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  predLabel: { fontSize: 13, fontWeight: '600', color: '#888' },
  riskChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, gap: 6 },
  riskDot: { width: 7, height: 7, borderRadius: 4 },
  riskChipText: { fontSize: 12, fontWeight: '700' },
  predValue: { fontSize: 52, fontWeight: '800', color: '#1a1a2e', letterSpacing: -1 },
  predDate: { fontSize: 14, color: '#aaa', marginBottom: 20 },
  compRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  compItem: { flex: 1 },
  compDivider: { width: 1, height: 32, backgroundColor: '#eee', marginHorizontal: 16 },
  compLabel: { fontSize: 12, color: '#aaa', marginBottom: 4 },
  compValue: { fontSize: 18, fontWeight: '700', color: '#1a1a2e' },
  barBg: { height: 8, backgroundColor: '#eee', borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  emptyCard: {
    backgroundColor: '#fff', margin: 16, padding: 40, borderRadius: 20,
    alignItems: 'center', gap: 10,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#aaa' },
  emptySub: { fontSize: 13, color: '#ccc', textAlign: 'center' },
  genBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, margin: 16, padding: 18, borderRadius: 16, backgroundColor: '#9C27B0',
    shadowColor: '#9C27B0', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35, shadowRadius: 8, elevation: 8,
  },
  genBtnDisabled: { opacity: 0.6 },
  genBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  section: {
    backgroundColor: '#fff', margin: 16, marginTop: 4, padding: 20, borderRadius: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 16 },
  histRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f5f5f5' },
  histDot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  histInfo: { flex: 1 },
  histDate: { fontSize: 14, fontWeight: '600', color: '#333' },
  histLevel: { fontSize: 11, color: '#aaa', marginTop: 2 },
  histValue: { fontSize: 15, fontWeight: '700', color: '#555' },
  sectionDesc: { fontSize: 13, color: '#666', marginBottom: 16 },
  patternCard: {
    backgroundColor: '#f8f9ff', borderRadius: 12, padding: 16, marginBottom: 12,
    borderLeftWidth: 3, borderLeftColor: '#FF9800',
  },
  patternHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  patternType: { fontSize: 14, fontWeight: '600', color: '#FF9800', flex: 1 },
  confidenceBadge: { backgroundColor: '#FF980020', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  confidenceText: { fontSize: 11, color: '#FF9800', fontWeight: '600' },
  patternDesc: { fontSize: 13, color: '#555', lineHeight: 18 },
  infoCard: {
    backgroundColor: '#EDE7F6', margin: 16, marginTop: 4, padding: 20, borderRadius: 20,
  },
  infoTitle: { fontSize: 15, fontWeight: '700', color: '#6A1B9A', marginBottom: 10 },
  infoText: { fontSize: 13, color: '#7B1FA2', lineHeight: 20 },
});
