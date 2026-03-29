import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  TextInput,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';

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

interface AIFoundStrategy {
  id: string;
  strategy: any;
  ea_code: string;
  platform: string;
  filename: string;
}

const categoryColors: Record<string, string> = {
  institutional: '#6366f1',
  hedge_fund: '#22c55e',
  ai_driven: '#f59e0b',
  professional: '#3b82f6',
  crypto: '#8b5cf6',
  scalping: '#ec4899',
};

const categoryIcons: Record<string, string> = {
  institutional: 'business',
  hedge_fund: 'trending-up',
  ai_driven: 'hardware-chip',
  professional: 'analytics',
  crypto: 'logo-bitcoin',
  scalping: 'flash',
};

const searchSuggestions = [
  'High win rate scalping strategy',
  'Smart Money Concepts ICT strategy',
  'Prop firm challenge strategy',
  'Gold XAU/USD trading strategy',
  'Bitcoin breakout strategy',
  'Supply and demand trading',
  'London session breakout',
  'Asian session range strategy',
];

export default function ProEAScreen() {
  const [strategies, setStrategies] = useState<PrebuiltStrategy[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStrategy, setSelectedStrategy] = useState<PrebuiltStrategy | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<'MT4' | 'MT5'>('MT5');
  const [downloading, setDownloading] = useState(false);

  // AI Strategy Finder state
  const [showFinder, setShowFinder] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMarket, setSearchMarket] = useState('forex');
  const [searchRisk, setSearchRisk] = useState('moderate');
  const [finderPlatform, setFinderPlatform] = useState<'MT4' | 'MT5'>('MT5');
  const [searching, setSearching] = useState(false);
  const [foundStrategy, setFoundStrategy] = useState<AIFoundStrategy | null>(null);

  useEffect(() => {
    fetchStrategies();
  }, []);

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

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

  const downloadCode = async (code: string, fileName: string, platform: string) => {
    triggerHaptic();
    try {
      if (Platform.OS === 'web') {
        const blob = new Blob([code], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        Alert.alert('Download Complete!', `${fileName} saved.\n\nTo use:\n1. Open MetaTrader ${platform === 'MT4' ? '4' : '5'}\n2. File → Open Data Folder\n3. Copy to MQL${platform === 'MT4' ? '4' : '5'}/Experts\n4. Restart MT & compile`);
      } else {
        const fileUri = FileSystem.documentDirectory + fileName;
        await FileSystem.writeAsStringAsync(fileUri, code, { encoding: FileSystem.EncodingType.UTF8 });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'text/plain',
            dialogTitle: `Save ${fileName}`,
            UTI: 'public.plain-text',
          });
        } else {
          Alert.alert('File Saved!', `${fileName} saved to device.`);
        }
      }
    } catch (error) {
      console.error('Download error:', error);
      Alert.alert('Error', 'Failed to download file');
    }
  };

  const downloadEAFile = async (strategyId: string, platform: 'MT4' | 'MT5') => {
    setDownloading(true);
    try {
      const response = await fetch(`${API_BASE}/api/prebuilt-ea/${strategyId}/${platform}`);
      const data = await response.json();
      const fileExtension = platform === 'MT4' ? 'mq4' : 'mq5';
      const fileName = `${strategyId.replace(/-/g, '_')}_${platform}.${fileExtension}`;
      await downloadCode(data.code, fileName, platform);
    } catch (error) {
      console.error('Download error:', error);
      Alert.alert('Download Error', 'Failed to download EA file.');
    } finally {
      setDownloading(false);
    }
  };

  const handleAISearch = async () => {
    if (!searchQuery.trim()) {
      Alert.alert('Enter a Query', 'Describe what kind of strategy you want to find.');
      return;
    }
    triggerHaptic();
    setSearching(true);
    setFoundStrategy(null);
    try {
      const response = await fetch(`${API_BASE}/api/ai-strategy-finder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          search_query: searchQuery,
          market_type: searchMarket,
          platform: finderPlatform,
          risk_level: searchRisk,
          ai_model: 'openai',
        }),
      });
      const data = await response.json();
      setFoundStrategy(data);
    } catch (error) {
      console.error('AI search error:', error);
      Alert.alert('Error', 'Failed to find strategy. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  const downloadFoundStrategy = async () => {
    if (!foundStrategy) return;
    setDownloading(true);
    try {
      await downloadCode(foundStrategy.ea_code, foundStrategy.filename, foundStrategy.platform);
    } catch (error) {
      Alert.alert('Error', 'Failed to download');
    } finally {
      setDownloading(false);
    }
  };

  const getWinRateColor = (rate: number) => {
    if (rate >= 0.9) return '#22c55e';
    if (rate >= 0.8) return '#84cc16';
    if (rate >= 0.7) return '#eab308';
    return '#ef4444';
  };

  const filteredStrategies = selectedCategory === 'all'
    ? strategies
    : strategies.filter(s => s.category === selectedCategory);

  const categories = ['all', ...new Set(strategies.map(s => s.category))];

  // ===== FOUND STRATEGY VIEW =====
  if (foundStrategy) {
    const fs = foundStrategy.strategy;
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.detailHeader}>
          <TouchableOpacity style={styles.backButton} onPress={() => setFoundStrategy(null)}>
            <Ionicons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>
          <View style={styles.detailHeaderInfo}>
            <Text style={styles.detailTitle} numberOfLines={1}>{fs.name || 'AI Found Strategy'}</Text>
            <View style={styles.aiFoundBadge}>
              <Ionicons name="search" size={12} color="#f59e0b" />
              <Text style={styles.aiFoundBadgeText}>AI Found</Text>
            </View>
          </View>
        </View>

        <ScrollView style={styles.detailContent}>
          <View style={styles.winRateBanner}>
            <View style={styles.winRateCircle}>
              <Text style={[styles.winRateValue, { color: getWinRateColor(fs.win_rate || 0.7) }]}>
                {((fs.win_rate || 0.7) * 100).toFixed(0)}%
              </Text>
              <Text style={styles.winRateLabel}>Win Rate</Text>
            </View>
            <View style={styles.winRateInfo}>
              <View style={styles.infoBadge}>
                <Ionicons name="time-outline" size={14} color="#9ca3af" />
                <Text style={styles.infoText}>{fs.timeframe || 'H1'}</Text>
              </View>
              <View style={[styles.infoBadge, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                <Text style={[styles.infoText, { color: '#f59e0b' }]}>{(fs.category || 'professional').toUpperCase()}</Text>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.description}>{fs.description || 'AI-generated trading strategy'}</Text>
          </View>

          {fs.instruments && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Instruments</Text>
              <View style={styles.tagContainer}>
                {fs.instruments.map((inst: string, idx: number) => (
                  <View key={idx} style={styles.tag}><Text style={styles.tagText}>{inst}</Text></View>
                ))}
              </View>
            </View>
          )}

          {fs.indicators && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Indicators</Text>
              <View style={styles.tagContainer}>
                {fs.indicators.map((ind: string, idx: number) => (
                  <View key={idx} style={[styles.tag, styles.indicatorTag]}>
                    <Ionicons name="pulse" size={12} color="#6366f1" />
                    <Text style={[styles.tagText, { color: '#6366f1' }]}>{ind}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {fs.entry_rules && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Entry Rules</Text>
              {fs.entry_rules.map((rule: string, idx: number) => (
                <View key={idx} style={styles.ruleItem}>
                  <View style={styles.ruleBullet}><Text style={styles.ruleNumber}>{idx + 1}</Text></View>
                  <Text style={styles.ruleText}>{rule}</Text>
                </View>
              ))}
            </View>
          )}

          {fs.exit_rules && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Exit Rules</Text>
              {fs.exit_rules.map((rule: string, idx: number) => (
                <View key={idx} style={styles.ruleItem}>
                  <Ionicons name="exit-outline" size={16} color="#22c55e" />
                  <Text style={styles.ruleText}>{rule}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Download Button */}
          <View style={styles.downloadSection}>
            <TouchableOpacity
              style={[styles.downloadMainButton, downloading && { opacity: 0.6 }]}
              onPress={downloadFoundStrategy}
              disabled={downloading}
            >
              {downloading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="download" size={22} color="#ffffff" />
                  <Text style={styles.downloadMainText}>
                    Download {foundStrategy.platform} EA File (.{foundStrategy.platform === 'MT4' ? 'mq4' : 'mq5'})
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ===== STRATEGY DETAIL VIEW =====
  if (selectedStrategy) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.detailHeader}>
          <TouchableOpacity style={styles.backButton} onPress={() => setSelectedStrategy(null)}>
            <Ionicons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>
          <View style={styles.detailHeaderInfo}>
            <Text style={styles.detailTitle} numberOfLines={1}>{selectedStrategy.name}</Text>
            <View style={[styles.categoryBadge, { backgroundColor: (categoryColors[selectedStrategy.category] || '#6366f1') + '30' }]}>
              <Text style={[styles.categoryText, { color: categoryColors[selectedStrategy.category] || '#6366f1' }]}>
                {selectedStrategy.category.replace('_', ' ').toUpperCase()}
              </Text>
            </View>
          </View>
        </View>

        <ScrollView style={styles.detailContent}>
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
              <View style={[styles.infoBadge, { backgroundColor: selectedStrategy.risk_level === 'aggressive' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(34, 197, 94, 0.15)' }]}>
                <Text style={[styles.infoText, { color: selectedStrategy.risk_level === 'aggressive' ? '#ef4444' : '#22c55e' }]}>
                  {selectedStrategy.risk_level.toUpperCase()}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.description}>{selectedStrategy.description}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Instruments</Text>
            <View style={styles.tagContainer}>
              {selectedStrategy.instruments.map((inst, idx) => (
                <View key={idx} style={styles.tag}><Text style={styles.tagText}>{inst}</Text></View>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Indicators</Text>
            <View style={styles.tagContainer}>
              {selectedStrategy.indicators.map((ind, idx) => (
                <View key={idx} style={[styles.tag, styles.indicatorTag]}>
                  <Ionicons name="pulse" size={12} color="#6366f1" />
                  <Text style={[styles.tagText, { color: '#6366f1' }]}>{ind}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Entry Rules</Text>
            {selectedStrategy.entry_rules.map((rule, idx) => (
              <View key={idx} style={styles.ruleItem}>
                <View style={styles.ruleBullet}><Text style={styles.ruleNumber}>{idx + 1}</Text></View>
                <Text style={styles.ruleText}>{rule}</Text>
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Exit Rules</Text>
            {selectedStrategy.exit_rules.map((rule, idx) => (
              <View key={idx} style={styles.ruleItem}>
                <Ionicons name="exit-outline" size={16} color="#22c55e" />
                <Text style={styles.ruleText}>{rule}</Text>
              </View>
            ))}
          </View>

          {/* Download */}
          <View style={styles.downloadSection}>
            <Text style={styles.sectionTitle}>Download EA File</Text>
            <View style={styles.platformSelector}>
              {(['MT4', 'MT5'] as const).map(p => (
                <TouchableOpacity
                  key={p}
                  style={[styles.platformButton, selectedPlatform === p && styles.platformButtonActive]}
                  onPress={() => { setSelectedPlatform(p); triggerHaptic(); }}
                >
                  <Ionicons name="desktop-outline" size={18} color={selectedPlatform === p ? '#ffffff' : '#9ca3af'} />
                  <Text style={[styles.platformText, selectedPlatform === p && styles.platformTextActive]}>
                    {p === 'MT4' ? 'MetaTrader 4' : 'MetaTrader 5'}
                  </Text>
                  <Text style={styles.platformExt}>.{p === 'MT4' ? 'mq4' : 'mq5'}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={[styles.downloadMainButton, downloading && { opacity: 0.6 }]}
              onPress={() => downloadEAFile(selectedStrategy.id, selectedPlatform)}
              disabled={downloading}
            >
              {downloading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="download" size={22} color="#ffffff" />
                  <Text style={styles.downloadMainText}>Download {selectedPlatform} EA File</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ===== MAIN LIST VIEW =====
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Pro EAs</Text>
          <Text style={styles.subtitle}>Elite Trading Strategies</Text>
        </View>
        <TouchableOpacity
          style={styles.finderButton}
          onPress={() => { setShowFinder(true); triggerHaptic(); }}
        >
          <Ionicons name="search" size={20} color="#ffffff" />
          <Text style={styles.finderButtonText}>AI Finder</Text>
        </TouchableOpacity>
      </View>

      {/* Category Filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll} contentContainerStyle={styles.categoryContent}>
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[styles.categoryChip, selectedCategory === cat && styles.categoryChipActive]}
            onPress={() => { setSelectedCategory(cat); triggerHaptic(); }}
          >
            {cat !== 'all' && (
              <Ionicons name={(categoryIcons[cat] || 'analytics') as any} size={14}
                color={selectedCategory === cat ? '#ffffff' : categoryColors[cat] || '#9ca3af'} />
            )}
            <Text style={[styles.categoryChipText, selectedCategory === cat && styles.categoryChipTextActive]}>
              {cat === 'all' ? 'All' : cat.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Strategies List */}
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {loading ? (
          <LoadingSpinner message="Loading strategies..." />
        ) : filteredStrategies.length > 0 ? (
          filteredStrategies.map((strategy) => (
            <TouchableOpacity
              key={strategy.id}
              style={styles.strategyCard}
              onPress={() => { setSelectedStrategy(strategy); triggerHaptic(); }}
              activeOpacity={0.8}
            >
              <View style={styles.cardTop}>
                <View style={[styles.cardIcon, { backgroundColor: (categoryColors[strategy.category] || '#6366f1') + '20' }]}>
                  <Ionicons name={(categoryIcons[strategy.category] || 'analytics') as any} size={22}
                    color={categoryColors[strategy.category] || '#6366f1'} />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardName} numberOfLines={1}>{strategy.name}</Text>
                  <Text style={styles.cardDesc} numberOfLines={2}>{strategy.description}</Text>
                </View>
                <View style={styles.cardWinRate}>
                  <Text style={[styles.winRateNum, { color: getWinRateColor(strategy.win_rate) }]}>
                    {(strategy.win_rate * 100).toFixed(0)}%
                  </Text>
                  <Text style={styles.winRateSub}>win</Text>
                </View>
              </View>
              <View style={styles.cardTags}>
                <View style={styles.cardTag}><Text style={styles.cardTagText}>{strategy.timeframe}</Text></View>
                <View style={styles.cardTag}><Text style={styles.cardTagText}>{strategy.risk_level}</Text></View>
                {strategy.instruments.slice(0, 2).map((inst, i) => (
                  <View key={i} style={styles.cardTag}><Text style={styles.cardTagText}>{inst}</Text></View>
                ))}
                <View style={[styles.cardTag, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
                  <Ionicons name="download-outline" size={12} color="#22c55e" />
                  <Text style={[styles.cardTagText, { color: '#22c55e' }]}>MT4/MT5</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="search-outline" size={48} color="#6b7280" />
            <Text style={styles.emptyText}>No strategies in this category</Text>
          </View>
        )}
      </ScrollView>

      {/* AI Strategy Finder Modal */}
      <Modal visible={showFinder} transparent animationType="slide" onRequestClose={() => setShowFinder(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.finderModal}>
            <View style={styles.modalHandle} />
            <View style={styles.finderHeader}>
              <View>
                <Text style={styles.finderTitle}>AI Strategy Finder</Text>
                <Text style={styles.finderSubtitle}>Search for profitable strategies worldwide</Text>
              </View>
              <TouchableOpacity onPress={() => setShowFinder(false)}>
                <Ionicons name="close" size={24} color="#ffffff" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Search Input */}
              <TextInput
                style={styles.searchInput}
                placeholder="e.g., High win rate scalping strategy for gold..."
                placeholderTextColor="#6b7280"
                value={searchQuery}
                onChangeText={setSearchQuery}
                multiline
              />

              {/* Quick suggestions */}
              <Text style={styles.finderLabel}>Quick Suggestions</Text>
              <View style={styles.suggestionsWrap}>
                {searchSuggestions.map((s, i) => (
                  <TouchableOpacity key={i} style={styles.suggChip} onPress={() => { setSearchQuery(s); triggerHaptic(); }}>
                    <Text style={styles.suggChipText}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Market Type */}
              <Text style={styles.finderLabel}>Market</Text>
              <View style={styles.optionRow}>
                {['forex', 'crypto', 'indices', 'stocks'].map(m => (
                  <TouchableOpacity key={m} style={[styles.optionChip, searchMarket === m && styles.optionChipActive]}
                    onPress={() => { setSearchMarket(m); triggerHaptic(); }}>
                    <Text style={[styles.optionChipText, searchMarket === m && styles.optionChipTextActive]}>
                      {m.charAt(0).toUpperCase() + m.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Platform */}
              <Text style={styles.finderLabel}>Platform</Text>
              <View style={styles.optionRow}>
                {(['MT4', 'MT5'] as const).map(p => (
                  <TouchableOpacity key={p} style={[styles.optionChip, finderPlatform === p && styles.optionChipActive]}
                    onPress={() => { setFinderPlatform(p); triggerHaptic(); }}>
                    <Text style={[styles.optionChipText, finderPlatform === p && styles.optionChipTextActive]}>
                      MetaTrader {p === 'MT4' ? '4' : '5'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Risk */}
              <Text style={styles.finderLabel}>Risk Level</Text>
              <View style={styles.optionRow}>
                {['conservative', 'moderate', 'aggressive'].map(r => (
                  <TouchableOpacity key={r} style={[styles.optionChip, searchRisk === r && styles.optionChipActive]}
                    onPress={() => { setSearchRisk(r); triggerHaptic(); }}>
                    <Text style={[styles.optionChipText, searchRisk === r && styles.optionChipTextActive]}>
                      {r.charAt(0).toUpperCase() + r.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Search Button */}
              <TouchableOpacity
                style={[styles.searchButton, searching && { opacity: 0.7 }]}
                onPress={() => { handleAISearch(); setShowFinder(false); }}
                disabled={searching}
              >
                {searching ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <>
                    <Ionicons name="search" size={20} color="#ffffff" />
                    <Text style={styles.searchButtonText}>Find Strategy & Generate EA</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Searching overlay */}
      {searching && (
        <View style={styles.searchingOverlay}>
          <View style={styles.searchingBox}>
            <ActivityIndicator size="large" color="#6366f1" />
            <Text style={styles.searchingText}>AI Agent is searching...</Text>
            <Text style={styles.searchingSubtext}>Finding the best strategy and generating EA code</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0d0d1a' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8,
  },
  title: { fontSize: 28, fontWeight: '800', color: '#ffffff' },
  subtitle: { fontSize: 14, color: '#6366f1', marginTop: 2, fontWeight: '600' },
  finderButton: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#f59e0b', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12,
  },
  finderButtonText: { fontSize: 13, fontWeight: '700', color: '#ffffff' },
  categoryScroll: { maxHeight: 50, marginBottom: 8 },
  categoryContent: { paddingHorizontal: 20, gap: 8 },
  categoryChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10,
    backgroundColor: '#1e1e2e', borderWidth: 1, borderColor: '#2e2e4e',
  },
  categoryChipActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  categoryChipText: { fontSize: 12, color: '#9ca3af', fontWeight: '600' },
  categoryChipTextActive: { color: '#ffffff' },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 20, paddingTop: 8 },
  strategyCard: {
    backgroundColor: '#1e1e2e', borderRadius: 16, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: '#2e2e4e',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  cardIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 15, fontWeight: '700', color: '#ffffff' },
  cardDesc: { fontSize: 12, color: '#9ca3af', marginTop: 3, lineHeight: 17 },
  cardWinRate: { alignItems: 'center' },
  winRateNum: { fontSize: 22, fontWeight: '800' },
  winRateSub: { fontSize: 10, color: '#6b7280' },
  cardTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cardTag: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(99, 102, 241, 0.1)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6,
  },
  cardTagText: { fontSize: 11, color: '#818cf8', fontWeight: '600' },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 14, color: '#6b7280', marginTop: 12 },
  // Detail view styles
  detailHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1e1e2e',
  },
  backButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#1e1e2e', justifyContent: 'center', alignItems: 'center' },
  detailHeaderInfo: { flex: 1 },
  detailTitle: { fontSize: 18, fontWeight: '700', color: '#ffffff' },
  categoryBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start', marginTop: 4 },
  categoryText: { fontSize: 10, fontWeight: '700' },
  aiFoundBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    backgroundColor: 'rgba(245, 158, 11, 0.15)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 4,
  },
  aiFoundBadgeText: { fontSize: 10, fontWeight: '700', color: '#f59e0b' },
  detailContent: { flex: 1 },
  winRateBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 20, margin: 20,
    backgroundColor: '#1e1e2e', borderRadius: 16, padding: 20,
  },
  winRateCircle: { alignItems: 'center' },
  winRateValue: { fontSize: 36, fontWeight: '800' },
  winRateLabel: { fontSize: 12, color: '#6b7280' },
  winRateInfo: { flex: 1, gap: 8 },
  infoBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    backgroundColor: 'rgba(156, 163, 175, 0.1)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8,
  },
  infoText: { fontSize: 12, color: '#9ca3af', fontWeight: '600' },
  section: { paddingHorizontal: 20, marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#ffffff', marginBottom: 10 },
  description: { fontSize: 14, color: '#d1d5db', lineHeight: 22 },
  tagContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { backgroundColor: 'rgba(99, 102, 241, 0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  tagText: { fontSize: 12, color: '#818cf8', fontWeight: '600' },
  indicatorTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ruleItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  ruleBullet: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(99, 102, 241, 0.2)',
    justifyContent: 'center', alignItems: 'center',
  },
  ruleNumber: { fontSize: 11, fontWeight: '700', color: '#6366f1' },
  ruleText: { flex: 1, fontSize: 13, color: '#d1d5db', lineHeight: 20 },
  downloadSection: { padding: 20, paddingBottom: 40 },
  platformSelector: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  platformButton: {
    flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 12,
    backgroundColor: '#0d0d1a', borderWidth: 2, borderColor: '#2e2e4e', gap: 4,
  },
  platformButtonActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  platformText: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
  platformTextActive: { color: '#ffffff' },
  platformExt: { fontSize: 10, color: '#6b7280' },
  downloadMainButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: '#22c55e', padding: 18, borderRadius: 14,
  },
  downloadMainText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  // Finder Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  finderModal: { backgroundColor: '#1e1e2e', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '90%' },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#4b5563', alignSelf: 'center', marginBottom: 16 },
  finderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  finderTitle: { fontSize: 20, fontWeight: '700', color: '#ffffff' },
  finderSubtitle: { fontSize: 12, color: '#9ca3af', marginTop: 2 },
  searchInput: {
    backgroundColor: '#0d0d1a', borderRadius: 14, padding: 16, color: '#ffffff',
    fontSize: 14, minHeight: 50, borderWidth: 1, borderColor: '#2e2e4e', marginBottom: 16,
  },
  finderLabel: { fontSize: 13, color: '#9ca3af', fontWeight: '600', marginBottom: 10 },
  suggestionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  suggChip: {
    backgroundColor: '#0d0d1a', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1, borderColor: '#2e2e4e',
  },
  suggChipText: { fontSize: 12, color: '#d1d5db' },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  optionChip: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10,
    backgroundColor: '#0d0d1a', borderWidth: 1, borderColor: '#2e2e4e',
  },
  optionChipActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  optionChipText: { fontSize: 13, color: '#9ca3af', fontWeight: '600' },
  optionChipTextActive: { color: '#ffffff' },
  searchButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: '#f59e0b', padding: 18, borderRadius: 14, marginTop: 8, marginBottom: 20,
  },
  searchButtonText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  searchingOverlay: {
    ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center', alignItems: 'center',
  },
  searchingBox: { backgroundColor: '#1e1e2e', borderRadius: 20, padding: 30, alignItems: 'center', gap: 12, width: '80%' },
  searchingText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  searchingSubtext: { fontSize: 12, color: '#9ca3af', textAlign: 'center' },
});
