import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { EventCard } from '../../src/components/EventCard';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { getEconomicCalendar } from '../../src/services/api';
import { EconomicEvent } from '../../src/types';

const impactFilters = [
  { id: 'all', label: 'All', icon: 'grid' },
  { id: 'high', label: 'High', color: '#ef4444' },
  { id: 'medium', label: 'Medium', color: '#eab308' },
  { id: 'low', label: 'Low', color: '#22c55e' },
];

const countries = [
  { id: 'all', label: 'All' },
  { id: 'US', label: 'US' },
  { id: 'EU', label: 'EU' },
  { id: 'UK', label: 'UK' },
  { id: 'JP', label: 'JP' },
  { id: 'CN', label: 'CN' },
];

export default function CalendarScreen() {
  const [events, setEvents] = useState<EconomicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedImpact, setSelectedImpact] = useState('all');
  const [selectedCountry, setSelectedCountry] = useState('all');

  const fetchEvents = async () => {
    try {
      const response = await getEconomicCalendar(
        selectedCountry !== 'all' ? selectedCountry : undefined,
        selectedImpact !== 'all' ? selectedImpact : undefined
      );
      setEvents(response.events);
    } catch (error) {
      console.error('Failed to fetch calendar:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [selectedImpact, selectedCountry]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchEvents();
  }, [selectedImpact, selectedCountry]);

  const todayEvents = events.filter(
    (e) => e.date === new Date().toISOString().split('T')[0]
  );

  const upcomingEvents = events.filter(
    (e) => e.date > new Date().toISOString().split('T')[0]
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Economic</Text>
          <Text style={styles.title}>Calendar</Text>
        </View>
        <View style={styles.statsContainer}>
          <View style={styles.statBadge}>
            <Text style={styles.statNumber}>{todayEvents.length}</Text>
            <Text style={styles.statLabel}>Today</Text>
          </View>
        </View>
      </View>

      {/* Impact Filter */}
      <View style={styles.filterSection}>
        <Text style={styles.filterTitle}>Impact</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          {impactFilters.map((filter) => (
            <TouchableOpacity
              key={filter.id}
              style={[
                styles.filterButton,
                selectedImpact === filter.id && styles.filterButtonActive,
              ]}
              onPress={() => setSelectedImpact(filter.id)}
            >
              {filter.color && (
                <View style={[styles.impactDot, { backgroundColor: filter.color }]} />
              )}
              {filter.icon && (
                <Ionicons
                  name={filter.icon as any}
                  size={14}
                  color={selectedImpact === filter.id ? '#ffffff' : '#9ca3af'}
                />
              )}
              <Text
                style={[
                  styles.filterText,
                  selectedImpact === filter.id && styles.filterTextActive,
                ]}
              >
                {filter.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Country Filter */}
      <View style={styles.filterSection}>
        <Text style={styles.filterTitle}>Country</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          {countries.map((country) => (
            <TouchableOpacity
              key={country.id}
              style={[
                styles.filterButton,
                selectedCountry === country.id && styles.filterButtonActive,
              ]}
              onPress={() => setSelectedCountry(country.id)}
            >
              <Text
                style={[
                  styles.filterText,
                  selectedCountry === country.id && styles.filterTextActive,
                ]}
              >
                {country.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Events List */}
      {loading ? (
        <LoadingSpinner message="Loading calendar..." />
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
          {/* Today Section */}
          {todayEvents.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="today" size={18} color="#22c55e" />
                <Text style={styles.sectionTitle}>Today</Text>
              </View>
              {todayEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </View>
          )}

          {/* Upcoming Section */}
          {upcomingEvents.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="calendar" size={18} color="#6366f1" />
                <Text style={styles.sectionTitle}>Upcoming</Text>
              </View>
              {upcomingEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </View>
          )}

          {events.length === 0 && (
            <View style={styles.emptyState}>
              <Ionicons name="calendar-outline" size={64} color="#6b7280" />
              <Text style={styles.emptyTitle}>No Events Found</Text>
              <Text style={styles.emptyText}>
                No economic events match your filters
              </Text>
            </View>
          )}
        </ScrollView>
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
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
    lineHeight: 34,
  },
  statsContainer: {
    alignItems: 'flex-end',
  },
  statBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '700',
    color: '#22c55e',
  },
  statLabel: {
    fontSize: 11,
    color: '#22c55e',
    marginTop: 2,
  },
  filterSection: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  filterTitle: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '600',
    marginBottom: 8,
  },
  filterScroll: {
    flexGrow: 0,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#1e1e2e',
    marginRight: 8,
    gap: 6,
  },
  filterButtonActive: {
    backgroundColor: '#6366f1',
  },
  impactDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  filterText: {
    fontSize: 13,
    color: '#9ca3af',
    fontWeight: '600',
  },
  filterTextActive: {
    color: '#ffffff',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#ffffff',
    marginTop: 20,
  },
  emptyText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 8,
  },
});
