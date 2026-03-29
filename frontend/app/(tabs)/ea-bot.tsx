import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Platform,
  Alert,
  Modal,
  ActivityIndicator,
  Image,
  RefreshControl,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import { useAppStore } from '../../src/stores/appStore';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Signal {
  id: string;
  symbol: string;
  market_type: string;
  direction: string;
  entry_price: number;
  stop_loss: number;
  take_profit_1: number;
  take_profit_2: number;
  take_profit_3: number;
  confidence: number;
  risk_reward: string;
  timeframe: string;
  reasoning: string;
  indicators: string[];
  status: string;
}

const marketFilters = [
  { id: 'all', label: 'All Markets', icon: 'globe' },
  { id: 'forex', label: 'Forex', icon: 'cash' },
  { id: 'crypto', label: 'Crypto', icon: 'logo-bitcoin' },
  { id: 'indices', label: 'Indices', icon: 'bar-chart' },
  { id: 'stocks', label: 'Stocks', icon: 'trending-up' },
];

export default function AIAgentScreen() {
  const { preferredAIModel } = useAppStore();
  const [activeTab, setActiveTab] = useState<'signals' | 'camera' | 'autotrade'>('signals');
  const [signals, setSignals] = useState<Signal[]>([]);
  const [marketOverview, setMarketOverview] = useState('');
  const [agentConfidence, setAgentConfidence] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMarket, setSelectedMarket] = useState('all');
  const [selectedSignal, setSelectedSignal] = useState<Signal | null>(null);
  const [timeframe, setTimeframe] = useState('H1');

  // Camera state
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [chartDescription, setChartDescription] = useState('');
  const [chartSymbol, setChartSymbol] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  // Auto-trade state
  const [autoTradeLoading, setAutoTradeLoading] = useState(false);
  const [autoTradePlatform, setAutoTradePlatform] = useState<'MT4' | 'MT5'>('MT5');

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  // ===== SIGNAL GENERATION =====
  const generateSignals = async () => {
    triggerHaptic();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/ai-signals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          market_type: selectedMarket,
          timeframe,
          risk_level: 'moderate',
          ai_model: preferredAIModel,
        }),
      });
      const data = await res.json();
      setSignals(data.signals || []);
      setMarketOverview(data.market_overview || '');
      setAgentConfidence(data.agent_confidence || 85);
    } catch (error) {
      console.error('Signal error:', error);
      Alert.alert('Error', 'Failed to generate signals');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // ===== CAMERA / CHART ANALYSIS =====
  const pickImage = async () => {
    triggerHaptic();
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission needed'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled && result.assets[0]) setCapturedImage(result.assets[0].uri);
  };

  const takePhoto = async () => {
    triggerHaptic();
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission needed'); return; }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!result.canceled && result.assets[0]) setCapturedImage(result.assets[0].uri);
  };

  const analyzeChart = async () => {
    if (!chartDescription.trim()) {
      Alert.alert('Describe the Chart', 'Tell the AI what you see: candle patterns, support/resistance, indicators, etc.');
      return;
    }
    triggerHaptic();
    setAnalyzing(true);
    setAnalysisResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/ai-chart-analysis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: chartDescription,
          symbol: chartSymbol || undefined,
          timeframe: timeframe || undefined,
          ai_model: preferredAIModel,
        }),
      });
      const data = await res.json();
      setAnalysisResult(data.analysis || data);
    } catch (error) {
      Alert.alert('Error', 'Failed to analyze chart');
    } finally {
      setAnalyzing(false);
    }
  };

  // ===== AUTO-TRADE =====
  const downloadAutoTrader = async () => {
    triggerHaptic();
    setAutoTradeLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/generate-auto-trader`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform: autoTradePlatform, ai_model: preferredAIModel }),
      });
      const data = await res.json();
      const fileName = data.filename;
      if (Platform.OS === 'web') {
        const blob = new Blob([data.ea_code], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = fileName;
        document.body.appendChild(a); a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else {
        const fileUri = FileSystem.documentDirectory + fileName;
        await FileSystem.writeAsStringAsync(fileUri, data.ea_code, { encoding: FileSystem.EncodingType.UTF8 });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, { mimeType: 'text/plain', dialogTitle: `Save ${fileName}` });
        }
      }
      Alert.alert('Downloaded!', `${fileName} ready.\n\n${(data.instructions || []).join('\n')}`);
    } catch (error) {
      Alert.alert('Error', 'Failed to generate auto-trader');
    } finally {
      setAutoTradeLoading(false);
    }
  };

  const openTradingView = (signal: Signal) => {
    triggerHaptic();
    const tvSymbol = signal.symbol.replace('/', '');
    const url = `https://www.tradingview.com/chart/?symbol=${tvSymbol}`;
    Linking.openURL(url);
  };

  const getDirectionColor = (dir: string) => dir === 'BUY' ? '#22c55e' : '#ef4444';
  const getConfidenceColor = (c: number) => c >= 85 ? '#22c55e' : c >= 70 ? '#f59e0b' : '#ef4444';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.agentBadge}>
            <Ionicons name="flash" size={22} color="#f59e0b" />
          </View>
          <View>
            <Text style={styles.title}>AI Super Agent</Text>
            <Text style={styles.subtitle}>200+ IQ Trading Intelligence</Text>
          </View>
        </View>
        {agentConfidence > 0 && (
          <View style={[styles.confidenceBadge, { borderColor: getConfidenceColor(agentConfidence) }]}>
            <Text style={[styles.confidenceText, { color: getConfidenceColor(agentConfidence) }]}>
              {agentConfidence}%
            </Text>
            <Text style={styles.confidenceLabel}>IQ</Text>
          </View>
        )}
      </View>

      {/* Tab Selector */}
      <View style={styles.tabRow}>
        {[
          { id: 'signals', label: 'Signals', icon: 'pulse' },
          { id: 'camera', label: 'Camera', icon: 'camera' },
          { id: 'autotrade', label: 'Auto-Trade', icon: 'rocket' },
        ].map(tab => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tabButton, activeTab === tab.id && styles.tabButtonActive]}
            onPress={() => { setActiveTab(tab.id as any); triggerHaptic(); }}
          >
            <Ionicons name={tab.icon as any} size={18}
              color={activeTab === tab.id ? '#ffffff' : '#6b7280'} />
            <Text style={[styles.tabText, activeTab === tab.id && styles.tabTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ==================== SIGNALS TAB ==================== */}
      {activeTab === 'signals' && (
        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); generateSignals(); }} tintColor="#6366f1" />}
        >
          {/* Market Filter */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
            {marketFilters.map(f => (
              <TouchableOpacity key={f.id}
                style={[styles.filterChip, selectedMarket === f.id && styles.filterChipActive]}
                onPress={() => { setSelectedMarket(f.id); triggerHaptic(); }}>
                <Ionicons name={f.icon as any} size={14} color={selectedMarket === f.id ? '#fff' : '#9ca3af'} />
                <Text style={[styles.filterText, selectedMarket === f.id && styles.filterTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Timeframe selector */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tfRow}>
            {['M5', 'M15', 'M30', 'H1', 'H4', 'D1'].map(tf => (
              <TouchableOpacity key={tf}
                style={[styles.tfChip, timeframe === tf && styles.tfChipActive]}
                onPress={() => { setTimeframe(tf); triggerHaptic(); }}>
                <Text style={[styles.tfText, timeframe === tf && styles.tfTextActive]}>{tf}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Generate Button */}
          <TouchableOpacity
            style={[styles.generateBtn, loading && { opacity: 0.7 }]}
            onPress={generateSignals}
            disabled={loading}
          >
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#ffffff" />
                <Text style={styles.generateText}>Agent Scanning Markets...</Text>
              </View>
            ) : (
              <>
                <Ionicons name="flash" size={20} color="#ffffff" />
                <Text style={styles.generateText}>Generate Trading Signals</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Market Overview */}
          {marketOverview ? (
            <View style={styles.overviewCard}>
              <Ionicons name="eye" size={16} color="#6366f1" />
              <Text style={styles.overviewText}>{marketOverview}</Text>
            </View>
          ) : null}

          {/* Signals List */}
          {signals.length > 0 ? (
            signals.map((signal) => (
              <TouchableOpacity
                key={signal.id}
                style={styles.signalCard}
                onPress={() => { setSelectedSignal(signal); triggerHaptic(); }}
                activeOpacity={0.85}
              >
                <View style={styles.signalTop}>
                  <View style={styles.signalSymbol}>
                    <Text style={styles.symbolText}>{signal.symbol}</Text>
                    <View style={[styles.dirBadge, { backgroundColor: getDirectionColor(signal.direction) + '20' }]}>
                      <Ionicons name={signal.direction === 'BUY' ? 'arrow-up' : 'arrow-down'} size={14} color={getDirectionColor(signal.direction)} />
                      <Text style={[styles.dirText, { color: getDirectionColor(signal.direction) }]}>{signal.direction}</Text>
                    </View>
                  </View>
                  <View style={styles.signalMeta}>
                    <Text style={[styles.confValue, { color: getConfidenceColor(signal.confidence) }]}>{signal.confidence}%</Text>
                    <Text style={styles.confLabel}>confidence</Text>
                  </View>
                </View>

                {/* Price levels */}
                <View style={styles.priceGrid}>
                  <View style={styles.priceItem}>
                    <Text style={styles.priceLabel}>Entry</Text>
                    <Text style={styles.priceValue}>{signal.entry_price}</Text>
                  </View>
                  <View style={styles.priceItem}>
                    <Text style={[styles.priceLabel, { color: '#ef4444' }]}>SL</Text>
                    <Text style={[styles.priceValue, { color: '#ef4444' }]}>{signal.stop_loss}</Text>
                  </View>
                  <View style={styles.priceItem}>
                    <Text style={[styles.priceLabel, { color: '#22c55e' }]}>TP1</Text>
                    <Text style={[styles.priceValue, { color: '#22c55e' }]}>{signal.take_profit_1}</Text>
                  </View>
                  <View style={styles.priceItem}>
                    <Text style={[styles.priceLabel, { color: '#22c55e' }]}>TP2</Text>
                    <Text style={[styles.priceValue, { color: '#22c55e' }]}>{signal.take_profit_2}</Text>
                  </View>
                </View>

                <View style={styles.signalFooter}>
                  <View style={styles.rrBadge}><Text style={styles.rrText}>R:R {signal.risk_reward}</Text></View>
                  <Text style={styles.signalTf}>{signal.timeframe}</Text>
                  <Text style={styles.signalType}>{signal.market_type}</Text>
                </View>
              </TouchableOpacity>
            ))
          ) : !loading ? (
            <View style={styles.emptyState}>
              <Ionicons name="flash-outline" size={64} color="#f59e0b" />
              <Text style={styles.emptyTitle}>Ready to Scan</Text>
              <Text style={styles.emptyText}>Tap "Generate Trading Signals" to activate the AI Super Agent</Text>
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* ==================== CAMERA TAB ==================== */}
      {activeTab === 'camera' && (
        <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
          <View style={styles.cameraHeader}>
            <Ionicons name="camera" size={28} color="#6366f1" />
            <Text style={styles.cameraTitle}>Chart Analysis</Text>
            <Text style={styles.cameraSubtitle}>Capture your trading screen and get AI analysis</Text>
          </View>

          {/* Camera buttons */}
          <View style={styles.cameraButtons}>
            <TouchableOpacity style={styles.camBtn} onPress={takePhoto}>
              <Ionicons name="camera" size={24} color="#ffffff" />
              <Text style={styles.camBtnText}>Take Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.camBtn, { backgroundColor: '#6366f1' }]} onPress={pickImage}>
              <Ionicons name="images" size={24} color="#ffffff" />
              <Text style={styles.camBtnText}>Gallery</Text>
            </TouchableOpacity>
          </View>

          {/* Captured Image */}
          {capturedImage && (
            <View style={styles.imagePreview}>
              <Image source={{ uri: capturedImage }} style={styles.previewImage} />
              <TouchableOpacity style={styles.removeImage} onPress={() => setCapturedImage(null)}>
                <Ionicons name="close-circle" size={28} color="#ef4444" />
              </TouchableOpacity>
            </View>
          )}

          {/* Symbol input */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Symbol (optional)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g., EUR/USD, BTC/USD, XAUUSD"
              placeholderTextColor="#6b7280"
              value={chartSymbol}
              onChangeText={setChartSymbol}
            />
          </View>

          {/* Description input */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Describe what you see on the chart *</Text>
            <TextInput
              style={[styles.textInput, styles.textArea]}
              placeholder="e.g., I see a bearish engulfing candle at resistance 1.0950, RSI showing overbought at 78, price rejected from the upper Bollinger Band..."
              placeholderTextColor="#6b7280"
              value={chartDescription}
              onChangeText={setChartDescription}
              multiline
              numberOfLines={5}
            />
          </View>

          {/* Analyze Button */}
          <TouchableOpacity
            style={[styles.analyzeBtn, analyzing && { opacity: 0.7 }]}
            onPress={analyzeChart}
            disabled={analyzing}
          >
            {analyzing ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#ffffff" />
                <Text style={styles.analyzeBtnText}>AI Analyzing Chart...</Text>
              </View>
            ) : (
              <>
                <Ionicons name="sparkles" size={20} color="#ffffff" />
                <Text style={styles.analyzeBtnText}>Analyze Chart</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Analysis Result */}
          {analysisResult && (
            <View style={styles.analysisCard}>
              <View style={styles.analysisHeader}>
                <Ionicons name="checkmark-circle" size={22} color="#22c55e" />
                <Text style={styles.analysisTitle}>AI Analysis Complete</Text>
              </View>

              {analysisResult.pattern_detected && (
                <View style={styles.analysisBadge}>
                  <Text style={styles.analysisBadgeText}>{analysisResult.pattern_detected}</Text>
                </View>
              )}

              {analysisResult.trend && (
                <View style={styles.trendRow}>
                  <Text style={styles.trendLabel}>Trend:</Text>
                  <Text style={[styles.trendValue, {
                    color: analysisResult.trend === 'bullish' ? '#22c55e' : analysisResult.trend === 'bearish' ? '#ef4444' : '#f59e0b'
                  }]}>{analysisResult.trend.toUpperCase()}</Text>
                </View>
              )}

              {analysisResult.signal && analysisResult.signal.direction !== 'HOLD' && (
                <View style={styles.signalBox}>
                  <View style={[styles.dirBadge, { backgroundColor: getDirectionColor(analysisResult.signal.direction) + '20', alignSelf: 'flex-start', marginBottom: 12 }]}>
                    <Ionicons name={analysisResult.signal.direction === 'BUY' ? 'arrow-up' : 'arrow-down'} size={16} color={getDirectionColor(analysisResult.signal.direction)} />
                    <Text style={[styles.dirText, { color: getDirectionColor(analysisResult.signal.direction), fontSize: 16, fontWeight: '800' }]}>{analysisResult.signal.direction}</Text>
                  </View>

                  <View style={styles.priceGrid}>
                    <View style={styles.priceItem}>
                      <Text style={styles.priceLabel}>Entry</Text>
                      <Text style={styles.priceValue}>{analysisResult.signal.entry_price}</Text>
                    </View>
                    <View style={styles.priceItem}>
                      <Text style={[styles.priceLabel, { color: '#ef4444' }]}>SL</Text>
                      <Text style={[styles.priceValue, { color: '#ef4444' }]}>{analysisResult.signal.stop_loss}</Text>
                    </View>
                    <View style={styles.priceItem}>
                      <Text style={[styles.priceLabel, { color: '#22c55e' }]}>TP1</Text>
                      <Text style={[styles.priceValue, { color: '#22c55e' }]}>{analysisResult.signal.take_profit_1}</Text>
                    </View>
                    <View style={styles.priceItem}>
                      <Text style={[styles.priceLabel, { color: '#22c55e' }]}>TP2</Text>
                      <Text style={[styles.priceValue, { color: '#22c55e' }]}>{analysisResult.signal.take_profit_2}</Text>
                    </View>
                  </View>

                  <View style={styles.signalFooter}>
                    <View style={styles.rrBadge}><Text style={styles.rrText}>R:R {analysisResult.signal.risk_reward}</Text></View>
                    <Text style={[styles.confValue, { color: getConfidenceColor(analysisResult.signal.confidence) }]}>
                      {analysisResult.signal.confidence}% conf
                    </Text>
                  </View>
                </View>
              )}

              {analysisResult.reasoning && (
                <View style={styles.reasoningBox}>
                  <Text style={styles.reasoningLabel}>AI Reasoning:</Text>
                  <Text style={styles.reasoningText}>{analysisResult.reasoning}</Text>
                </View>
              )}

              {analysisResult.additional_notes && (
                <View style={styles.notesBox}>
                  <Ionicons name="warning" size={14} color="#f59e0b" />
                  <Text style={styles.notesText}>{analysisResult.additional_notes}</Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* ==================== AUTO-TRADE TAB ==================== */}
      {activeTab === 'autotrade' && (
        <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
          <View style={styles.autoHeader}>
            <View style={styles.autoIcon}>
              <Ionicons name="rocket" size={32} color="#6366f1" />
            </View>
            <Text style={styles.autoTitle}>AI Auto-Trader</Text>
            <Text style={styles.autoSubtitle}>Download an Expert Advisor that automatically executes trades based on AI signals</Text>
          </View>

          {/* Platform selector */}
          <Text style={styles.sectionLabel}>Select Platform</Text>
          <View style={styles.platformRow}>
            {(['MT4', 'MT5'] as const).map(p => (
              <TouchableOpacity
                key={p}
                style={[styles.platformCard, autoTradePlatform === p && styles.platformCardActive]}
                onPress={() => { setAutoTradePlatform(p); triggerHaptic(); }}
              >
                <Ionicons name="desktop-outline" size={28} color={autoTradePlatform === p ? '#ffffff' : '#6b7280'} />
                <Text style={[styles.platformName, autoTradePlatform === p && { color: '#ffffff' }]}>
                  MetaTrader {p === 'MT4' ? '4' : '5'}
                </Text>
                <Text style={styles.platformExt}>.{p === 'MT4' ? 'mq4' : 'mq5'}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Features */}
          <Text style={styles.sectionLabel}>EA Features</Text>
          <View style={styles.featuresGrid}>
            {[
              { icon: 'flash', label: 'EMA Crossover Strategy', color: '#f59e0b' },
              { icon: 'shield-checkmark', label: 'Auto Risk Management', color: '#22c55e' },
              { icon: 'trending-up', label: 'Trailing Stop Loss', color: '#6366f1' },
              { icon: 'analytics', label: 'Multi-Indicator Entry', color: '#3b82f6' },
              { icon: 'repeat', label: 'Auto Lot Sizing', color: '#8b5cf6' },
              { icon: 'bug', label: 'Error Logging (Journal)', color: '#ef4444' },
            ].map((f, i) => (
              <View key={i} style={styles.featureItem}>
                <View style={[styles.featureIcon, { backgroundColor: f.color + '20' }]}>
                  <Ionicons name={f.icon as any} size={18} color={f.color} />
                </View>
                <Text style={styles.featureText}>{f.label}</Text>
              </View>
            ))}
          </View>

          {/* Download Button */}
          <TouchableOpacity
            style={[styles.downloadBtn, autoTradeLoading && { opacity: 0.7 }]}
            onPress={downloadAutoTrader}
            disabled={autoTradeLoading}
          >
            {autoTradeLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#ffffff" />
                <Text style={styles.downloadBtnText}>Generating EA...</Text>
              </View>
            ) : (
              <>
                <Ionicons name="download" size={22} color="#ffffff" />
                <Text style={styles.downloadBtnText}>Download Auto-Trader EA</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Setup Instructions */}
          <View style={styles.instructionsCard}>
            <Text style={styles.instructionsTitle}>Setup Instructions</Text>
            {[
              `Download the .${autoTradePlatform === 'MT4' ? 'mq4' : 'mq5'} file`,
              `Open MetaTrader ${autoTradePlatform === 'MT4' ? '4' : '5'}`,
              'File → Open Data Folder',
              `Copy file to MQL${autoTradePlatform === 'MT4' ? '4' : '5'}/Experts/`,
              `Restart MetaTrader ${autoTradePlatform === 'MT4' ? '4' : '5'}`,
              'Drag EA onto chart from Navigator panel',
              'Enable "Allow Algo Trading" in toolbar',
              'EA will automatically scan and execute trades!',
            ].map((step, idx) => (
              <View key={idx} style={styles.stepRow}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>{idx + 1}</Text>
                </View>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      {/* ==================== SIGNAL DETAIL MODAL ==================== */}
      <Modal visible={selectedSignal !== null} transparent animationType="slide" onRequestClose={() => setSelectedSignal(null)}>
        <View style={styles.modalOverlay}>
          {selectedSignal && (
            <View style={styles.signalDetailModal}>
              <View style={styles.modalHandle} />
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalSymbol}>{selectedSignal.symbol}</Text>
                  <View style={[styles.dirBadge, { backgroundColor: getDirectionColor(selectedSignal.direction) + '20' }]}>
                    <Ionicons name={selectedSignal.direction === 'BUY' ? 'arrow-up' : 'arrow-down'} size={16} color={getDirectionColor(selectedSignal.direction)} />
                    <Text style={[styles.dirText, { color: getDirectionColor(selectedSignal.direction), fontSize: 16 }]}>{selectedSignal.direction}</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => setSelectedSignal(null)}>
                  <Ionicons name="close" size={24} color="#ffffff" />
                </TouchableOpacity>
              </View>

              <ScrollView>
                {/* Full price levels */}
                <View style={styles.detailPrices}>
                  <View style={styles.detailPriceRow}>
                    <Text style={styles.detailPriceLabel}>Entry Price</Text>
                    <Text style={styles.detailPriceValue}>{selectedSignal.entry_price}</Text>
                  </View>
                  <View style={[styles.detailPriceRow, { backgroundColor: 'rgba(239,68,68,0.08)' }]}>
                    <Text style={[styles.detailPriceLabel, { color: '#ef4444' }]}>Stop Loss</Text>
                    <Text style={[styles.detailPriceValue, { color: '#ef4444' }]}>{selectedSignal.stop_loss}</Text>
                  </View>
                  <View style={[styles.detailPriceRow, { backgroundColor: 'rgba(34,197,94,0.08)' }]}>
                    <Text style={[styles.detailPriceLabel, { color: '#22c55e' }]}>Take Profit 1</Text>
                    <Text style={[styles.detailPriceValue, { color: '#22c55e' }]}>{selectedSignal.take_profit_1}</Text>
                  </View>
                  <View style={[styles.detailPriceRow, { backgroundColor: 'rgba(34,197,94,0.08)' }]}>
                    <Text style={[styles.detailPriceLabel, { color: '#22c55e' }]}>Take Profit 2</Text>
                    <Text style={[styles.detailPriceValue, { color: '#22c55e' }]}>{selectedSignal.take_profit_2}</Text>
                  </View>
                  <View style={[styles.detailPriceRow, { backgroundColor: 'rgba(34,197,94,0.08)' }]}>
                    <Text style={[styles.detailPriceLabel, { color: '#22c55e' }]}>Take Profit 3</Text>
                    <Text style={[styles.detailPriceValue, { color: '#22c55e' }]}>{selectedSignal.take_profit_3}</Text>
                  </View>
                </View>

                {/* Stats */}
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: getConfidenceColor(selectedSignal.confidence) }]}>{selectedSignal.confidence}%</Text>
                    <Text style={styles.statLabel}>Confidence</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{selectedSignal.risk_reward}</Text>
                    <Text style={styles.statLabel}>Risk:Reward</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{selectedSignal.timeframe}</Text>
                    <Text style={styles.statLabel}>Timeframe</Text>
                  </View>
                </View>

                {/* Reasoning */}
                <View style={styles.reasoningBox}>
                  <Text style={styles.reasoningLabel}>AI Reasoning</Text>
                  <Text style={styles.reasoningText}>{selectedSignal.reasoning}</Text>
                </View>

                {/* Indicators */}
                <View style={styles.indSection}>
                  <Text style={styles.indLabel}>Indicators Used</Text>
                  <View style={styles.indTags}>
                    {selectedSignal.indicators.map((ind, i) => (
                      <View key={i} style={styles.indTag}>
                        <Ionicons name="pulse" size={12} color="#6366f1" />
                        <Text style={styles.indTagText}>{ind}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* View on TradingView */}
                <TouchableOpacity style={styles.tvButton} onPress={() => openTradingView(selectedSignal)}>
                  <Ionicons name="open-outline" size={20} color="#ffffff" />
                  <Text style={styles.tvButtonText}>Open on TradingView</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0d0d1a' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 10,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  agentBadge: {
    width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(245, 158, 11, 0.15)',
    justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#f59e0b40',
  },
  title: { fontSize: 22, fontWeight: '800', color: '#ffffff' },
  subtitle: { fontSize: 12, color: '#f59e0b', fontWeight: '600' },
  confidenceBadge: {
    alignItems: 'center', borderWidth: 2, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6,
  },
  confidenceText: { fontSize: 20, fontWeight: '800' },
  confidenceLabel: { fontSize: 10, color: '#6b7280' },
  tabRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 8 },
  tabButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: 12, backgroundColor: '#1e1e2e',
  },
  tabButtonActive: { backgroundColor: '#6366f1' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
  tabTextActive: { color: '#ffffff' },
  content: { flex: 1 },
  contentInner: { padding: 16, paddingBottom: 30 },
  filterRow: { maxHeight: 44, marginBottom: 10 },
  filterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: 10, backgroundColor: '#1e1e2e', marginRight: 8,
  },
  filterChipActive: { backgroundColor: '#6366f1' },
  filterText: { fontSize: 12, color: '#9ca3af', fontWeight: '600' },
  filterTextActive: { color: '#ffffff' },
  tfRow: { maxHeight: 40, marginBottom: 12 },
  tfChip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8,
    backgroundColor: '#1e1e2e', marginRight: 8,
  },
  tfChipActive: { backgroundColor: '#f59e0b' },
  tfText: { fontSize: 12, color: '#9ca3af', fontWeight: '700' },
  tfTextActive: { color: '#ffffff' },
  generateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: '#f59e0b', padding: 16, borderRadius: 14, marginBottom: 16,
  },
  generateText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  overviewCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#1e1e2e',
    padding: 14, borderRadius: 12, marginBottom: 16,
  },
  overviewText: { flex: 1, fontSize: 13, color: '#d1d5db', lineHeight: 20 },
  signalCard: {
    backgroundColor: '#1e1e2e', borderRadius: 16, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: '#2e2e4e',
  },
  signalTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  signalSymbol: { gap: 6 },
  symbolText: { fontSize: 18, fontWeight: '800', color: '#ffffff' },
  dirBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8,
  },
  dirText: { fontSize: 13, fontWeight: '700' },
  signalMeta: { alignItems: 'center' },
  confValue: { fontSize: 22, fontWeight: '800' },
  confLabel: { fontSize: 10, color: '#6b7280' },
  priceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  priceItem: {
    flex: 1, minWidth: '22%', backgroundColor: '#0d0d1a', borderRadius: 10, padding: 10, alignItems: 'center',
  },
  priceLabel: { fontSize: 10, color: '#9ca3af', fontWeight: '600', marginBottom: 4 },
  priceValue: { fontSize: 13, color: '#ffffff', fontWeight: '700' },
  signalFooter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rrBadge: { backgroundColor: 'rgba(99,102,241,0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  rrText: { fontSize: 11, color: '#818cf8', fontWeight: '700' },
  signalTf: { fontSize: 11, color: '#6b7280' },
  signalType: { fontSize: 11, color: '#6b7280', textTransform: 'capitalize' },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 22, fontWeight: '700', color: '#ffffff', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginTop: 8, paddingHorizontal: 30 },
  // Camera styles
  cameraHeader: { alignItems: 'center', marginBottom: 24, gap: 8 },
  cameraTitle: { fontSize: 22, fontWeight: '700', color: '#ffffff' },
  cameraSubtitle: { fontSize: 13, color: '#9ca3af', textAlign: 'center' },
  cameraButtons: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  camBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#22c55e', padding: 16, borderRadius: 14,
  },
  camBtnText: { fontSize: 15, fontWeight: '700', color: '#ffffff' },
  imagePreview: { marginBottom: 20, borderRadius: 16, overflow: 'hidden', position: 'relative' },
  previewImage: { width: '100%', height: 250, borderRadius: 16 },
  removeImage: { position: 'absolute', top: 8, right: 8 },
  inputGroup: { marginBottom: 16 },
  inputLabel: { fontSize: 13, color: '#9ca3af', fontWeight: '600', marginBottom: 8 },
  textInput: {
    backgroundColor: '#1e1e2e', borderRadius: 12, padding: 14, color: '#ffffff', fontSize: 14,
    borderWidth: 1, borderColor: '#2e2e4e',
  },
  textArea: { minHeight: 120, textAlignVertical: 'top' },
  analyzeBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: '#6366f1', padding: 16, borderRadius: 14, marginBottom: 20,
  },
  analyzeBtnText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  analysisCard: {
    backgroundColor: '#1e1e2e', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#22c55e40',
  },
  analysisHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  analysisTitle: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  analysisBadge: { backgroundColor: 'rgba(99,102,241,0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, alignSelf: 'flex-start', marginBottom: 12 },
  analysisBadgeText: { fontSize: 13, color: '#818cf8', fontWeight: '600' },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  trendLabel: { fontSize: 13, color: '#9ca3af' },
  trendValue: { fontSize: 15, fontWeight: '700' },
  signalBox: { backgroundColor: '#0d0d1a', borderRadius: 12, padding: 16, marginBottom: 12 },
  reasoningBox: { backgroundColor: '#0d0d1a', borderRadius: 12, padding: 14, marginTop: 12 },
  reasoningLabel: { fontSize: 13, color: '#9ca3af', fontWeight: '600', marginBottom: 8 },
  reasoningText: { fontSize: 13, color: '#d1d5db', lineHeight: 20 },
  notesBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: 'rgba(245,158,11,0.1)',
    padding: 12, borderRadius: 10, marginTop: 12,
  },
  notesText: { flex: 1, fontSize: 12, color: '#f59e0b', lineHeight: 18 },
  // Auto-trade styles
  autoHeader: { alignItems: 'center', marginBottom: 24, gap: 8 },
  autoIcon: {
    width: 72, height: 72, borderRadius: 22, backgroundColor: 'rgba(99,102,241,0.15)',
    justifyContent: 'center', alignItems: 'center', marginBottom: 8,
  },
  autoTitle: { fontSize: 24, fontWeight: '800', color: '#ffffff' },
  autoSubtitle: { fontSize: 13, color: '#9ca3af', textAlign: 'center', paddingHorizontal: 20 },
  sectionLabel: { fontSize: 14, color: '#9ca3af', fontWeight: '600', marginBottom: 12 },
  platformRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  platformCard: {
    flex: 1, alignItems: 'center', paddingVertical: 20, borderRadius: 14,
    backgroundColor: '#1e1e2e', borderWidth: 2, borderColor: '#2e2e4e', gap: 6,
  },
  platformCardActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  platformName: { fontSize: 14, fontWeight: '600', color: '#6b7280' },
  platformExt: { fontSize: 11, color: '#6b7280' },
  featuresGrid: { gap: 10, marginBottom: 24 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureIcon: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  featureText: { fontSize: 14, color: '#d1d5db', fontWeight: '500' },
  downloadBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: '#22c55e', padding: 18, borderRadius: 14, marginBottom: 24,
  },
  downloadBtnText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  instructionsCard: { backgroundColor: '#1e1e2e', borderRadius: 16, padding: 20 },
  instructionsTitle: { fontSize: 16, fontWeight: '700', color: '#ffffff', marginBottom: 16 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  stepNumber: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(99,102,241,0.2)',
    justifyContent: 'center', alignItems: 'center',
  },
  stepNumberText: { fontSize: 12, fontWeight: '700', color: '#6366f1' },
  stepText: { flex: 1, fontSize: 13, color: '#d1d5db', lineHeight: 18 },
  // Signal Detail Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'flex-end' },
  signalDetailModal: { backgroundColor: '#1e1e2e', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '85%' },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#4b5563', alignSelf: 'center', marginBottom: 16 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  modalSymbol: { fontSize: 24, fontWeight: '800', color: '#ffffff', marginBottom: 8 },
  detailPrices: { gap: 4, marginBottom: 20 },
  detailPriceRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#0d0d1a', padding: 14, borderRadius: 10,
  },
  detailPriceLabel: { fontSize: 14, color: '#9ca3af', fontWeight: '600' },
  detailPriceValue: { fontSize: 16, color: '#ffffff', fontWeight: '700' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 20 },
  statItem: { alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800', color: '#ffffff' },
  statLabel: { fontSize: 11, color: '#6b7280', marginTop: 4 },
  indSection: { marginBottom: 20 },
  indLabel: { fontSize: 14, color: '#9ca3af', fontWeight: '600', marginBottom: 10 },
  indTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  indTag: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(99,102,241,0.1)',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
  },
  indTagText: { fontSize: 12, color: '#818cf8', fontWeight: '600' },
  tvButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: '#3b82f6', padding: 16, borderRadius: 14, marginBottom: 20,
  },
  tvButtonText: { fontSize: 15, fontWeight: '700', color: '#ffffff' },
});
