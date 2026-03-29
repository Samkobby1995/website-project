import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MarketInstrument } from '../types';

interface MarketCardProps {
  instrument: MarketInstrument;
  onPress?: () => void;
}

export const MarketCard: React.FC<MarketCardProps> = ({ instrument, onPress }) => {
  const isPositive = instrument.change >= 0;
  
  const getMarketIcon = (type: string) => {
    switch (type) {
      case 'forex': return 'cash-outline';
      case 'crypto': return 'logo-bitcoin';
      case 'indices': return 'trending-up';
      case 'stock': return 'business-outline';
      default: return 'stats-chart';
    }
  };

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <Ionicons 
            name={getMarketIcon(instrument.market_type) as any} 
            size={20} 
            color="#6366f1" 
          />
        </View>
        <View style={styles.symbolInfo}>
          <Text style={styles.symbol}>{instrument.symbol}</Text>
          <Text style={styles.name} numberOfLines={1}>{instrument.name}</Text>
        </View>
      </View>
      
      <View style={styles.priceSection}>
        <Text style={styles.price}>
          {instrument.price.toLocaleString(undefined, { 
            minimumFractionDigits: instrument.market_type === 'forex' ? 5 : 2,
            maximumFractionDigits: instrument.market_type === 'forex' ? 5 : 2 
          })}
        </Text>
        <View style={[styles.changeContainer, isPositive ? styles.positive : styles.negative]}>
          <Ionicons 
            name={isPositive ? 'caret-up' : 'caret-down'} 
            size={12} 
            color={isPositive ? '#22c55e' : '#ef4444'} 
          />
          <Text style={[styles.changeText, isPositive ? styles.positiveText : styles.negativeText]}>
            {isPositive ? '+' : ''}{instrument.change_percent.toFixed(2)}%
          </Text>
        </View>
      </View>
      
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>H</Text>
          <Text style={styles.statValue}>{instrument.high.toLocaleString()}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>L</Text>
          <Text style={styles.statValue}>{instrument.low.toLocaleString()}</Text>
        </View>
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
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  symbolInfo: {
    flex: 1,
  },
  symbol: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  name: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  priceSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  price: {
    fontSize: 22,
    fontWeight: '700',
    color: '#ffffff',
  },
  changeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  positive: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
  },
  negative: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
  },
  changeText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  positiveText: {
    color: '#22c55e',
  },
  negativeText: {
    color: '#ef4444',
  },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#2e2e4e',
    paddingTop: 12,
  },
  stat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginRight: 6,
  },
  statValue: {
    fontSize: 12,
    color: '#d1d5db',
    fontWeight: '500',
  },
});
