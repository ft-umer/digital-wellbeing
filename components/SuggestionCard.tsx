import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PersonalizedSuggestion } from '@/services/ai';

interface SuggestionCardProps {
  suggestion: PersonalizedSuggestion;
  onAction?: () => void;
}

export const SuggestionCard = ({ suggestion, onAction }: SuggestionCardProps) => {
  const getSuggestionIcon = (type: string) => {
    switch (type) {
      case 'app_limit': return 'settings-outline';
      case 'break_reminder': return 'pause-circle-outline';
      case 'alternative_activity': return 'bulb-outline';
      default: return 'sparkles-outline';
    }
  };

  const getSuggestionColor = (type: string) => {
    switch (type) {
      case 'app_limit': return '#FF9800';
      case 'break_reminder': return '#2196F3';
      case 'alternative_activity': return '#9C27B0';
      default: return '#4CAF50';
    }
  };

  const color = getSuggestionColor(suggestion.suggestion_type);

  const handlePress = () => {
    if (onAction) {
      onAction();
    }
  };

  return (
    <TouchableOpacity
      style={[styles.container, { borderLeftColor: color }]}
      onPress={handlePress}
      activeOpacity={0.8}
    >
      <View style={styles.header}>
        <View style={[styles.iconContainer, { backgroundColor: color + '20' }]}>
          <Ionicons name={getSuggestionIcon(suggestion.suggestion_type)} size={20} color={color} />
        </View>
        <View style={styles.typeIndicator}>
          <Ionicons name="sparkles-outline" size={12} color={color} />
          <Text style={[styles.typeText, { color }]}>AI Suggestion</Text>
        </View>
      </View>

      <Text style={styles.content}>{suggestion.content}</Text>

      {suggestion.based_on_usage && (
        <View style={styles.usageBadge}>
          <Ionicons name="analytics-outline" size={12} color="#666" />
          <Text style={styles.usageText}>Based on your usage patterns</Text>
        </View>
      )}

      {onAction && (
        <View style={styles.actionIndicator}>
          <Ionicons name="finger-print-outline" size={16} color={color} />
          <Text style={[styles.actionIndicatorText, { color }]}>Tap to try</Text>
        </View>
      )}

      <Text style={styles.timestamp}>
        {new Date(suggestion.created_at).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  typeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  typeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  content: {
    fontSize: 14,
    lineHeight: 20,
    color: '#333',
    marginBottom: 8,
  },
  usageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 12,
  },
  usageText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  actionIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 8,
  },
  actionIndicatorText: {
    fontSize: 12,
    fontWeight: '500',
  },
  timestamp: {
    fontSize: 11,
    color: '#999',
    marginTop: 8,
  },
});