import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Nudge } from '@/services/ai';

interface NudgeCardProps {
  nudge: Nudge;
  onDismiss: () => void;
  onAction?: () => void;
}

export const NudgeCard = ({ nudge, onDismiss, onAction }: NudgeCardProps) => {
  const getNudgeIcon = (type: string) => {
    switch (type) {
      case 'break': return 'cafe-outline';
      case 'limit': return 'warning-outline';
      case 'habit': return 'refresh-outline';
      case 'motivation': return 'trophy-outline';
      default: return 'bulb-outline';
    }
  };

  const getNudgeColor = (type: string) => {
    switch (type) {
      case 'break': return '#2196F3';
      case 'limit': return '#FF9800';
      case 'habit': return '#9C27B0';
      case 'motivation': return '#4CAF50';
      default: return '#666';
    }
  };

  const color = getNudgeColor(nudge.type);

  return (
    <View style={[styles.container, { borderLeftColor: color }]}>
      <View style={styles.header}>
        <View style={[styles.iconContainer, { backgroundColor: color + '20' }]}>
          <Ionicons name={getNudgeIcon(nudge.type)} size={24} color={color} />
        </View>
        <TouchableOpacity onPress={onDismiss} style={styles.dismissBtn}>
          <Ionicons name="close-outline" size={20} color="#999" />
        </TouchableOpacity>
      </View>

      <Text style={styles.message}>{nudge.message}</Text>

      {onAction && (
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: color }]} onPress={onAction}>
          <Text style={styles.actionBtnText}>
            {nudge.type === 'break' ? 'Take Break' :
             nudge.type === 'limit' ? 'View Usage' :
             nudge.type === 'habit' ? 'Try Exercise' : 'Got it!'}
          </Text>
          <Ionicons name="arrow-forward-outline" size={16} color="#fff" />
        </TouchableOpacity>
      )}

      <Text style={styles.timestamp}>
        {new Date(nudge.triggered_at).toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        })}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dismissBtn: {
    padding: 4,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    color: '#333',
    marginBottom: 12,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    gap: 8,
    alignSelf: 'flex-start',
  },
  actionBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  timestamp: {
    fontSize: 12,
    color: '#999',
    marginTop: 8,
  },
});