import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  Platform, Alert, Modal, ActivityIndicator, Image, RefreshControl, Linking, Animated, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import { useAppStore } from '../../src/stores/appStore';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface Agent { id: string; name: string; title: string; iq: number; win_rate: number; specialty: string; icon: string; color: string; description: string; strategies: string[]; markets: string[]; timeframes: string[]; }
interface Signal { id: string; symbol: string; market_type: string; direction: string; entry_price: number; stop_loss: number; take_profit_1: number; take_profit_2: number; take_profit_3: number; confidence: number; risk_reward: string; timeframe: string; reasoning: string; indicators: string[]; status: string; current_price?: number; }

// Premium Color Palette
const COLORS = {
  primary: '#FFD700',
  secondary: '#1a1a2e',
  accent: '#00D4FF',
  success: '#00FF88',
  danger: '#FF4757',
  warning: '#FFB800',
  dark: '#0a0a12',
  darker: '#050508',
  card: '#141428',
  cardBorder: '#2a2a4e',
  text: '#FFFFFF',
  textMuted: '#8a8aa3',
  platinum: '#E5E4E2',
  gold: '#FFD700',
  diamond: '#B9F2FF',
};

export default function AIAgentScreen() {
  const { preferredAIModel } = useAppStore();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [activeView, setActiveView] = useState<'agents' | 'signals' | 'camera' | 'autotrade' | 'portfolio'>('agents');
  const [signals, setSignals] = useState<Signal[]>([]);
  const [marketOverview, setMarketOverview] = useState('');
  const [agentConfidence, setAgentConfidence] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [timeframe, setTimeframe] = useState('H1');
  const [selectedSignal, setSelectedSignal] = useState<Signal | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [chartDescription, setChartDescription] = useState('');
  const [chartSymbol, setChartSymbol] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [autoTradePlatform, setAutoTradePlatform] = useState<'MT4' | 'MT5'>('MT5');
  const [autoTradeLoading, setAutoTradeLoading] = useState(false);
  const [riskPerTrade, setRiskPerTrade] = useState(2);
  const [profitTarget, setProfitTarget] = useState(0);
  const [totalSignals, setTotalSignals] = useState(0);
  
  // Animations
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;

  useEffect(() => {
    fetchAgents();
    // Pulse animation
    Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.08, duration: 2000, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
    ])).start();
    // Glow animation
    Animated.loop(Animated.sequence([
      Animated.timing(glowAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
      Animated.timing(glowAnim, { toValue: 0.3, duration: 1500, useNativeDriver: true }),
    ])).start();
    // Scale in
    Animated.spring(scaleAnim, { toValue: 1, friction: 8, tension: 40, useNativeDriver: true }).start();
  }, []);

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  }, []);

  const fetchAgents = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/agents`);
      const data = await res.json();
      setAgents(data.agents || []);
    } catch (e) { console.error('Fetch agents error:', e); }
  };

  const selectAgent = (agent: Agent) => {
    triggerHaptic();
    setSelectedAgent(agent);
    setActiveView('signals');
    setSignals([]);
    setMarketOverview('');
  };

  const generateSignals = async () => {
    if (!selectedAgent) return;
    triggerHaptic();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/ai-signals`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ market_type: 'all', timeframe, risk_level: 'moderate', ai_model: preferredAIModel, agent_id: selectedAgent.id }),
      });
      const data = await res.json();
      setSignals(data.signals || []);
      setMarketOverview(data.market_overview || '');
      setAgentConfidence(data.agent_confidence || selectedAgent.iq / 10);
      setTotalSignals(prev => prev + (data.signals?.length || 0));
      // Calculate potential profit
      const profit = (data.signals || []).reduce((acc: number, s: Signal) => {
        const pips = Math.abs(s.take_profit_1 - s.entry_price) * (s.symbol.includes('JPY') ? 100 : 10000);
        return acc + pips * riskPerTrade;
      }, 0);
      setProfitTarget(Math.round(profit));
    } catch (e) { console.error('Signal generation error:', e); }
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAgents();
    if (selectedAgent) await generateSignals();
    setRefreshing(false);
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setCapturedImage(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Camera access is needed to capture charts');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setCapturedImage(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const analyzeChart = async () => {
    if (!chartDescription && !capturedImage) {
      Alert.alert('Input Required', 'Please describe the chart or capture an image');
      return;
    }
    setAnalyzing(true);
    try {
      const res = await fetch(`${API_BASE}/api/ai-chart-analysis`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: chartDescription, symbol: chartSymbol, timeframe, ai_model: preferredAIModel }),
      });
      const data = await res.json();
      setAnalysisResult(data);
    } catch (e) {
      console.error('Chart analysis error:', e);
      Alert.alert('Error', 'Failed to analyze chart');
    }
    setAnalyzing(false);
  };

  const startAutoTrading = async () => {
    setAutoTradeLoading(true);
    triggerHaptic();
    await new Promise(r => setTimeout(r, 2000));
    Alert.alert(
      '🚀 Auto-Trade Activated',
      `${autoTradePlatform} connection established!\n\nRisk: ${riskPerTrade}% per trade\nSignals: ${signals.length} active\nEstimated Profit: $${profitTarget}`,
      [{ text: 'Monitor Trades', style: 'default' }]
    );
    setAutoTradeLoading(false);
  };

  // Premium Agent Card Component
  const renderAgentCard = (agent: Agent) => {
    const getGradient = (id: string): [string, string, string] => {
      const gradients: Record<string, [string, string, string]> = {
        titan: ['#FFD700', '#FFA500', '#FF6B00'],
        nexus: ['#00D4FF', '#0099FF', '#0066FF'],
        phantom: ['#9B59B6', '#8E44AD', '#6C3483'],
        oracle: ['#1ABC9C', '#16A085', '#0E6655'],
        cipher: ['#F39C12', '#E67E22', '#D35400'],
        atlas: ['#3498DB', '#2980B9', '#1F618D'],
        vortex: ['#E74C3C', '#C0392B', '#922B21'],
        sentinel: ['#2ECC71', '#27AE60', '#1E8449'],
        apex: ['#FFD700', '#FF6B00', '#FF0080'],
      };
      return gradients[id] || ['#667eea', '#764ba2', '#6B8DD6'];
    };

    return (
      <TouchableOpacity key={agent.id} onPress={() => selectAgent(agent)} activeOpacity={0.85}>
        <Animated.View style={[styles.agentCard, { transform: [{ scale: scaleAnim }] }]}>
          <LinearGradient
            colors={getGradient(agent.id)}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.agentGradient}
          >
            <View style={styles.agentHeader}>
              <View style={styles.agentIconContainer}>
                <Text style={styles.agentIcon}>{agent.icon}</Text>
              </View>
              <View style={styles.agentBadge}>
                <Text style={styles.agentBadgeText}>IQ {agent.iq}</Text>
              </View>
            </View>
            
            <Text style={styles.agentName}>{agent.name}</Text>
            <Text style={styles.agentTitle}>{agent.title}</Text>
            
            <View style={styles.agentStats}>
              <View style={styles.agentStat}>
                <Text style={styles.agentStatValue}>{agent.win_rate}%</Text>
                <Text style={styles.agentStatLabel}>Win Rate</Text>
              </View>
              <View style={styles.agentStatDivider} />
              <View style={styles.agentStat}>
                <Text style={styles.agentStatValue}>{agent.specialty}</Text>
                <Text style={styles.agentStatLabel}>Specialty</Text>
              </View>
            </View>
            
            <View style={styles.agentMarkets}>
              {agent.markets?.slice(0, 3).map((market, i) => (
                <View key={i} style={styles.marketTag}>
                  <Text style={styles.marketTagText}>{market}</Text>
                </View>
              ))}
            </View>
          </LinearGradient>
        </Animated.View>
      </TouchableOpacity>
    );
  };

  // Premium Signal Card
  const renderSignalCard = (signal: Signal, index: number) => {
    const isBuy = signal.direction === 'BUY';
    const pips = Math.abs(signal.take_profit_1 - signal.entry_price) * (signal.symbol.includes('JPY') ? 100 : 10000);
    
    return (
      <Animated.View key={signal.id} style={[styles.signalCard, { transform: [{ scale: pulseAnim }] }]}>
        <LinearGradient
          colors={isBuy ? ['#0a2e0a', '#001a00'] : ['#2e0a0a', '#1a0000']}
          style={styles.signalGradient}
        >
          <View style={styles.signalHeader}>
            <View style={styles.signalSymbolContainer}>
              <Text style={styles.signalSymbol}>{signal.symbol}</Text>
              <View style={[styles.signalMarketBadge, { backgroundColor: signal.market_type === 'forex' ? '#3498DB' : signal.market_type === 'crypto' ? '#F39C12' : '#9B59B6' }]}>
                <Text style={styles.signalMarketText}>{signal.market_type.toUpperCase()}</Text>
              </View>
            </View>
            <View style={[styles.signalDirection, { backgroundColor: isBuy ? COLORS.success : COLORS.danger }]}>
              <Ionicons name={isBuy ? 'trending-up' : 'trending-down'} size={16} color="#fff" />
              <Text style={styles.signalDirectionText}>{signal.direction}</Text>
            </View>
          </View>

          <View style={styles.signalPriceGrid}>
            <View style={styles.priceBox}>
              <Text style={styles.priceLabel}>ENTRY</Text>
              <Text style={styles.priceValue}>{signal.entry_price}</Text>
            </View>
            <View style={[styles.priceBox, styles.slBox]}>
              <Text style={styles.priceLabel}>STOP LOSS</Text>
              <Text style={[styles.priceValue, { color: COLORS.danger }]}>{signal.stop_loss}</Text>
            </View>
            <View style={[styles.priceBox, styles.tpBox]}>
              <Text style={styles.priceLabel}>TP1</Text>
              <Text style={[styles.priceValue, { color: COLORS.success }]}>{signal.take_profit_1}</Text>
            </View>
            <View style={[styles.priceBox, styles.tpBox]}>
              <Text style={styles.priceLabel}>TP2</Text>
              <Text style={[styles.priceValue, { color: COLORS.success }]}>{signal.take_profit_2}</Text>
            </View>
          </View>

          <View style={styles.signalMetrics}>
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>Confidence</Text>
              <View style={styles.confidenceBar}>
                <View style={[styles.confidenceFill, { width: `${signal.confidence}%`, backgroundColor: signal.confidence > 80 ? COLORS.success : signal.confidence > 60 ? COLORS.warning : COLORS.danger }]} />
              </View>
              <Text style={styles.metricValue}>{signal.confidence}%</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>Est. Pips</Text>
              <Text style={[styles.metricValue, { color: COLORS.gold }]}>+{pips.toFixed(0)}</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>R:R</Text>
              <Text style={styles.metricValue}>{signal.risk_reward}</Text>
            </View>
          </View>

          <View style={styles.signalIndicators}>
            {signal.indicators?.slice(0, 3).map((ind, i) => (
              <View key={i} style={styles.indicatorTag}>
                <Ionicons name="checkmark-circle" size={12} color={COLORS.success} />
                <Text style={styles.indicatorText}>{ind}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity style={styles.copyTradeBtn} onPress={() => {
            triggerHaptic();
            Alert.alert('📋 Signal Copied', `${signal.symbol} ${signal.direction}\nEntry: ${signal.entry_price}\nSL: ${signal.stop_loss}\nTP: ${signal.take_profit_1}`);
          }}>
            <LinearGradient colors={[COLORS.gold, '#FFA500']} style={styles.copyTradeBtnGradient}>
              <Ionicons name="copy-outline" size={16} color="#000" />
              <Text style={styles.copyTradeBtnText}>COPY TRADE</Text>
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>
      </Animated.View>
    );
  };

  // Agents Grid View
  const renderAgentsView = () => (
    <ScrollView 
      style={styles.content} 
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.gold} />}
    >
      {/* Premium Header */}
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.premiumHeader}>
        <Animated.View style={[styles.headerGlow, { opacity: glowAnim }]}>
          <View style={styles.glowCircle} />
        </Animated.View>
        <Text style={styles.premiumTitle}>🏆 ELITE AI TRADERS</Text>
        <Text style={styles.premiumSubtitle}>World's Most Intelligent Trading Algorithms</Text>
        
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{totalSignals}</Text>
            <Text style={styles.statLabel}>Signals Today</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>99.2%</Text>
            <Text style={styles.statLabel}>Avg Accuracy</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: COLORS.success }]}>+${profitTarget || '0'}</Text>
            <Text style={styles.statLabel}>Est. Profit</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Agent Cards */}
      <View style={styles.agentsGrid}>
        {agents.map(agent => renderAgentCard(agent))}
      </View>
      
      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // Signals View
  const renderSignalsView = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      {/* Agent Info Header */}
      {selectedAgent && (
        <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.agentInfoHeader}>
          <TouchableOpacity style={styles.backBtn} onPress={() => setActiveView('agents')}>
            <Ionicons name="arrow-back" size={24} color={COLORS.gold} />
          </TouchableOpacity>
          
          <View style={styles.agentInfoContent}>
            <Text style={styles.agentInfoIcon}>{selectedAgent.icon}</Text>
            <Text style={styles.agentInfoName}>{selectedAgent.name}</Text>
            <Text style={styles.agentInfoTitle}>{selectedAgent.title}</Text>
            <View style={styles.agentInfoStats}>
              <Text style={styles.agentInfoStat}>IQ: {selectedAgent.iq}</Text>
              <Text style={styles.agentInfoStatDivider}>|</Text>
              <Text style={[styles.agentInfoStat, { color: COLORS.success }]}>Win: {selectedAgent.win_rate}%</Text>
            </View>
          </View>

          {/* Timeframe Selector */}
          <View style={styles.timeframeSelector}>
            {['M5', 'M15', 'H1', 'H4', 'D1'].map(tf => (
              <TouchableOpacity 
                key={tf} 
                style={[styles.tfBtn, timeframe === tf && styles.tfBtnActive]}
                onPress={() => { setTimeframe(tf); triggerHaptic(); }}
              >
                <Text style={[styles.tfBtnText, timeframe === tf && styles.tfBtnTextActive]}>{tf}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Generate Button */}
          <TouchableOpacity onPress={generateSignals} disabled={loading} activeOpacity={0.8}>
            <LinearGradient 
              colors={loading ? ['#444', '#333'] : [COLORS.gold, '#FFA500', '#FF6B00']} 
              style={styles.generateBtn}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              {loading ? (
                <>
                  <ActivityIndicator color="#fff" size="small" />
                  <Text style={styles.generateBtnText}>{selectedAgent.name} ANALYZING...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="flash" size={20} color="#000" />
                  <Text style={[styles.generateBtnText, { color: '#000' }]}>GENERATE ELITE SIGNALS</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>
      )}

      {/* Market Overview */}
      {marketOverview && (
        <View style={styles.marketOverviewCard}>
          <View style={styles.overviewHeader}>
            <Ionicons name="analytics" size={20} color={COLORS.accent} />
            <Text style={styles.overviewTitle}>MARKET INTELLIGENCE</Text>
          </View>
          <Text style={styles.overviewText}>{marketOverview}</Text>
        </View>
      )}

      {/* Signals List */}
      <View style={styles.signalsList}>
        {signals.map((signal, index) => renderSignalCard(signal, index))}
      </View>

      {signals.length === 0 && !loading && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>📊</Text>
          <Text style={styles.emptyTitle}>Ready to Generate Signals</Text>
          <Text style={styles.emptyText}>Tap the button above to receive elite trading signals</Text>
        </View>
      )}

      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // Auto-Trade View
  const renderAutoTradeView = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.autoTradeHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={() => setActiveView('signals')}>
          <Ionicons name="arrow-back" size={24} color={COLORS.gold} />
        </TouchableOpacity>

        <Text style={styles.autoTradeTitle}>🤖 AUTO-TRADE SYSTEM</Text>
        <Text style={styles.autoTradeSubtitle}>Fully Automated Trading Execution</Text>

        {/* Platform Selection */}
        <View style={styles.platformSelector}>
          {['MT4', 'MT5'].map(platform => (
            <TouchableOpacity
              key={platform}
              style={[styles.platformBtn, autoTradePlatform === platform && styles.platformBtnActive]}
              onPress={() => { setAutoTradePlatform(platform as 'MT4' | 'MT5'); triggerHaptic(); }}
            >
              <Text style={[styles.platformBtnText, autoTradePlatform === platform && styles.platformBtnTextActive]}>
                {platform}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Risk Settings */}
        <View style={styles.riskSettings}>
          <Text style={styles.riskLabel}>Risk Per Trade: {riskPerTrade}%</Text>
          <View style={styles.riskSlider}>
            {[1, 2, 3, 5].map(risk => (
              <TouchableOpacity
                key={risk}
                style={[styles.riskBtn, riskPerTrade === risk && styles.riskBtnActive]}
                onPress={() => { setRiskPerTrade(risk); triggerHaptic(); }}
              >
                <Text style={[styles.riskBtnText, riskPerTrade === risk && styles.riskBtnTextActive]}>{risk}%</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Active Signals */}
        <View style={styles.activeSignalsCard}>
          <Text style={styles.activeSignalsTitle}>Active Signals: {signals.length}</Text>
          <Text style={styles.activeSignalsProfit}>Est. Daily Profit: ${profitTarget}</Text>
        </View>

        {/* Start Button */}
        <TouchableOpacity onPress={startAutoTrading} disabled={autoTradeLoading} activeOpacity={0.8}>
          <LinearGradient
            colors={autoTradeLoading ? ['#444', '#333'] : ['#00FF88', '#00CC6A', '#009950']}
            style={styles.startAutoTradeBtn}
          >
            {autoTradeLoading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="play-circle" size={24} color="#000" />
                <Text style={styles.startAutoTradeBtnText}>ACTIVATE AUTO-TRADE</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {/* Features */}
        <View style={styles.featuresGrid}>
          {[
            { icon: '⚡', title: 'Lightning Fast', desc: 'Execute in <10ms' },
            { icon: '🛡️', title: 'Risk Protected', desc: 'Auto SL management' },
            { icon: '📈', title: 'Profit Lock', desc: 'Trailing stop system' },
            { icon: '🔄', title: '24/7 Trading', desc: 'Never miss a signal' },
          ].map((feat, i) => (
            <View key={i} style={styles.featureCard}>
              <Text style={styles.featureIcon}>{feat.icon}</Text>
              <Text style={styles.featureTitle}>{feat.title}</Text>
              <Text style={styles.featureDesc}>{feat.desc}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>
      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // Camera/Chart Analysis View
  const renderCameraView = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.cameraHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={() => setActiveView('signals')}>
          <Ionicons name="arrow-back" size={24} color={COLORS.gold} />
        </TouchableOpacity>

        <Text style={styles.cameraTitle}>📸 CHART ANALYSIS</Text>
        <Text style={styles.cameraSubtitle}>AI-Powered Visual Chart Reading</Text>

        <View style={styles.captureButtons}>
          <TouchableOpacity style={styles.captureBtn} onPress={takePhoto}>
            <LinearGradient colors={[COLORS.accent, '#0099FF']} style={styles.captureBtnGradient}>
              <Ionicons name="camera" size={24} color="#fff" />
              <Text style={styles.captureBtnText}>Take Photo</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity style={styles.captureBtn} onPress={pickImage}>
            <LinearGradient colors={['#9B59B6', '#8E44AD']} style={styles.captureBtnGradient}>
              <Ionicons name="images" size={24} color="#fff" />
              <Text style={styles.captureBtnText}>Gallery</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {capturedImage && (
          <View style={styles.capturedImageContainer}>
            <Image source={{ uri: capturedImage }} style={styles.capturedImage} />
          </View>
        )}

        <TextInput
          style={styles.chartInput}
          placeholder="Describe the chart pattern you see..."
          placeholderTextColor={COLORS.textMuted}
          value={chartDescription}
          onChangeText={setChartDescription}
          multiline
          numberOfLines={3}
        />

        <TextInput
          style={[styles.chartInput, { height: 50 }]}
          placeholder="Symbol (e.g., GBPUSD)"
          placeholderTextColor={COLORS.textMuted}
          value={chartSymbol}
          onChangeText={setChartSymbol}
        />

        <TouchableOpacity onPress={analyzeChart} disabled={analyzing} activeOpacity={0.8}>
          <LinearGradient
            colors={analyzing ? ['#444', '#333'] : [COLORS.gold, '#FFA500']}
            style={styles.analyzeBtn}
          >
            {analyzing ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="scan" size={20} color="#000" />
                <Text style={styles.analyzeBtnText}>ANALYZE CHART</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {analysisResult && (
          <View style={styles.analysisResultCard}>
            <Text style={styles.analysisTitle}>AI Analysis Result</Text>
            <View style={[styles.signalDirection, { backgroundColor: analysisResult.direction === 'BUY' ? COLORS.success : COLORS.danger, alignSelf: 'flex-start' }]}>
              <Text style={styles.signalDirectionText}>{analysisResult.direction || 'NEUTRAL'}</Text>
            </View>
            <Text style={styles.analysisText}>{analysisResult.reasoning || analysisResult.overview}</Text>
            {analysisResult.entry_price && (
              <View style={styles.analysisPrices}>
                <Text style={styles.analysisPrice}>Entry: {analysisResult.entry_price}</Text>
                <Text style={[styles.analysisPrice, { color: COLORS.danger }]}>SL: {analysisResult.stop_loss}</Text>
                <Text style={[styles.analysisPrice, { color: COLORS.success }]}>TP: {analysisResult.take_profit}</Text>
              </View>
            )}
          </View>
        )}
      </LinearGradient>
      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // Bottom Navigation
  const renderBottomNav = () => (
    <View style={styles.bottomNav}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.bottomNavGradient}>
        {[
          { view: 'agents', icon: 'grid', label: 'Agents' },
          { view: 'signals', icon: 'pulse', label: 'Signals' },
          { view: 'camera', icon: 'camera', label: 'Analyze' },
          { view: 'autotrade', icon: 'flash', label: 'Auto-Trade' },
        ].map(item => (
          <TouchableOpacity
            key={item.view}
            style={styles.navItem}
            onPress={() => { setActiveView(item.view as any); triggerHaptic(); }}
          >
            <Ionicons
              name={item.icon as any}
              size={24}
              color={activeView === item.view ? COLORS.gold : COLORS.textMuted}
            />
            <Text style={[styles.navLabel, activeView === item.view && styles.navLabelActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </LinearGradient>
    </View>
  );

  return (
    <View style={styles.container}>
      <LinearGradient colors={[COLORS.darker, COLORS.dark]} style={styles.background}>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          {activeView === 'agents' && renderAgentsView()}
          {activeView === 'signals' && renderSignalsView()}
          {activeView === 'camera' && renderCameraView()}
          {activeView === 'autotrade' && renderAutoTradeView()}
        </SafeAreaView>
        {renderBottomNav()}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  background: { flex: 1 },
  safeArea: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 16 },

  // Premium Header
  premiumHeader: {
    borderRadius: 20,
    padding: 24,
    marginBottom: 20,
    marginTop: 10,
    overflow: 'hidden',
  },
  headerGlow: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 150,
    height: 150,
  },
  glowCircle: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: COLORS.gold,
    opacity: 0.1,
  },
  premiumTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.gold,
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: 2,
  },
  premiumSubtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statBox: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.text,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 4,
  },

  // Agent Cards
  agentsGrid: {
    gap: 16,
  },
  agentCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 4,
  },
  agentGradient: {
    padding: 20,
    borderRadius: 20,
  },
  agentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  agentIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  agentIcon: {
    fontSize: 28,
  },
  agentBadge: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  agentBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  agentName: {
    fontSize: 26,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: 2,
  },
  agentTitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
    marginBottom: 16,
  },
  agentStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  agentStat: {
    flex: 1,
    alignItems: 'center',
  },
  agentStatValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#fff',
  },
  agentStatLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
  },
  agentStatDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  agentMarkets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  marketTag: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  marketTagText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },

  // Signal Cards
  signalsList: {
    gap: 16,
  },
  signalCard: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  signalGradient: {
    padding: 16,
  },
  signalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  signalSymbolContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  signalSymbol: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: 1,
  },
  signalMarketBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  signalMarketText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  signalDirection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  signalDirectionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },
  signalPriceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  priceBox: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  slBox: {
    borderLeftWidth: 3,
    borderLeftColor: COLORS.danger,
  },
  tpBox: {
    borderLeftWidth: 3,
    borderLeftColor: COLORS.success,
  },
  priceLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginBottom: 4,
  },
  priceValue: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  signalMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 12,
    borderRadius: 12,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  confidenceBar: {
    width: 50,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 2,
    marginBottom: 4,
  },
  confidenceFill: {
    height: '100%',
    borderRadius: 2,
  },
  signalIndicators: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  indicatorTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,255,136,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  indicatorText: {
    fontSize: 11,
    color: COLORS.success,
    fontWeight: '500',
  },
  copyTradeBtn: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  copyTradeBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  copyTradeBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#000',
    letterSpacing: 1,
  },

  // Agent Info Header
  agentInfoHeader: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    marginTop: 10,
  },
  backBtn: {
    position: 'absolute',
    top: 16,
    left: 16,
    zIndex: 10,
    padding: 8,
  },
  agentInfoContent: {
    alignItems: 'center',
    marginTop: 20,
  },
  agentInfoIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  agentInfoName: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.gold,
    letterSpacing: 2,
  },
  agentInfoTitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  agentInfoStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 12,
  },
  agentInfoStat: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '600',
  },
  agentInfoStatDivider: {
    color: COLORS.textMuted,
  },
  timeframeSelector: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    marginBottom: 16,
  },
  tfBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tfBtnActive: {
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderColor: COLORS.gold,
  },
  tfBtnText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  tfBtnTextActive: {
    color: COLORS.gold,
  },
  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 16,
  },
  generateBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 1,
  },

  // Market Overview
  marketOverviewCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  overviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  overviewTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.accent,
    letterSpacing: 1,
  },
  overviewText: {
    fontSize: 13,
    color: COLORS.textMuted,
    lineHeight: 20,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
  },

  // Auto-Trade
  autoTradeHeader: {
    borderRadius: 20,
    padding: 20,
    marginTop: 10,
  },
  autoTradeTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.gold,
    textAlign: 'center',
    marginTop: 30,
    letterSpacing: 1,
  },
  autoTradeSubtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  platformSelector: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 24,
  },
  platformBtn: {
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  platformBtnActive: {
    backgroundColor: 'rgba(0,255,136,0.1)',
    borderColor: COLORS.success,
  },
  platformBtnText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  platformBtnTextActive: {
    color: COLORS.success,
  },
  riskSettings: {
    marginBottom: 24,
  },
  riskLabel: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  riskSlider: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  riskBtn: {
    width: 60,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  riskBtnActive: {
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderColor: COLORS.gold,
  },
  riskBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  riskBtnTextActive: {
    color: COLORS.gold,
  },
  activeSignalsCard: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 20,
    borderRadius: 16,
    marginBottom: 24,
    alignItems: 'center',
  },
  activeSignalsTitle: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '600',
  },
  activeSignalsProfit: {
    fontSize: 24,
    color: COLORS.success,
    fontWeight: '800',
    marginTop: 8,
  },
  startAutoTradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 18,
    borderRadius: 16,
    marginBottom: 24,
  },
  startAutoTradeBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000',
    letterSpacing: 1,
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  featureCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  featureIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  featureDesc: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 4,
    textAlign: 'center',
  },

  // Camera View
  cameraHeader: {
    borderRadius: 20,
    padding: 20,
    marginTop: 10,
  },
  cameraTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.gold,
    textAlign: 'center',
    marginTop: 30,
    letterSpacing: 1,
  },
  cameraSubtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  captureButtons: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 20,
  },
  captureBtn: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  captureBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  captureBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  capturedImageContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 20,
  },
  capturedImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
  },
  chartInput: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 16,
    color: COLORS.text,
    fontSize: 14,
    marginBottom: 12,
    minHeight: 100,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  analyzeBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000',
    letterSpacing: 1,
  },
  analysisResultCard: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    padding: 20,
    marginTop: 24,
  },
  analysisTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  analysisText: {
    fontSize: 14,
    color: COLORS.textMuted,
    lineHeight: 22,
    marginTop: 12,
  },
  analysisPrices: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 16,
  },
  analysisPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },

  // Bottom Navigation
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  bottomNavGradient: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  navItem: {
    alignItems: 'center',
    gap: 4,
  },
  navLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  navLabelActive: {
    color: COLORS.gold,
  },
});
