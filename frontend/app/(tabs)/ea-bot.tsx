import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { EABotCard } from '../../src/components/EABotCard';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { generateEABot, getEABots, deleteEABot, getStrategies } from '../../src/services/api';
import { useAppStore } from '../../src/stores/appStore';
import { EABotRequest, Strategy } from '../../src/types';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const platforms = ['MT4', 'MT5'];
const timeframes = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'];
const defaultSymbols = ['EURUSD', 'GBPUSD', 'USDJPY', 'BTCUSD', 'XAUUSD', 'US30'];

export default function EABotScreen() {
  const { eaBots, setEABots, addEABot, removeEABot, strategies, setStrategies, preferredAIModel } = useAppStore();
  const [showForm, setShowForm] = useState(false);
  const [showCode, setShowCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingBots, setLoadingBots] = useState(true);
  
  // Form state
  const [platform, setPlatform] = useState<'MT4' | 'MT5'>('MT5');
  const [symbol, setSymbol] = useState('EURUSD');
  const [timeframe, setTimeframe] = useState('H1');
  const [lotSize, setLotSize] = useState('0.01');
  const [stopLoss, setStopLoss] = useState('50');
  const [takeProfit, setTakeProfit] = useState('100');
  const [maxTrades, setMaxTrades] = useState('5');
  const [selectedStrategy, setSelectedStrategy] = useState<string | null>(null);
  const [customDescription, setCustomDescription] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [botsResponse, strategiesResponse] = await Promise.all([
        getEABots(),
        getStrategies(),
      ]);
      setEABots(botsResponse.ea_bots);
      setStrategies(strategiesResponse.strategies);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoadingBots(false);
    }
  };

  const handleGenerateBot = async () => {
    setLoading(true);
    try {
      const request: EABotRequest = {
        platform,
        symbol,
        timeframe,
        lot_size: parseFloat(lotSize),
        stop_loss_pips: parseInt(stopLoss),
        take_profit_pips: parseInt(takeProfit),
        max_trades: parseInt(maxTrades),
        strategy_id: selectedStrategy || undefined,
        strategy_description: customDescription || undefined,
        ai_model: preferredAIModel,
      };
      
      const newBot = await generateEABot(request);
      addEABot(newBot);
      setShowForm(false);
      setCustomDescription('');
      setSelectedStrategy(null);
      Alert.alert('Success', 'EA Bot code generated successfully!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to generate EA Bot');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBot = async (id: string) => {
    Alert.alert(
      'Delete EA Bot',
      'Are you sure you want to delete this EA Bot?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteEABot(id);
              removeEABot(id);
            } catch (error) {
              Alert.alert('Error', 'Failed to delete EA Bot');
            }
          },
        },
      ]
    );
  };

  const handleDownloadFile = async (code: string, name: string, platform: string) => {
    try {
      const fileExtension = platform === 'MT4' ? 'mq4' : 'mq5';
      const fileName = `${name.replace(/[^a-zA-Z0-9]/g, '_')}.${fileExtension}`;
      
      if (Platform.OS === 'web') {
        // Web download
        const blob = new Blob([code], { type: 'text/plain' });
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
        
        await FileSystem.writeAsStringAsync(fileUri, code, {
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
    }
  };

  const selectedBot = eaBots.find(b => b.id === showCode);

  if (showCode && selectedBot) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.codeHeader}>
          <TouchableOpacity style={styles.backButton} onPress={() => setShowCode(null)}>
            <Ionicons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>
          <View style={styles.codeHeaderInfo}>
            <Text style={styles.codeTitle}>{selectedBot.name}</Text>
            <Text style={styles.codeSubtitle}>{selectedBot.platform} - {selectedBot.symbol}</Text>
          </View>
        </View>
        
        <View style={styles.codeActions}>
          <TouchableOpacity 
            style={styles.downloadFileButton}
            onPress={() => handleDownloadFile(selectedBot.code, selectedBot.name, selectedBot.platform)}
          >
            <Ionicons name="download" size={20} color="#ffffff" />
            <Text style={styles.downloadFileText}>Download .{selectedBot.platform === 'MT4' ? 'mq4' : 'mq5'} File</Text>
          </TouchableOpacity>
        </View>
        
        <ScrollView style={styles.codeContainer}>
          <Text style={styles.codeText}>{selectedBot.code}</Text>
        </ScrollView>

        <View style={styles.codeFooter}>
          <Ionicons name="information-circle" size={16} color="#6b7280" />
          <Text style={styles.codeInstructions}>
            Click "Download" to save as .{selectedBot.platform === 'MT4' ? 'mq4' : 'mq5'} file, then upload to MetaTrader
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView 
        style={styles.keyboardView} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>EA Bot</Text>
            <Text style={styles.subtitle}>MT4/MT5 Expert Advisors</Text>
          </View>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setShowForm(!showForm)}
          >
            <Ionicons name={showForm ? 'close' : 'add'} size={24} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Form */}
        {showForm && (
          <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
            <View style={styles.form}>
              {/* Platform Selector */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Platform</Text>
                <View style={styles.platformSelector}>
                  {platforms.map((p) => (
                    <TouchableOpacity
                      key={p}
                      style={[styles.platformButton, platform === p && styles.platformButtonActive]}
                      onPress={() => setPlatform(p as 'MT4' | 'MT5')}
                    >
                      <Text style={[styles.platformText, platform === p && styles.platformTextActive]}>
                        {p}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Symbol */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Symbol</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {defaultSymbols.map((s) => (
                    <TouchableOpacity
                      key={s}
                      style={[styles.optionButton, symbol === s && styles.optionButtonActive]}
                      onPress={() => setSymbol(s)}
                    >
                      <Text style={[styles.optionText, symbol === s && styles.optionTextActive]}>{s}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Timeframe */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Timeframe</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {timeframes.map((t) => (
                    <TouchableOpacity
                      key={t}
                      style={[styles.optionButton, timeframe === t && styles.optionButtonActive]}
                      onPress={() => setTimeframe(t)}
                    >
                      <Text style={[styles.optionText, timeframe === t && styles.optionTextActive]}>{t}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Parameters Row */}
              <View style={styles.paramRow}>
                <View style={styles.paramItem}>
                  <Text style={styles.fieldLabel}>Lot Size</Text>
                  <TextInput
                    style={styles.paramInput}
                    value={lotSize}
                    onChangeText={setLotSize}
                    keyboardType="decimal-pad"
                    placeholderTextColor="#6b7280"
                  />
                </View>
                <View style={styles.paramItem}>
                  <Text style={styles.fieldLabel}>SL (pips)</Text>
                  <TextInput
                    style={styles.paramInput}
                    value={stopLoss}
                    onChangeText={setStopLoss}
                    keyboardType="number-pad"
                    placeholderTextColor="#6b7280"
                  />
                </View>
                <View style={styles.paramItem}>
                  <Text style={styles.fieldLabel}>TP (pips)</Text>
                  <TextInput
                    style={styles.paramInput}
                    value={takeProfit}
                    onChangeText={setTakeProfit}
                    keyboardType="number-pad"
                    placeholderTextColor="#6b7280"
                  />
                </View>
                <View style={styles.paramItem}>
                  <Text style={styles.fieldLabel}>Max Trades</Text>
                  <TextInput
                    style={styles.paramInput}
                    value={maxTrades}
                    onChangeText={setMaxTrades}
                    keyboardType="number-pad"
                    placeholderTextColor="#6b7280"
                  />
                </View>
              </View>

              {/* Strategy Selection */}
              {strategies.length > 0 && (
                <View style={styles.fieldContainer}>
                  <Text style={styles.fieldLabel}>Use Existing Strategy (Optional)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <TouchableOpacity
                      style={[styles.strategyOption, !selectedStrategy && styles.strategyOptionActive]}
                      onPress={() => setSelectedStrategy(null)}
                    >
                      <Text style={[styles.strategyText, !selectedStrategy && styles.strategyTextActive]}>
                        Custom
                      </Text>
                    </TouchableOpacity>
                    {strategies.slice(0, 5).map((s) => (
                      <TouchableOpacity
                        key={s.id}
                        style={[styles.strategyOption, selectedStrategy === s.id && styles.strategyOptionActive]}
                        onPress={() => setSelectedStrategy(s.id)}
                      >
                        <Text style={[styles.strategyText, selectedStrategy === s.id && styles.strategyTextActive]} numberOfLines={1}>
                          {s.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* Custom Description */}
              {!selectedStrategy && (
                <View style={styles.fieldContainer}>
                  <Text style={styles.fieldLabel}>Strategy Description</Text>
                  <TextInput
                    style={styles.descriptionInput}
                    placeholder="Describe your trading strategy..."
                    placeholderTextColor="#6b7280"
                    value={customDescription}
                    onChangeText={setCustomDescription}
                    multiline
                    numberOfLines={3}
                  />
                </View>
              )}

              <TouchableOpacity
                style={[styles.generateButton, loading && styles.generateButtonDisabled]}
                onPress={handleGenerateBot}
                disabled={loading}
              >
                <Ionicons name="code-slash" size={20} color="#ffffff" />
                <Text style={styles.generateButtonText}>Generate EA Bot Code</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}

        {/* EA Bots List */}
        {!showForm && (
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {loadingBots ? (
              <LoadingSpinner message="Loading EA Bots..." />
            ) : eaBots.length > 0 ? (
              eaBots.map((bot) => (
                <EABotCard
                  key={bot.id}
                  bot={bot}
                  onPress={() => setShowCode(bot.id)}
                  onDelete={() => handleDeleteBot(bot.id)}
                />
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="code-slash-outline" size={64} color="#6b7280" />
                <Text style={styles.emptyTitle}>No EA Bots Yet</Text>
                <Text style={styles.emptyText}>
                  Generate AI-powered Expert Advisors for MetaTrader 4 & 5
                </Text>
              </View>
            )}
          </ScrollView>
        )}

        {loading && <LoadingSpinner fullScreen message="AI is generating your EA Bot..." />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d1a',
  },
  keyboardView: {
    flex: 1,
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
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#6366f1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  formContainer: {
    flex: 1,
  },
  form: {
    padding: 20,
  },
  fieldContainer: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 14,
    color: '#d1d5db',
    fontWeight: '600',
    marginBottom: 10,
  },
  platformSelector: {
    flexDirection: 'row',
    gap: 12,
  },
  platformButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: '#1e1e2e',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#2e2e4e',
  },
  platformButtonActive: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  platformText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#9ca3af',
  },
  platformTextActive: {
    color: '#ffffff',
  },
  optionButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#1e1e2e',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#2e2e4e',
  },
  optionButtonActive: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  optionText: {
    fontSize: 13,
    color: '#9ca3af',
    fontWeight: '600',
  },
  optionTextActive: {
    color: '#ffffff',
  },
  paramRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  paramItem: {
    flex: 1,
  },
  paramInput: {
    backgroundColor: '#1e1e2e',
    borderRadius: 10,
    padding: 12,
    color: '#ffffff',
    fontSize: 14,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: '#2e2e4e',
  },
  strategyOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#1e1e2e',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#2e2e4e',
    maxWidth: 150,
  },
  strategyOptionActive: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  strategyText: {
    fontSize: 13,
    color: '#9ca3af',
    fontWeight: '600',
  },
  strategyTextActive: {
    color: '#ffffff',
  },
  descriptionInput: {
    backgroundColor: '#1e1e2e',
    borderRadius: 12,
    padding: 16,
    color: '#ffffff',
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#2e2e4e',
  },
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6366f1',
    padding: 18,
    borderRadius: 14,
    gap: 10,
    marginTop: 8,
  },
  generateButtonDisabled: {
    opacity: 0.7,
  },
  generateButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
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
    paddingHorizontal: 40,
    lineHeight: 20,
  },
  codeHeader: {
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
  codeHeaderInfo: {
    flex: 1,
    marginLeft: 8,
  },
  codeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  codeSubtitle: {
    fontSize: 12,
    color: '#9ca3af',
  },
  shareButton: {
    padding: 8,
  },
  codeContainer: {
    flex: 1,
    backgroundColor: '#0a0a14',
    padding: 16,
  },
  codeText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 11,
    color: '#d1d5db',
    lineHeight: 18,
  },
  codeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#1e1e2e',
    borderTopWidth: 1,
    borderTopColor: '#2e2e4e',
    gap: 8,
  },
  codeInstructions: {
    flex: 1,
    fontSize: 12,
    color: '#9ca3af',
  },
  codeActions: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2e2e4e',
  },
  downloadFileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#22c55e',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 10,
  },
  downloadFileText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
});
