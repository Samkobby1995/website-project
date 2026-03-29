import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface PrebuiltStrategy {
  id: string;
  name: string;
  category: string;
  win_rate: number;
  description: string;
  instruments: string[];
  timeframe: string;
  risk_level: string;
  indicators: string[];
  entry_rules: string[];
  exit_rules: string[];
  risk_management: {
    stop_loss_method: string;
    take_profit_ratio: string;
    max_risk_per_trade: string;
    position_sizing: string;
  };
}

const categoryColors: Record<string, string> = {
  institutional: '#6366f1',
  hedge_fund: '#22c55e',
  ai_driven: '#f59e0b',
  professional: '#3b82f6',
  crypto: '#8b5cf6',
};

const categoryIcons: Record<string, string> = {
  institutional: 'business',
  hedge_fund: 'trending-up',
  ai_driven: 'hardware-chip',
  professional: 'analytics',
  crypto: 'logo-bitcoin',
};

export default function ProEAScreen() {
  const [strategies, setStrategies] = useState<PrebuiltStrategy[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStrategy, setSelectedStrategy] = useState<PrebuiltStrategy | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<'MT4' | 'MT5'>('MT5');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    fetchStrategies();
  }, []);

  const fetchStrategies = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/prebuilt-strategies`);
      const data = await response.json();
      setStrategies(data.strategies);
    } catch (error) {
      console.error('Failed to fetch strategies:', error);
    } finally {
      setLoading(false);
    }
  };

  const downloadEAFile = async (strategyId: string, platform: 'MT4' | 'MT5') => {
    setDownloading(true);
    try {
      const response = await fetch(`${API_BASE}/api/prebuilt-ea/${strategyId}/${platform}`);
      const data = await response.json();
      
      const fileExtension = platform === 'MT4' ? 'mq4' : 'mq5';
      const fileName = `${strategyId.replace(/-/g, '_')}_${platform}.${fileExtension}`;
      
      if (Platform.OS === 'web') {
        // Web download
        const blob = new Blob([data.code], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        Alert.alert(
          'Download Complete!', 
          `${fileName} has been downloaded.\n\nTo use:\n1. Open MetaTrader ${platform === 'MT4' ? '4' : '5'}\n2. Go to File → Open Data Folder\n3. Navigate to MQL${platform === 'MT4' ? '4' : '5'}/Experts\n4. Paste the downloaded file\n5. Restart MetaTrader or refresh Experts`
        );
      } else {
        // Mobile download using expo-file-system
        const fileUri = FileSystem.documentDirectory + fileName;
        
        await FileSystem.writeAsStringAsync(fileUri, data.code, {
          encoding: FileSystem.EncodingType.UTF8,
        });
        
        // Check if sharing is available
        const canShare = await Sharing.isAvailableAsync();
        
        if (canShare) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'text/plain',
            dialogTitle: `Save ${fileName} to use in MetaTrader`,
            UTI: 'public.plain-text',
          });
        } else {
          Alert.alert(
            'File Saved!',
            `${fileName} has been saved.\n\nTo use in MetaTrader:\n1. Transfer this file to your computer\n2. Place it in MetaTrader's MQL${platform === 'MT4' ? '4' : '5'}/Experts folder\n3. Compile and run`
          );
        }
      }
    } catch (error) {
      console.error('Download error:', error);
      Alert.alert('Download Error', 'Failed to download EA file. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const getWinRateColor = (rate: number) => {
    if (rate >= 0.9) return '#22c55e';
    if (rate >= 0.8) return '#84cc16';
    return '#eab308';
  };

  const filteredStrategies = selectedCategory === 'all' 
    ? strategies 
    : strategies.filter(s => s.category === selectedCategory);

  const categories = ['all', ...new Set(strategies.map(s => s.category))];

  // Strategy Detail View
  if (selectedStrategy) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.detailHeader}>
          <TouchableOpacity style={styles.backButton} onPress={() => setSelectedStrategy(null)}>
            <Ionicons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>
          <View style={styles.detailHeaderInfo}>
            <Text style={styles.detailTitle} numberOfLines={1}>{selectedStrategy.name}</Text>
            <View style={[styles.categoryBadge, { backgroundColor: categoryColors[selectedStrategy.category] + '30' }]}>
              <Text style={[styles.categoryText, { color: categoryColors[selectedStrategy.category] }]}>
                {selectedStrategy.category.replace('_', ' ').toUpperCase()}
              </Text>
            </View>
          </View>
        </View>

        <ScrollView style={styles.detailContent}>
          {/* Win Rate Banner */}
          <View style={styles.winRateBanner}>
            <View style={styles.winRateCircle}>
              <Text style={[styles.winRateValue, { color: getWinRateColor(selectedStrategy.win_rate) }]}>
                {(selectedStrategy.win_rate * 100).toFixed(0)}%
              </Text>
              <Text style={styles.winRateLabel}>Win Rate</Text>
            </View>
            <View style={styles.winRateInfo}>
              <View style={styles.infoBadge}>
                <Ionicons name="time-outline" size={14} color="#9ca3af" />
                <Text style={styles.infoText}>{selectedStrategy.timeframe}</Text>
              </View>
              <View style={[styles.infoBadge, { backgroundColor: selectedStrategy.risk_level === 'aggressive' ? 'rgba(239, 68, 68, 0.15)' : selectedStrategy.risk_level === 'moderate' ? 'rgba(234, 179, 8, 0.15)' : 'rgba(34, 197, 94, 0.15)' }]}>
                <Text style={[styles.infoText, { color: selectedStrategy.risk_level === 'aggressive' ? '#ef4444' : selectedStrategy.risk_level === 'moderate' ? '#eab308' : '#22c55e' }]}>
                  {selectedStrategy.risk_level.toUpperCase()}
                </Text>
              </View>
            </View>
          </View>

          {/* Description */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.description}>{selectedStrategy.description}</Text>
          </View>

          {/* Instruments */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Compatible Instruments</Text>
            <View style={styles.tagContainer}>
              {selectedStrategy.instruments.map((inst, idx) => (
                <View key={idx} style={styles.tag}>
                  <Text style={styles.tagText}>{inst}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Indicators */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Indicators Used</Text>
            <View style={styles.tagContainer}>
              {selectedStrategy.indicators.map((ind, idx) => (
                <View key={idx} style={[styles.tag, styles.indicatorTag]}>
                  <Ionicons name="pulse" size={12} color="#6366f1" />
                  <Text style={[styles.tagText, { color: '#6366f1' }]}>{ind}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Entry Rules */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Entry Rules</Text>
            {selectedStrategy.entry_rules.map((rule, idx) => (
              <View key={idx} style={styles.ruleItem}>
                <View style={styles.ruleBullet}>
                  <Text style={styles.ruleNumber}>{idx + 1}</Text>
                </View>
                <Text style={styles.ruleText}>{rule}</Text>
              </View>
            ))}
          </View>

          {/* Exit Rules */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Exit Rules</Text>
            {selectedStrategy.exit_rules.map((rule, idx) => (
              <View key={idx} style={styles.ruleItem}>
                <Ionicons name="exit-outline" size={16} color="#22c55e" />
                <Text style={styles.ruleText}>{rule}</Text>
              </View>
            ))}
          </View>

          {/* Risk Management */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Risk Management</Text>
            <View style={styles.riskGrid}>
              <View style={styles.riskItem}>
                <Text style={styles.riskLabel}>Stop Loss</Text>
                <Text style={styles.riskValue}>{selectedStrategy.risk_management.stop_loss_method}</Text>
              </View>
              <View style={styles.riskItem}>
                <Text style={styles.riskLabel}>Take Profit</Text>
                <Text style={styles.riskValue}>{selectedStrategy.risk_management.take_profit_ratio}</Text>
              </View>
              <View style={styles.riskItem}>
                <Text style={styles.riskLabel}>Risk Per Trade</Text>
                <Text style={styles.riskValue}>{selectedStrategy.risk_management.max_risk_per_trade}</Text>
              </View>
              <View style={styles.riskItem}>
                <Text style={styles.riskLabel}>Position Sizing</Text>
                <Text style={styles.riskValue}>{selectedStrategy.risk_management.position_sizing}</Text>
              </View>
            </View>
          </View>

          {/* Download Section */}
          <View style={styles.downloadSection}>
            <Text style={styles.sectionTitle}>Download EA File</Text>
            <Text style={styles.downloadInfo}>
              Download the ready-to-use Expert Advisor file. Simply save and upload to your MetaTrader platform.
            </Text>
            
            {/* Platform Selection */}
            <View style={styles.platformSelector}>
              <TouchableOpacity
                style={[styles.platformButton, selectedPlatform === 'MT4' && styles.platformButtonActive]}
                onPress={() => setSelectedPlatform('MT4')}
              >
                <Ionicons name="desktop-outline" size={20} color={selectedPlatform === 'MT4' ? '#ffffff' : '#9ca3af'} />
                <Text style={[styles.platformText, selectedPlatform === 'MT4' && styles.platformTextActive]}>
                  MetaTrader 4
                </Text>
                <Text style={[styles.platformExt, selectedPlatform === 'MT4' && styles.platformExtActive]}>
                  .mq4
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.platformButton, selectedPlatform === 'MT5' && styles.platformButtonActive]}
                onPress={() => setSelectedPlatform('MT5')}
              >
                <Ionicons name="desktop-outline" size={20} color={selectedPlatform === 'MT5' ? '#ffffff' : '#9ca3af'} />
                <Text style={[styles.platformText, selectedPlatform === 'MT5' && styles.platformTextActive]}>
                  MetaTrader 5
                </Text>
                <Text style={[styles.platformExt, selectedPlatform === 'MT5' && styles.platformExtActive]}>
                  .mq5
                </Text>
              </TouchableOpacity>
            </View>

            {/* Download Button */}
            <TouchableOpacity
              style={[styles.downloadButton, downloading && styles.downloadButtonDisabled]}
              onPress={() => downloadEAFile(selectedStrategy.id, selectedPlatform)}
              disabled={downloading}
            >
              {downloading ? (
                <View style={styles.downloadingContent}>
                  <LoadingSpinner />
                  <Text style={styles.downloadButtonText}>Preparing Download...</Text>
                </View>
              ) : (
                <>
                  <Ionicons name="download" size={24} color="#ffffff" />
                  <View style={styles.downloadButtonContent}>
                    <Text style={styles.downloadButtonText}>
                      Download {selectedPlatform} EA File
                    </Text>
                    <Text style={styles.downloadButtonSubtext}>
                      {selectedStrategy.id.replace(/-/g, '_')}_{selectedPlatform}.{selectedPlatform === 'MT4' ? 'mq4' : 'mq5'}
                    </Text>
                  </View>
                </>
              )}
            </TouchableOpacity>

            {/* Instructions */}
            <View style={styles.instructionsBox}>
              <View style={styles.instructionHeader}>
                <Ionicons name="information-circle" size={20} color="#6366f1" />
                <Text style={styles.instructionTitle}>How to Install</Text>
              </View>
              <View style={styles.instructionStep}>
                <Text style={styles.stepNumber}>1</Text>
                <Text style={styles.stepText}>Download the .{selectedPlatform === 'MT4' ? 'mq4' : 'mq5'} file</Text>
              </View>
              <View style={styles.instructionStep}>
                <Text style={styles.stepNumber}>2</Text>
                <Text style={styles.stepText}>Open MetaTrader {selectedPlatform === 'MT4' ? '4' : '5'} → File → Open Data Folder</Text>
              </View>
              <View style={styles.instructionStep}>
                <Text style={styles.stepNumber}>3</Text>
                <Text style={styles.stepText}>Navigate to MQL{selectedPlatform === 'MT4' ? '4' : '5'}/Experts folder</Text>
              </View>
              <View style={styles.instructionStep}>
                <Text style={styles.stepNumber}>4</Text>
                <Text style={styles.stepText}>Paste the downloaded file</Text>
              </View>
              <View style={styles.instructionStep}>
                <Text style={styles.stepNumber}>5</Text>
                <Text style={styles.stepText}>In MetaTrader: View → Navigator → Right-click Experts → Refresh</Text>
              </View>
              <View style={styles.instructionStep}>
                <Text style={styles.stepNumber}>6</Text>
                <Text style={styles.stepText}>Double-click the EA to compile and attach to a chart</Text>
              </View>
            </View>
          </View>

          <View style={styles.spacer} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Main List View
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Pro EA Bots</Text>
          <Text style={styles.subtitle}>Ready-to-Download Expert Advisors</Text>
        </View>
        <View style={styles.statBadge}>
          <Ionicons name="download-outline" size={16} color="#22c55e" />
          <Text style={styles.statLabel}>Direct Download</Text>
        </View>
      </View>

      {/* Info Banner */}
      <View style={styles.infoBanner}>
        <Ionicons name="rocket" size={20} color="#6366f1" />
        <Text style={styles.infoBannerText}>
          Download institutional-grade EAs in .mq4/.mq5 format. Just save and upload to MetaTrader!
        </Text>
      </View>

      {/* Category Filter */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false} 
        style={styles.filterContainer}
        contentContainerStyle={styles.filterContent}
      >
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[
              styles.filterButton,
              selectedCategory === cat && styles.filterButtonActive,
            ]}
            onPress={() => setSelectedCategory(cat)}
          >
            {cat !== 'all' && (
              <Ionicons
                name={categoryIcons[cat] as any || 'apps'}
                size={16}
                color={selectedCategory === cat ? '#ffffff' : categoryColors[cat] || '#9ca3af'}
              />
            )}
            <Text
              style={[
                styles.filterText,
                selectedCategory === cat && styles.filterTextActive,
              ]}
            >
              {cat === 'all' ? 'All' : cat.replace('_', ' ').toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Strategy List */}
      {loading ? (
        <LoadingSpinner message="Loading professional strategies..." />
      ) : (
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {filteredStrategies.map((strategy) => (
            <TouchableOpacity
              key={strategy.id}
              style={styles.strategyCard}
              onPress={() => setSelectedStrategy(strategy)}
            >
              <View style={styles.cardHeader}>
                <View style={[styles.cardIcon, { backgroundColor: categoryColors[strategy.category] + '20' }]}>
                  <Ionicons
                    name={categoryIcons[strategy.category] as any || 'apps'}
                    size={24}
                    color={categoryColors[strategy.category]}
                  />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{strategy.name}</Text>
                  <View style={styles.cardBadges}>
                    <View style={[styles.winRateBadge, { backgroundColor: getWinRateColor(strategy.win_rate) + '20' }]}>
                      <Text style={[styles.winRateBadgeText, { color: getWinRateColor(strategy.win_rate) }]}>
                        {(strategy.win_rate * 100).toFixed(0)}% Win
                      </Text>
                    </View>
                    <Text style={styles.timeframeBadge}>{strategy.timeframe}</Text>
                  </View>
                </View>
                <View style={styles.downloadIcon}>
                  <Ionicons name="download-outline" size={20} color="#22c55e" />
                </View>
              </View>
              
              <Text style={styles.cardDescription} numberOfLines={2}>
                {strategy.description}
              </Text>
              
              <View style={styles.cardFooter}>
                <View style={styles.instrumentsPreview}>
                  {strategy.instruments.slice(0, 3).map((inst, idx) => (
                    <Text key={idx} style={styles.instrumentText}>{inst}</Text>
                  ))}
                  {strategy.instruments.length > 3 && (
                    <Text style={styles.moreText}>+{strategy.instruments.length - 3}</Text>
                  )}
                </View>
                <View style={styles.fileFormats}>
                  <View style={styles.formatBadge}>
                    <Text style={styles.formatText}>.mq4</Text>
                  </View>
                  <View style={styles.formatBadge}>
                    <Text style={styles.formatText}>.mq5</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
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
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: 13,
    color: '#22c55e',
    marginTop: 2,
    fontWeight: '600',
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  statLabel: {
    fontSize: 11,
    color: '#22c55e',
    fontWeight: '600',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
    gap: 10,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#a5b4fc',
    lineHeight: 18,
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
    paddingHorizontal: 14,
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
    fontSize: 12,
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
  strategyCard: {
    backgroundColor: '#1e1e2e',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2e2e4e',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 6,
  },
  cardBadges: {
    flexDirection: 'row',
    gap: 8,
  },
  winRateBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  winRateBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  timeframeBadge: {
    fontSize: 11,
    color: '#9ca3af',
    fontWeight: '600',
  },
  downloadIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardDescription: {
    fontSize: 13,
    color: '#9ca3af',
    lineHeight: 18,
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#2e2e4e',
    paddingTop: 12,
  },
  instrumentsPreview: {
    flexDirection: 'row',
    gap: 6,
    flex: 1,
  },
  instrumentText: {
    fontSize: 10,
    color: '#6b7280',
    backgroundColor: '#0d0d1a',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  moreText: {
    fontSize: 10,
    color: '#6366f1',
    fontWeight: '600',
  },
  fileFormats: {
    flexDirection: 'row',
    gap: 6,
  },
  formatBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  formatText: {
    fontSize: 10,
    color: '#22c55e',
    fontWeight: '700',
  },
  // Detail View Styles
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2e2e4e',
  },
  backButton: {
    padding: 8,
  },
  detailHeaderInfo: {
    flex: 1,
    marginLeft: 8,
  },
  detailTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 6,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '700',
  },
  detailContent: {
    flex: 1,
    padding: 20,
  },
  winRateBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e2e',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  winRateCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#0d0d1a',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 20,
  },
  winRateValue: {
    fontSize: 28,
    fontWeight: '800',
  },
  winRateLabel: {
    fontSize: 10,
    color: '#6b7280',
  },
  winRateInfo: {
    flex: 1,
    gap: 8,
  },
  infoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
    gap: 6,
  },
  infoText: {
    fontSize: 12,
    color: '#d1d5db',
    fontWeight: '600',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    color: '#9ca3af',
    lineHeight: 22,
  },
  tagContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    backgroundColor: '#1e1e2e',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  indicatorTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
  },
  tagText: {
    fontSize: 12,
    color: '#d1d5db',
    fontWeight: '500',
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 12,
  },
  ruleBullet: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#6366f1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ruleNumber: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  ruleText: {
    flex: 1,
    fontSize: 13,
    color: '#d1d5db',
    lineHeight: 20,
  },
  riskGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  riskItem: {
    width: '47%',
    backgroundColor: '#1e1e2e',
    borderRadius: 12,
    padding: 12,
  },
  riskLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginBottom: 4,
  },
  riskValue: {
    fontSize: 13,
    color: '#ffffff',
    fontWeight: '600',
  },
  downloadSection: {
    backgroundColor: '#1e1e2e',
    borderRadius: 16,
    padding: 20,
    marginTop: 8,
  },
  downloadInfo: {
    fontSize: 13,
    color: '#9ca3af',
    lineHeight: 20,
    marginBottom: 16,
  },
  platformSelector: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  platformButton: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: '#0d0d1a',
    borderWidth: 2,
    borderColor: '#2e2e4e',
    gap: 6,
  },
  platformButtonActive: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  platformText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#9ca3af',
  },
  platformTextActive: {
    color: '#ffffff',
  },
  platformExt: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  platformExtActive: {
    color: '#c7d2fe',
  },
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#22c55e',
    padding: 18,
    borderRadius: 14,
    gap: 12,
  },
  downloadButtonDisabled: {
    backgroundColor: '#166534',
  },
  downloadingContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  downloadButtonContent: {
    alignItems: 'flex-start',
  },
  downloadButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  downloadButtonSubtext: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
  },
  instructionsBox: {
    backgroundColor: '#0d0d1a',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  instructionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  instructionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
  instructionStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 10,
  },
  stepNumber: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#6366f1',
    textAlign: 'center',
    lineHeight: 20,
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  stepText: {
    flex: 1,
    fontSize: 12,
    color: '#9ca3af',
    lineHeight: 18,
  },
  spacer: {
    height: 40,
  },
});
