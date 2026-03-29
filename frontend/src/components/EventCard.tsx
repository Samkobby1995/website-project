import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EconomicEvent } from '../types';

interface EventCardProps {
  event: EconomicEvent;
}

const countryFlags: Record<string, string> = {
  US: 'flag-us',
  EU: 'flag-eu',
  UK: 'flag-uk',
  JP: 'flag-jp',
  AU: 'flag-au',
  CA: 'flag-ca',
  CH: 'flag-ch',
  NZ: 'flag-nz',
  CN: 'flag-cn',
  DE: 'flag-de',
};

export const EventCard: React.FC<EventCardProps> = ({ event }) => {
  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'high': return '#ef4444';
      case 'medium': return '#eab308';
      case 'low': return '#22c55e';
      default: return '#6b7280';
    }
  };

  const isToday = event.date === new Date().toISOString().split('T')[0];
  const isPast = new Date(event.date) < new Date(new Date().toISOString().split('T')[0]);

  return (
    <View style={[styles.card, isPast && styles.pastCard]}>
      <View style={styles.header}>
        <View style={styles.dateSection}>
          <View style={[styles.dateBadge, isToday && styles.todayBadge]}>
            <Text style={[styles.dateText, isToday && styles.todayText]}>
              {new Date(event.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </Text>
          </View>
          <Text style={styles.timeText}>{event.time}</Text>
        </View>
        <View style={[styles.impactDot, { backgroundColor: getImpactColor(event.impact) }]} />
      </View>

      <View style={styles.content}>
        <View style={styles.countryBadge}>
          <Text style={styles.countryText}>{event.country}</Text>
        </View>
        <Text style={styles.title} numberOfLines={2}>{event.title}</Text>
      </View>

      <View style={styles.dataRow}>
        <View style={styles.dataItem}>
          <Text style={styles.dataLabel}>Forecast</Text>
          <Text style={styles.dataValue}>{event.forecast || '-'}</Text>
        </View>
        <View style={styles.dataItem}>
          <Text style={styles.dataLabel}>Previous</Text>
          <Text style={styles.dataValue}>{event.previous || '-'}</Text>
        </View>
        <View style={styles.dataItem}>
          <Text style={styles.dataLabel}>Actual</Text>
          <Text style={[styles.dataValue, event.actual ? styles.actualValue : null]}>
            {event.actual || 'Pending'}
          </Text>
        </View>
      </View>
    </View>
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
  pastCard: {
    opacity: 0.6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  dateSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateBadge: {
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  todayBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
  },
  dateText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#818cf8',
  },
  todayText: {
    color: '#22c55e',
  },
  timeText: {
    fontSize: 12,
    color: '#9ca3af',
  },
  impactDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  content: {
    marginBottom: 12,
  },
  countryBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  countryText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#d1d5db',
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#ffffff',
    lineHeight: 20,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#2e2e4e',
    paddingTop: 12,
  },
  dataItem: {
    alignItems: 'center',
  },
  dataLabel: {
    fontSize: 10,
    color: '#6b7280',
    marginBottom: 4,
  },
  dataValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#d1d5db',
  },
  actualValue: {
    color: '#22c55e',
  },
});
