import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  Platform, Alert, Modal, ActivityIndicator, Image, RefreshControl, Linking, Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import { useAppStore } from '../../src/stores/appStore';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Agent { id: string; name: string; title: string; iq: number; win_rate: number; specialty: string; icon: string; color: string; description: string; strategies: string[]; markets: string[]; timeframes: string[]; }
interface Signal { id: string; symbol: string; market_type: string; direction: string; entry_price: number; stop_loss: number; take_profit_1: number; take_profit_2: number; take_profit_3: number; confidence: number; risk_reward: string; timeframe: string; reasoning: string; indicators: string[]; status: string; }

export default function AIAgentScreen() {
  const { preferredAIModel } = useAppStore();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [activeView, setActiveView] = useState<'agents' | 'signals' | 'camera' | 'autotrade'>('agents');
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
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    fetchAgents();
    Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.05, duration: 1500, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
    ])).start();
  }, []);

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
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
    } catch (e) { Alert.alert('Error', 'Failed to generate signals'); }
    finally { setLoading(false); setRefreshing(false); }
  };

  const analyzeChart = async () => {
    if (!chartDescription.trim()) { Alert.alert('Describe the Chart', 'Tell the AI what patterns, levels, and indicators you see.'); return; }
    triggerHaptic(); setAnalyzing(true); setAnalysisResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/ai-chart-analysis`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: chartDescription, symbol: chartSymbol || undefined, timeframe: timeframe || undefined, ai_model: preferredAIModel }),
      });
      const data = await res.json();
      setAnalysisResult(data.analysis || data);
    } catch (e) { Alert.alert('Error', 'Analysis failed'); }
    finally { setAnalyzing(false); }
  };

  const downloadAutoTrader = async () => {
    triggerHaptic(); setAutoTradeLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/generate-auto-trader`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform: autoTradePlatform, ai_model: preferredAIModel }),
      });
      const data = await res.json();
      if (Platform.OS === 'web') {
        const blob = new Blob([data.ea_code], { type: 'text/plain' });
        const url = URL.createObjectURL(blob); const a = document.createElement('a');
        a.href = url; a.download = data.filename; document.body.appendChild(a); a.click();
        document.body.removeChild(a); URL.revokeObjectURL(url);
      } else {
        const fileUri = FileSystem.documentDirectory + data.filename;
        await FileSystem.writeAsStringAsync(fileUri, data.ea_code, { encoding: FileSystem.EncodingType.UTF8 });
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(fileUri, { mimeType: 'text/plain' });
      }
      Alert.alert('Downloaded!', `${data.filename}\n\n${(data.instructions || []).join('\n')}`);
    } catch (e) { Alert.alert('Error', 'Failed to download'); }
    finally { setAutoTradeLoading(false); }
  };

  const pickImage = async () => { triggerHaptic(); const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync(); if (status !== 'granted') return; const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 }); if (!r.canceled && r.assets[0]) setCapturedImage(r.assets[0].uri); };
  const takePhoto = async () => { triggerHaptic(); const { status } = await ImagePicker.requestCameraPermissionsAsync(); if (status !== 'granted') return; const r = await ImagePicker.launchCameraAsync({ quality: 0.7 }); if (!r.canceled && r.assets[0]) setCapturedImage(r.assets[0].uri); };
  const getDirectionColor = (d: string) => d === 'BUY' ? '#22c55e' : '#ef4444';
  const getConfColor = (c: number) => c >= 95 ? '#22c55e' : c >= 85 ? '#f59e0b' : '#ef4444';

  // ==================== AGENT SELECTION GRID ====================
  if (activeView === 'agents') {
    return (
      <SafeAreaView style={s.container} edges={['top']}>
        <View style={s.header}>
          <Text style={s.headerTitle}>AI Trading Agents</Text>
          <Text style={s.headerSub}>Select your 1000+ IQ agent</Text>
        </View>
        <ScrollView style={s.content} contentContainerStyle={s.agentGrid}>
          {agents.map((agent) => (
            <TouchableOpacity key={agent.id} style={[s.agentCard, { borderColor: agent.color + '60' }]} onPress={() => selectAgent(agent)} activeOpacity={0.8}>
              <View style={s.agentCardTop}>
                <View style={[s.agentIcon, { backgroundColor: agent.color + '20' }]}>
                  <Ionicons name={agent.icon as any} size={28} color={agent.color} />
                </View>
                <View style={s.agentIqBadge}>
                  <Text style={[s.agentIqText, { color: agent.color }]}>{agent.iq}</Text>
                  <Text style={s.agentIqLabel}>IQ</Text>
                </View>
              </View>
              <Text style={s.agentName}>{agent.name}</Text>
              <Text style={s.agentTitle}>{agent.title}</Text>
              <Text style={s.agentDesc} numberOfLines={2}>{agent.description}</Text>
              <View style={s.agentStats}>
                <View style={[s.winBadge, { backgroundColor: '#22c55e20' }]}>
                  <Text style={s.winText}>{agent.win_rate}% Win</Text>
                </View>
                <Text style={s.agentSpecialty}>{agent.specialty}</Text>
              </View>
            </TouchableOpacity>
          ))}
          {agents.length === 0 && (
            <View style={s.loadingCenter}>
              <ActivityIndicator size="large" color="#6366f1" />
              <Text style={s.loadingText}>Loading Elite Agents...</Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ==================== AGENT DASHBOARD ====================
  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {/* Agent Header */}
      <View style={[s.agentHeader, { borderBottomColor: (selectedAgent?.color || '#6366f1') + '30' }]}>
        <TouchableOpacity style={s.backBtn} onPress={() => { setActiveView('agents'); triggerHaptic(); }}>
          <Ionicons name="chevron-back" size={24} color="#ffffff" />
        </TouchableOpacity>
        <View style={[s.agentHeaderIcon, { backgroundColor: (selectedAgent?.color || '#6366f1') + '20' }]}>
          <Ionicons name={(selectedAgent?.icon || 'flash') as any} size={22} color={selectedAgent?.color || '#6366f1'} />
        </View>
        <View style={s.agentHeaderInfo}>
          <Text style={s.agentHeaderName}>{selectedAgent?.name || 'APEX'}</Text>
          <Text style={[s.agentHeaderTitle, { color: selectedAgent?.color }]}>{selectedAgent?.title}</Text>
        </View>
        <Animated.View style={[s.iqCircle, { borderColor: selectedAgent?.color, transform: [{ scale: pulseAnim }] }]}>
          <Text style={[s.iqNumber, { color: selectedAgent?.color }]}>{selectedAgent?.iq}</Text>
          <Text style={s.iqLabel}>IQ</Text>
        </Animated.View>
      </View>

      {/* Sub-tabs */}
      <View style={s.subTabs}>
        {[
          { id: 'signals', label: 'Signals', icon: 'pulse' },
          { id: 'camera', label: 'Camera', icon: 'camera' },
          { id: 'autotrade', label: 'Auto-Trade', icon: 'rocket' },
        ].map(tab => (
          <TouchableOpacity key={tab.id}
            style={[s.subTab, activeView === tab.id && { backgroundColor: selectedAgent?.color || '#6366f1' }]}
            onPress={() => { setActiveView(tab.id as any); triggerHaptic(); }}>
            <Ionicons name={tab.icon as any} size={16} color={activeView === tab.id ? '#fff' : '#6b7280'} />
            <Text style={[s.subTabText, activeView === tab.id && { color: '#fff' }]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ===== SIGNALS VIEW ===== */}
      {activeView === 'signals' && (
        <ScrollView style={s.content} contentContainerStyle={s.contentPad}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); generateSignals(); }} tintColor={selectedAgent?.color} />}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tfRow}>
            {['M1', 'M5', 'M15', 'H1', 'H4', 'D1'].map(tf => (
              <TouchableOpacity key={tf} style={[s.tfChip, timeframe === tf && { backgroundColor: selectedAgent?.color }]}
                onPress={() => { setTimeframe(tf); triggerHaptic(); }}>
                <Text style={[s.tfText, timeframe === tf && { color: '#fff' }]}>{tf}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TouchableOpacity style={[s.genBtn, { backgroundColor: selectedAgent?.color }]} onPress={generateSignals} disabled={loading}>
            {loading ? (
              <View style={s.loadRow}><ActivityIndicator color="#fff" /><Text style={s.genText}>{selectedAgent?.name} Scanning...</Text></View>
            ) : (
              <><Ionicons name="flash" size={20} color="#fff" /><Text style={s.genText}>Generate {selectedAgent?.name} Signals</Text></>
            )}
          </TouchableOpacity>

          {marketOverview ? (
            <View style={s.overviewCard}>
              <View style={s.overviewHeader}>
                <Ionicons name={(selectedAgent?.icon || 'flash') as any} size={16} color={selectedAgent?.color} />
                <Text style={[s.overviewAgent, { color: selectedAgent?.color }]}>{selectedAgent?.name} Analysis</Text>
                {agentConfidence > 0 && <Text style={s.overviewConf}>{agentConfidence}% IQ</Text>}
              </View>
              <Text style={s.overviewText}>{marketOverview}</Text>
            </View>
          ) : null}

          {signals.map((sig) => (
            <TouchableOpacity key={sig.id} style={[s.sigCard, { borderLeftColor: getDirectionColor(sig.direction), borderLeftWidth: 4 }]}
              onPress={() => { setSelectedSignal(sig); triggerHaptic(); }}>
              <View style={s.sigTop}>
                <View>
                  <Text style={s.sigSymbol}>{sig.symbol}</Text>
                  <View style={[s.dirBadge, { backgroundColor: getDirectionColor(sig.direction) + '20' }]}>
                    <Ionicons name={sig.direction === 'BUY' ? 'arrow-up' : 'arrow-down'} size={14} color={getDirectionColor(sig.direction)} />
                    <Text style={[s.dirText, { color: getDirectionColor(sig.direction) }]}>{sig.direction}</Text>
                  </View>
                </View>
                <View style={s.confCircle}>
                  <Text style={[s.confNum, { color: getConfColor(sig.confidence) }]}>{sig.confidence}%</Text>
                </View>
              </View>
              <View style={s.priceRow}>
                <View style={s.priceBox}><Text style={s.pLabel}>Entry</Text><Text style={s.pValue}>{sig.entry_price}</Text></View>
                <View style={s.priceBox}><Text style={[s.pLabel, { color: '#ef4444' }]}>SL</Text><Text style={[s.pValue, { color: '#ef4444' }]}>{sig.stop_loss}</Text></View>
                <View style={s.priceBox}><Text style={[s.pLabel, { color: '#22c55e' }]}>TP1</Text><Text style={[s.pValue, { color: '#22c55e' }]}>{sig.take_profit_1}</Text></View>
                <View style={s.priceBox}><Text style={[s.pLabel, { color: '#22c55e' }]}>TP2</Text><Text style={[s.pValue, { color: '#22c55e' }]}>{sig.take_profit_2}</Text></View>
              </View>
              <View style={s.sigBottom}>
                <View style={s.rrBadge}><Text style={s.rrText}>R:R {sig.risk_reward}</Text></View>
                <Text style={s.sigTf}>{sig.timeframe}</Text>
                <Text style={s.sigMarket}>{sig.market_type}</Text>
              </View>
            </TouchableOpacity>
          ))}

          {signals.length === 0 && !loading && (
            <View style={s.empty}>
              <Ionicons name={(selectedAgent?.icon || 'flash') as any} size={60} color={selectedAgent?.color || '#f59e0b'} />
              <Text style={s.emptyTitle}>{selectedAgent?.name} Ready</Text>
              <Text style={s.emptyDesc}>{selectedAgent?.win_rate}% win rate • {selectedAgent?.iq} IQ</Text>
              <Text style={s.emptyHint}>Tap generate to activate</Text>
            </View>
          )}
        </ScrollView>
      )}

      {/* ===== CAMERA VIEW ===== */}
      {activeView === 'camera' && (
        <ScrollView style={s.content} contentContainerStyle={s.contentPad}>
          <View style={s.camHeader}>
            <Ionicons name="scan" size={32} color={selectedAgent?.color} />
            <Text style={s.camTitle}>Chart Scanner</Text>
            <Text style={s.camSub}>Capture your screen → {selectedAgent?.name} analyzes it</Text>
          </View>
          <View style={s.camBtns}>
            <TouchableOpacity style={[s.camBtn, { backgroundColor: '#22c55e' }]} onPress={takePhoto}>
              <Ionicons name="camera" size={22} color="#fff" /><Text style={s.camBtnText}>Camera</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.camBtn, { backgroundColor: selectedAgent?.color || '#6366f1' }]} onPress={pickImage}>
              <Ionicons name="images" size={22} color="#fff" /><Text style={s.camBtnText}>Gallery</Text>
            </TouchableOpacity>
          </View>
          {capturedImage && (
            <View style={s.imgPreview}>
              <Image source={{ uri: capturedImage }} style={s.previewImg} />
              <TouchableOpacity style={s.removeImg} onPress={() => setCapturedImage(null)}>
                <Ionicons name="close-circle" size={26} color="#ef4444" />
              </TouchableOpacity>
            </View>
          )}
          <TextInput style={s.input} placeholder="Symbol (optional)" placeholderTextColor="#6b7280" value={chartSymbol} onChangeText={setChartSymbol} />
          <TextInput style={[s.input, s.textArea]} placeholder="Describe what you see: candle patterns, support/resistance, indicators..." placeholderTextColor="#6b7280" value={chartDescription} onChangeText={setChartDescription} multiline />
          <TouchableOpacity style={[s.analyzeBtn, { backgroundColor: selectedAgent?.color }, analyzing && { opacity: 0.7 }]} onPress={analyzeChart} disabled={analyzing}>
            {analyzing ? <View style={s.loadRow}><ActivityIndicator color="#fff" /><Text style={s.genText}>Analyzing...</Text></View>
              : <><Ionicons name="sparkles" size={20} color="#fff" /><Text style={s.genText}>{selectedAgent?.name} Analyze</Text></>}
          </TouchableOpacity>
          {analysisResult && (
            <View style={[s.analysisCard, { borderColor: (selectedAgent?.color || '#6366f1') + '40' }]}>
              <View style={s.analysisHead}><Ionicons name="checkmark-circle" size={20} color="#22c55e" /><Text style={s.analysisTitle}>Analysis Complete</Text></View>
              {analysisResult.pattern_detected && <View style={[s.patternBadge, { backgroundColor: (selectedAgent?.color || '#6366f1') + '20' }]}><Text style={[s.patternText, { color: selectedAgent?.color }]}>{analysisResult.pattern_detected}</Text></View>}
              {analysisResult.signal && analysisResult.signal.direction !== 'HOLD' && (
                <View style={s.signalBox}>
                  <View style={[s.dirBadge, { backgroundColor: getDirectionColor(analysisResult.signal.direction) + '20', marginBottom: 12 }]}>
                    <Ionicons name={analysisResult.signal.direction === 'BUY' ? 'arrow-up' : 'arrow-down'} size={18} color={getDirectionColor(analysisResult.signal.direction)} />
                    <Text style={[s.dirText, { color: getDirectionColor(analysisResult.signal.direction), fontSize: 18, fontWeight: '800' }]}>{analysisResult.signal.direction}</Text>
                  </View>
                  <View style={s.priceRow}>
                    <View style={s.priceBox}><Text style={s.pLabel}>Entry</Text><Text style={s.pValue}>{analysisResult.signal.entry_price}</Text></View>
                    <View style={s.priceBox}><Text style={[s.pLabel, { color: '#ef4444' }]}>SL</Text><Text style={[s.pValue, { color: '#ef4444' }]}>{analysisResult.signal.stop_loss}</Text></View>
                    <View style={s.priceBox}><Text style={[s.pLabel, { color: '#22c55e' }]}>TP1</Text><Text style={[s.pValue, { color: '#22c55e' }]}>{analysisResult.signal.take_profit_1}</Text></View>
                    <View style={s.priceBox}><Text style={[s.pLabel, { color: '#22c55e' }]}>TP2</Text><Text style={[s.pValue, { color: '#22c55e' }]}>{analysisResult.signal.take_profit_2}</Text></View>
                  </View>
                </View>
              )}
              {analysisResult.reasoning && <View style={s.reasonBox}><Text style={s.reasonLabel}>AI Reasoning</Text><Text style={s.reasonText}>{analysisResult.reasoning}</Text></View>}
            </View>
          )}
        </ScrollView>
      )}

      {/* ===== AUTO-TRADE VIEW ===== */}
      {activeView === 'autotrade' && (
        <ScrollView style={s.content} contentContainerStyle={s.contentPad}>
          <View style={s.autoHead}>
            <View style={[s.autoIcon, { backgroundColor: (selectedAgent?.color || '#6366f1') + '20' }]}>
              <Ionicons name="rocket" size={36} color={selectedAgent?.color} />
            </View>
            <Text style={s.autoTitle}>{selectedAgent?.name} Auto-Trader</Text>
            <Text style={s.autoSub}>Download EA that trades automatically with {selectedAgent?.name}'s {selectedAgent?.iq} IQ intelligence</Text>
          </View>
          <View style={s.platformRow}>
            {(['MT4', 'MT5'] as const).map(p => (
              <TouchableOpacity key={p} style={[s.platCard, autoTradePlatform === p && { backgroundColor: selectedAgent?.color, borderColor: selectedAgent?.color }]}
                onPress={() => { setAutoTradePlatform(p); triggerHaptic(); }}>
                <Ionicons name="desktop-outline" size={26} color={autoTradePlatform === p ? '#fff' : '#6b7280'} />
                <Text style={[s.platName, autoTradePlatform === p && { color: '#fff' }]}>MetaTrader {p[2]}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={[s.dlBtn, { backgroundColor: '#22c55e' }, autoTradeLoading && { opacity: 0.7 }]} onPress={downloadAutoTrader} disabled={autoTradeLoading}>
            {autoTradeLoading ? <View style={s.loadRow}><ActivityIndicator color="#fff" /><Text style={s.genText}>Generating...</Text></View>
              : <><Ionicons name="download" size={22} color="#fff" /><Text style={s.genText}>Download {selectedAgent?.name} EA</Text></>}
          </TouchableOpacity>
          <View style={s.instrCard}>
            <Text style={s.instrTitle}>Setup Instructions</Text>
            {[`Download .${autoTradePlatform === 'MT4' ? 'mq4' : 'mq5'} file`, `Open MetaTrader ${autoTradePlatform[2]}`, 'File → Open Data Folder',
              `Copy to MQL${autoTradePlatform[2]}/Experts/`, `Restart MetaTrader ${autoTradePlatform[2]}`, 'Drag EA onto chart',
              'Enable "Allow Algo Trading"', `${selectedAgent?.name} will auto-trade!`].map((step, i) => (
              <View key={i} style={s.stepRow}>
                <View style={[s.stepNum, { backgroundColor: (selectedAgent?.color || '#6366f1') + '20' }]}>
                  <Text style={[s.stepNumText, { color: selectedAgent?.color }]}>{i + 1}</Text>
                </View>
                <Text style={s.stepText}>{step}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      {/* ===== SIGNAL DETAIL MODAL ===== */}
      <Modal visible={selectedSignal !== null} transparent animationType="slide" onRequestClose={() => setSelectedSignal(null)}>
        <View style={s.modalOverlay}>
          {selectedSignal && (
            <View style={s.detailModal}>
              <View style={s.modalHandle} />
              <View style={s.detailHead}>
                <View>
                  <Text style={s.detailSymbol}>{selectedSignal.symbol}</Text>
                  <View style={[s.dirBadge, { backgroundColor: getDirectionColor(selectedSignal.direction) + '20' }]}>
                    <Ionicons name={selectedSignal.direction === 'BUY' ? 'arrow-up' : 'arrow-down'} size={18} color={getDirectionColor(selectedSignal.direction)} />
                    <Text style={[s.dirText, { color: getDirectionColor(selectedSignal.direction), fontSize: 18, fontWeight: '800' }]}>{selectedSignal.direction}</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => setSelectedSignal(null)}><Ionicons name="close" size={24} color="#fff" /></TouchableOpacity>
              </View>
              <ScrollView>
                <View style={s.detailPrices}>
                  {[
                    { label: 'Entry Price', value: selectedSignal.entry_price, color: '#ffffff' },
                    { label: 'Stop Loss', value: selectedSignal.stop_loss, color: '#ef4444' },
                    { label: 'Take Profit 1', value: selectedSignal.take_profit_1, color: '#22c55e' },
                    { label: 'Take Profit 2', value: selectedSignal.take_profit_2, color: '#22c55e' },
                    { label: 'Take Profit 3', value: selectedSignal.take_profit_3, color: '#22c55e' },
                  ].map((p, i) => (
                    <View key={i} style={[s.detailPriceRow, i > 0 && { backgroundColor: p.color + '08' }]}>
                      <Text style={[s.detailPLabel, { color: p.color === '#ffffff' ? '#9ca3af' : p.color }]}>{p.label}</Text>
                      <Text style={[s.detailPValue, { color: p.color }]}>{p.value}</Text>
                    </View>
                  ))}
                </View>
                <View style={s.statsRow}>
                  <View style={s.stat}><Text style={[s.statVal, { color: getConfColor(selectedSignal.confidence) }]}>{selectedSignal.confidence}%</Text><Text style={s.statLbl}>Confidence</Text></View>
                  <View style={s.stat}><Text style={s.statVal}>{selectedSignal.risk_reward}</Text><Text style={s.statLbl}>Risk:Reward</Text></View>
                  <View style={s.stat}><Text style={s.statVal}>{selectedSignal.timeframe}</Text><Text style={s.statLbl}>Timeframe</Text></View>
                </View>
                <View style={s.reasonBox}><Text style={s.reasonLabel}>{selectedAgent?.name} Reasoning</Text><Text style={s.reasonText}>{selectedSignal.reasoning}</Text></View>
                <View style={s.indSection}>
                  <Text style={s.indLabel}>Indicators</Text>
                  <View style={s.indTags}>{selectedSignal.indicators.map((ind, i) => (
                    <View key={i} style={[s.indTag, { backgroundColor: (selectedAgent?.color || '#6366f1') + '15' }]}>
                      <Ionicons name="pulse" size={12} color={selectedAgent?.color || '#6366f1'} />
                      <Text style={[s.indTagText, { color: selectedAgent?.color || '#6366f1' }]}>{ind}</Text>
                    </View>
                  ))}</View>
                </View>
                <TouchableOpacity style={s.tvBtn} onPress={() => { const sym = selectedSignal.symbol.replace('/', ''); Linking.openURL(`https://www.tradingview.com/chart/?symbol=${sym}`); }}>
                  <Ionicons name="open-outline" size={18} color="#fff" /><Text style={s.tvBtnText}>View on TradingView</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a16' },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: '900', color: '#ffffff' },
  headerSub: { fontSize: 14, color: '#f59e0b', fontWeight: '600', marginTop: 4 },
  content: { flex: 1 },
  agentGrid: { paddingHorizontal: 16, paddingBottom: 30, flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  agentCard: {
    width: '47%', backgroundColor: '#13132a', borderRadius: 18, padding: 16, borderWidth: 1.5,
  },
  agentCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  agentIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  agentIqBadge: { alignItems: 'center' },
  agentIqText: { fontSize: 18, fontWeight: '900' },
  agentIqLabel: { fontSize: 9, color: '#6b7280', fontWeight: '700' },
  agentName: { fontSize: 16, fontWeight: '900', color: '#ffffff', letterSpacing: 1 },
  agentTitle: { fontSize: 11, color: '#9ca3af', marginTop: 2, fontWeight: '600' },
  agentDesc: { fontSize: 10, color: '#6b7280', marginTop: 6, lineHeight: 14 },
  agentStats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  winBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  winText: { fontSize: 10, color: '#22c55e', fontWeight: '800' },
  agentSpecialty: { fontSize: 9, color: '#6b7280', textTransform: 'uppercase', fontWeight: '700' },
  loadingCenter: { width: '100%', alignItems: 'center', paddingVertical: 60 },
  loadingText: { fontSize: 14, color: '#6b7280', marginTop: 12 },
  // Agent Dashboard Header
  agentHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#1e1e2e', justifyContent: 'center', alignItems: 'center' },
  agentHeaderIcon: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  agentHeaderInfo: { flex: 1 },
  agentHeaderName: { fontSize: 16, fontWeight: '900', color: '#ffffff', letterSpacing: 0.5 },
  agentHeaderTitle: { fontSize: 11, fontWeight: '600' },
  iqCircle: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  iqNumber: { fontSize: 18, fontWeight: '900' },
  iqLabel: { fontSize: 8, color: '#6b7280', fontWeight: '700' },
  // Sub tabs
  subTabs: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginVertical: 10 },
  subTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: '#1e1e2e' },
  subTabText: { fontSize: 12, fontWeight: '600', color: '#6b7280' },
  contentPad: { padding: 16, paddingBottom: 30 },
  // Timeframe
  tfRow: { maxHeight: 38, marginBottom: 12 },
  tfChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, backgroundColor: '#1e1e2e', marginRight: 8 },
  tfText: { fontSize: 12, color: '#9ca3af', fontWeight: '700' },
  // Generate
  genBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16, borderRadius: 14, marginBottom: 14 },
  genText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  loadRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // Overview
  overviewCard: { backgroundColor: '#13132a', borderRadius: 14, padding: 14, marginBottom: 14 },
  overviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  overviewAgent: { fontSize: 13, fontWeight: '700' },
  overviewConf: { fontSize: 11, color: '#6b7280', marginLeft: 'auto' },
  overviewText: { fontSize: 13, color: '#d1d5db', lineHeight: 20 },
  // Signal Card
  sigCard: { backgroundColor: '#13132a', borderRadius: 14, padding: 14, marginBottom: 10 },
  sigTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  sigSymbol: { fontSize: 18, fontWeight: '800', color: '#fff' },
  dirBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginTop: 4 },
  dirText: { fontSize: 13, fontWeight: '700' },
  confCircle: { alignItems: 'center' },
  confNum: { fontSize: 22, fontWeight: '900' },
  priceRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  priceBox: { flex: 1, backgroundColor: '#0a0a16', borderRadius: 8, padding: 8, alignItems: 'center' },
  pLabel: { fontSize: 9, color: '#9ca3af', fontWeight: '600', marginBottom: 3 },
  pValue: { fontSize: 12, color: '#fff', fontWeight: '700' },
  sigBottom: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rrBadge: { backgroundColor: 'rgba(99,102,241,0.15)', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 6 },
  rrText: { fontSize: 10, color: '#818cf8', fontWeight: '700' },
  sigTf: { fontSize: 10, color: '#6b7280' },
  sigMarket: { fontSize: 10, color: '#6b7280', textTransform: 'capitalize' },
  // Empty
  empty: { alignItems: 'center', paddingVertical: 50 },
  emptyTitle: { fontSize: 24, fontWeight: '800', color: '#fff', marginTop: 16 },
  emptyDesc: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  emptyHint: { fontSize: 13, color: '#4b5563', marginTop: 8 },
  // Camera
  camHeader: { alignItems: 'center', marginBottom: 20, gap: 6 },
  camTitle: { fontSize: 22, fontWeight: '700', color: '#fff' },
  camSub: { fontSize: 12, color: '#9ca3af', textAlign: 'center' },
  camBtns: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  camBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 12 },
  camBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  imgPreview: { marginBottom: 16, borderRadius: 14, overflow: 'hidden' },
  previewImg: { width: '100%', height: 220, borderRadius: 14 },
  removeImg: { position: 'absolute', top: 8, right: 8 },
  input: { backgroundColor: '#1e1e2e', borderRadius: 12, padding: 14, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#2e2e4e', marginBottom: 12 },
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  analyzeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16, borderRadius: 14, marginBottom: 16 },
  analysisCard: { backgroundColor: '#13132a', borderRadius: 16, padding: 18, borderWidth: 1 },
  analysisHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  analysisTitle: { fontSize: 15, fontWeight: '700', color: '#fff' },
  patternBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, alignSelf: 'flex-start', marginBottom: 12 },
  patternText: { fontSize: 13, fontWeight: '600' },
  signalBox: { backgroundColor: '#0a0a16', borderRadius: 12, padding: 14, marginBottom: 12 },
  reasonBox: { backgroundColor: '#0a0a16', borderRadius: 12, padding: 14, marginTop: 10 },
  reasonLabel: { fontSize: 12, color: '#9ca3af', fontWeight: '600', marginBottom: 8 },
  reasonText: { fontSize: 13, color: '#d1d5db', lineHeight: 20 },
  // Auto-trade
  autoHead: { alignItems: 'center', marginBottom: 24, gap: 8 },
  autoIcon: { width: 72, height: 72, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  autoTitle: { fontSize: 22, fontWeight: '800', color: '#fff' },
  autoSub: { fontSize: 12, color: '#9ca3af', textAlign: 'center', paddingHorizontal: 20 },
  platformRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  platCard: { flex: 1, alignItems: 'center', paddingVertical: 18, borderRadius: 14, backgroundColor: '#1e1e2e', borderWidth: 2, borderColor: '#2e2e4e', gap: 6 },
  platName: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
  dlBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 18, borderRadius: 14, marginBottom: 20 },
  instrCard: { backgroundColor: '#13132a', borderRadius: 16, padding: 20 },
  instrTitle: { fontSize: 16, fontWeight: '700', color: '#fff', marginBottom: 16 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  stepNum: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  stepNumText: { fontSize: 12, fontWeight: '700' },
  stepText: { flex: 1, fontSize: 13, color: '#d1d5db' },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'flex-end' },
  detailModal: { backgroundColor: '#1e1e2e', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '85%' },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#4b5563', alignSelf: 'center', marginBottom: 16 },
  detailHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  detailSymbol: { fontSize: 24, fontWeight: '900', color: '#fff', marginBottom: 6 },
  detailPrices: { gap: 4, marginBottom: 18 },
  detailPriceRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 14, borderRadius: 10, backgroundColor: '#0a0a16' },
  detailPLabel: { fontSize: 14, color: '#9ca3af', fontWeight: '600' },
  detailPValue: { fontSize: 16, fontWeight: '700' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 18 },
  stat: { alignItems: 'center' },
  statVal: { fontSize: 20, fontWeight: '900', color: '#fff' },
  statLbl: { fontSize: 10, color: '#6b7280', marginTop: 4 },
  indSection: { marginBottom: 16 },
  indLabel: { fontSize: 13, color: '#9ca3af', fontWeight: '600', marginBottom: 10 },
  indTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  indTag: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  indTagText: { fontSize: 11, fontWeight: '600' },
  tvBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#3b82f6', padding: 14, borderRadius: 12, marginBottom: 16 },
  tvBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
