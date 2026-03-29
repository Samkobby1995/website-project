import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { MarketCard } from '../../src/components/MarketCard';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { getMarketData } from '../../src/services/api';
import { useAppStore } from '../../src/stores/appStore';
import { MarketInstrument } from '../../src/types';

const marketTypes = [
  { id: 'all', label: 'All', icon: 'grid' },
  { id: 'forex', label: 'Forex', icon: 'cash' },
  { id: 'crypto', label: 'Crypto', icon: 'logo-bitcoin' },
  { id: 'indices', label: 'Indices', icon: 'trending-up' },
  { id: 'stock', label: 'Stocks', icon: 'business' },
];

export default function MarketsScreen() {
  const { marketData, setMarketData, selectedMarketType, setSelectedMarketType } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState('');
  const [dataSource, setDataSource] = useState('');
  const autoRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, []);

  const fetchMarketData = async () => {
    try {
      const response = await getMarketData(selectedMarketType);
      setMarketData(response.data);
      setLastUpdate(new Date().toLocaleTimeString());
      setDataSource(response.source || 'live');
    } catch (error) {
      console.error('Failed to fetch market data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMarketData();
    // Auto-refresh every 60 seconds
    autoRefreshRef.current = setInterval(fetchMarketData, 60000);
    return () => {
      if (autoRefreshRef.current) clearInterval(autoRefreshRef.current);
    };
  }, [selectedMarketType]);

  const onRefresh = useCallback(() => {
    triggerHaptic();
    setRefreshing(true);
    fetchMarketData();
  }, [selectedMarketType]);

  const filteredData = selectedMarketType === 'all' 
    ? marketData 
    : marketData.filter(item => item.market_type === selectedMarketType);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>AI Trading</Text>
          <Text style={styles.subtitle}>Live Market Data</Text>
        </View>
        <View style={styles.updateBadge}>
          <Ionicons name="pulse" size={12} color="#22c55e" />
          <Text style={styles.updateText}>Live</Text>
        </View>
      </View>

      {/* Market Type Filter */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false} 
        style={styles.filterContainer}
        contentContainerStyle={styles.filterContent}
      >
        {marketTypes.map((type) => (
          <TouchableOpacity
            key={type.id}
            style={[
              styles.filterButton,
              selectedMarketType === type.id && styles.filterButtonActive,
            ]}
            onPress={() => { setSelectedMarketType(type.id); triggerHaptic(); }}
          >
            <Ionicons
              name={type.icon as any}
              size={16}
              color={selectedMarketType === type.id ? '#ffffff' : '#9ca3af'}
            />
            <Text
              style={[
                styles.filterText,
                selectedMarketType === type.id && styles.filterTextActive,
              ]}
            >
              {type.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Stats Bar */}
      <View style={styles.statsBar}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{filteredData.length}</Text>
          <Text style={styles.statLabel}>Instruments</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: '#22c55e' }]}>
            {filteredData.filter(d => d.change >= 0).length}
          </Text>
          <Text style={styles.statLabel}>Gainers</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: '#ef4444' }]}>
            {filteredData.filter(d => d.change < 0).length}
          </Text>
          <Text style={styles.statLabel}>Losers</Text>
        </View>
      </View>

      {/* Market Data List */}
      {loading ? (
        <LoadingSpinner message="Loading market data..." />
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#6366f1"
            />
          }
        >
          {filteredData.map((instrument) => (
            <MarketCard key={instrument.symbol} instrument={instrument} />
          ))}
          
          {filteredData.length === 0 && (
            <View style={styles.emptyState}>
              <Ionicons name="analytics-outline" size={48} color="#6b7280" />
              <Text style={styles.emptyText}>No market data available</Text>
            </View>
          )}
        </ScrollView>
      )}

      {/* Last Update */}
      {lastUpdate && (
        <View style={styles.lastUpdateBar}>
          <View style={styles.updateInfo}>
            <Ionicons name={dataSource === 'live' ? 'wifi' : 'cloud-offline'} size={12} color={dataSource === 'live' ? '#22c55e' : '#f59e0b'} />
            <Text style={styles.lastUpdateText}>
              {dataSource === 'live' ? 'Live data' : 'Cached data'} • Updated {lastUpdate}
            </Text>
          </View>
          <Text style={styles.autoRefreshText}>Auto-refresh: 60s</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d1a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 2,
  },
  updateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  updateText: {
    fontSize: 12,
    color: '#22c55e',
    fontWeight: '600',
  },
  filterContainer: {
    maxHeight: 50,
    marginBottom: 12,
  },
  filterContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#1e1e2e',
    marginRight: 8,
    gap: 6,
  },
  filterButtonActive: {
    backgroundColor: '#6366f1',
  },
  filterText: {
    fontSize: 13,
    color: '#9ca3af',
    fontWeight: '600',
  },
  filterTextActive: {
    color: '#ffffff',
  },
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    marginHorizontal: 20,
    backgroundColor: '#1e1e2e',
    borderRadius: 16,
    marginBottom: 16,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#ffffff',
  },
  statLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 4,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    marginTop: 16,
  },
  lastUpdateBar: {
    backgroundColor: '#1e1e2e',
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  updateInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lastUpdateText: {
    fontSize: 11,
    color: '#6b7280',
  },
  autoRefreshText: {
    fontSize: 10,
    color: '#4b5563',
  },
});
