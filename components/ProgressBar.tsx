import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { getRiskColor } from '@/utils/riskCalculator';
import type { RiskLevel } from '@/utils/riskCalculator';

interface ProgressBarProps {
  current: number;
  total: number;
  riskLevel: RiskLevel;
  label?: string;
  showPct?: boolean;
}

export const ProgressBar = ({ current, total, riskLevel, label, showPct = true }: ProgressBarProps) => {
  const pct = Math.min((current / total) * 100, 100);
  const color = getRiskColor(riskLevel);
  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
      {showPct && <Text style={[styles.pct, { color }]}>{Math.round(pct)}%</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginVertical: 8 },
  label: { fontSize: 13, fontWeight: '600', color: '#333', marginBottom: 6 },
  track: { height: 10, backgroundColor: '#E0E0E0', borderRadius: 5, overflow: 'hidden', marginBottom: 4 },
  fill: { height: '100%', borderRadius: 5 },
  pct: { fontSize: 12, fontWeight: '700', textAlign: 'right' },
});
