import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Strategy } from '../types';

interface StrategyCardProps {
  strategy: Strategy;
  onPress?: () => void;
  onDelete?: () => void;
}

export const StrategyCard: React.FC<StrategyCardProps> = ({ strategy, onPress, onDelete }) => {
  const getWinRateColor = (rate: number) => {
    if (rate >= 0.9) return '#22c55e';
    if (rate >= 0.8) return '#84cc16';
    if (rate >= 0.7) return '#eab308';
    return '#ef4444';
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'conservative': return '#22c55e';
      case 'moderate': return '#eab308';
      case 'aggressive': return '#ef4444';
      default: return '#6b7280';
    }
  };

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.header}>
        <View style={styles.titleSection}>
          <Text style={styles.name} numberOfLines={1}>{strategy.name}</Text>
          <View style={styles.badges}>
            <View style={[styles.badge, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
              <Text style={[styles.badgeText, { color: '#818cf8' }]}>{strategy.symbol}</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
              <Text style={[styles.badgeText, { color: '#818cf8' }]}>{strategy.timeframe}</Text>
            </View>
          </View>
        </View>
        {onDelete && (
          <TouchableOpacity style={styles.deleteButton} onPress={onDelete}>
            <Ionicons name="trash-outline" size={20} color="#ef4444" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Win Rate</Text>
          <Text style={[styles.statValue, { color: getWinRateColor(strategy.win_rate) }]}>
            {(strategy.win_rate * 100).toFixed(0)}%
          </Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Risk Level</Text>
          <Text style={[styles.statValue, { color: getRiskColor(strategy.risk_level) }]}>
            {strategy.risk_level}
          </Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>AI Model</Text>
          <Text style={styles.statValue}>
            {strategy.ai_model_used === 'openai' ? 'GPT-5.2' : 'Claude'}
          </Text>
        </View>
      </View>

      <Text style={styles.description} numberOfLines={2}>
        {strategy.description}
      </Text>

      <View style={styles.footer}>
        <View style={styles.indicatorSection}>
          <Ionicons name="pulse-outline" size={14} color="#6b7280" />
          <Text style={styles.indicatorText}>
            {strategy.indicators.slice(0, 2).join(', ')}
            {strategy.indicators.length > 2 ? '...' : ''}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#6b7280" />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1e1e2e',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2e2e4e',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  titleSection: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 8,
  },
  badges: {
    flexDirection: 'row',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  deleteButton: {
    padding: 8,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#2e2e4e',
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
    textTransform: 'capitalize',
  },
  description: {
    fontSize: 13,
    color: '#9ca3af',
    lineHeight: 18,
    marginBottom: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  indicatorSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  indicatorText: {
    fontSize: 12,
    color: '#6b7280',
    marginLeft: 6,
  },
});
