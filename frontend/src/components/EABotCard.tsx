import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EABot } from '../types';

interface EABotCardProps {
  bot: EABot;
  onPress?: () => void;
  onDelete?: () => void;
}

export const EABotCard: React.FC<EABotCardProps> = ({ bot, onPress, onDelete }) => {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <Ionicons name="code-slash-outline" size={24} color="#6366f1" />
        </View>
        <View style={styles.titleSection}>
          <Text style={styles.name} numberOfLines={1}>{bot.name}</Text>
          <View style={styles.badges}>
            <View style={[styles.badge, bot.platform === 'MT5' ? styles.mt5Badge : styles.mt4Badge]}>
              <Text style={styles.badgeText}>{bot.platform}</Text>
            </View>
            <View style={styles.symbolBadge}>
              <Text style={styles.symbolText}>{bot.symbol}</Text>
            </View>
          </View>
        </View>
        {onDelete && (
          <TouchableOpacity style={styles.deleteButton} onPress={onDelete}>
            <Ionicons name="trash-outline" size={20} color="#ef4444" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.infoRow}>
        <View style={styles.infoItem}>
          <Ionicons name="time-outline" size={14} color="#6b7280" />
          <Text style={styles.infoText}>{bot.timeframe}</Text>
        </View>
        <View style={styles.infoItem}>
          <Ionicons name="calendar-outline" size={14} color="#6b7280" />
          <Text style={styles.infoText}>
            {new Date(bot.created_at).toLocaleDateString()}
          </Text>
        </View>
      </View>

      <View style={styles.codePreview}>
        <Text style={styles.codeText} numberOfLines={3}>
          {bot.code.substring(0, 150)}...
        </Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.downloadHint}>Tap to view & download code</Text>
        <Ionicons name="download-outline" size={18} color="#6366f1" />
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
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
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
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  mt4Badge: {
    backgroundColor: 'rgba(234, 179, 8, 0.15)',
  },
  mt5Badge: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  symbolBadge: {
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  symbolText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#818cf8',
  },
  deleteButton: {
    padding: 8,
  },
  infoRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infoText: {
    fontSize: 12,
    color: '#9ca3af',
  },
  codePreview: {
    backgroundColor: '#0d0d1a',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  codeText: {
    fontSize: 11,
    color: '#6b7280',
    fontFamily: 'monospace',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  downloadHint: {
    fontSize: 12,
    color: '#6366f1',
    fontWeight: '500',
  },
});
