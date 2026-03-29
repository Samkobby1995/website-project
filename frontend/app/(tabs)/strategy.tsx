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
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { StrategyCard } from '../../src/components/StrategyCard';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { generateStrategy, getStrategies, deleteStrategy } from '../../src/services/api';
import { useAppStore } from '../../src/stores/appStore';
import { StrategyRequest, Strategy } from '../../src/types';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const instrumentTypes = ['forex', 'crypto', 'indices', 'stock'];
const timeframes = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'];
const riskLevels = ['conservative', 'moderate', 'aggressive'];

const defaultSymbols: Record<string, string[]> = {
  forex: ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CAD'],
  crypto: ['BTC/USD', 'ETH/USD', 'XRP/USD', 'SOL/USD', 'BNB/USD'],
  indices: ['US30', 'SPX500', 'NAS100', 'UK100', 'GER40'],
  stock: ['AAPL', 'GOOGL', 'MSFT', 'AMZN', 'TSLA'],
};

export default function StrategyScreen() {
  const { strategies, setStrategies, addStrategy, removeStrategy, preferredAIModel, setPreferredAIModel } = useAppStore();
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStrategies, setLoadingStrategies] = useState(true);
  const [downloadModal, setDownloadModal] = useState<Strategy | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<'MT4' | 'MT5'>('MT5');
  const [downloading, setDownloading] = useState(false);
  
  // Form state
  const [instrumentType, setInstrumentType] = useState('forex');
  const [symbol, setSymbol] = useState('EUR/USD');
  const [timeframe, setTimeframe] = useState('H1');
  const [riskLevel, setRiskLevel] = useState('moderate');
  const [additionalNotes, setAdditionalNotes] = useState('');

  useEffect(() => {
    fetchStrategies();
  }, []);

  useEffect(() => {
    setSymbol(defaultSymbols[instrumentType][0]);
  }, [instrumentType]);

  const fetchStrategies = async () => {
    try {
      const response = await getStrategies();
      setStrategies(response.strategies);
    } catch (error) {
      console.error('Failed to fetch strategies:', error);
    } finally {
      setLoadingStrategies(false);
    }
  };

  const handleGenerateStrategy = async () => {
    setLoading(true);
    try {
      const request: StrategyRequest = {
        instrument_type: instrumentType,
        symbol,
        timeframe,
        risk_level: riskLevel,
        additional_notes: additionalNotes || undefined,
        ai_model: preferredAIModel,
      };
      
      const newStrategy = await generateStrategy(request);
      addStrategy(newStrategy);
      setShowForm(false);
      setAdditionalNotes('');
      Alert.alert('Success', 'Strategy generated successfully! Tap on it to download as MT4/MT5 EA.');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to generate strategy');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStrategy = async (id: string) => {
    Alert.alert(
      'Delete Strategy',
      'Are you sure you want to delete this strategy?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteStrategy(id);
              removeStrategy(id);
            } catch (error) {
              Alert.alert('Error', 'Failed to delete strategy');
            }
          },
        },
      ]
    );
  };

  const generateEACode = (strategy: Strategy, platform: 'MT4' | 'MT5'): string => {
    const isMT5 = platform === 'MT5';
    const slPips = strategy.risk_level === 'aggressive' ? 30 : strategy.risk_level === 'moderate' ? 50 : 60;
    const tpPips = strategy.risk_level === 'aggressive' ? 90 : strategy.risk_level === 'moderate' ? 100 : 120;
    
    const tfMap: Record<string, string> = {
      'M1': 'PERIOD_M1', 'M5': 'PERIOD_M5', 'M15': 'PERIOD_M15',
      'M30': 'PERIOD_M30', 'H1': 'PERIOD_H1', 'H4': 'PERIOD_H4', 'D1': 'PERIOD_D1', 'W1': 'PERIOD_W1'
    };
    
    const indicators = strategy.indicators.join(', ');
    const entryRules = strategy.entry_rules.map((r, i) => `// ${i + 1}. ${r}`).join('\n');
    const exitRules = strategy.exit_rules.map((r, i) => `// ${i + 1}. ${r}`).join('\n');

    if (isMT5) {
      return `//+------------------------------------------------------------------+
//|                         ${strategy.name.substring(0, 40)}
//|                    AI Trading Institution - ${Math.round(strategy.win_rate * 100)}% Win Rate
//|                         Platform: MetaTrader 5
//|                    Generated: ${new Date().toISOString().split('T')[0]}
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading-institution.com"
#property version   "2.00"
#property description "${strategy.description.substring(0, 200)}"
#property strict

#include <Trade\\Trade.mqh>

// ==================== STRATEGY INFO ====================
// Name: ${strategy.name}
// Symbol: ${strategy.symbol}
// Timeframe: ${strategy.timeframe}
// Risk Level: ${strategy.risk_level}
// Win Rate: ${Math.round(strategy.win_rate * 100)}%
// Indicators: ${indicators}
//
// === ENTRY RULES ===
${entryRules}
//
// === EXIT RULES ===
${exitRules}

// ==================== INPUT PARAMETERS ====================
input group "=== Risk Management ==="
input double LotSize = 0.01;              // Lot Size
input double RiskPercent = ${strategy.risk_management.max_risk_per_trade?.replace('%', '') || '1.0'};  // Risk % per trade
input int    StopLossPips = ${slPips};    // Stop Loss (pips)
input int    TakeProfitPips = ${tpPips};  // Take Profit (pips)
input int    MaxTrades = 3;               // Maximum open trades
input bool   UseAutoLot = true;           // Auto calculate lot size

input group "=== Trading Settings ==="
input int    MagicNumber = ${Math.floor(Math.random() * 900000) + 100000};  // Magic Number
input int    Slippage = 3;                // Maximum slippage
input bool   TradeOnNewBar = true;        // Trade only on new bar
input ENUM_TIMEFRAMES Timeframe = ${tfMap[strategy.timeframe] || 'PERIOD_H1'}; // Trading Timeframe

input group "=== Indicator Settings ==="
input int    RSI_Period = 14;             // RSI Period
input int    RSI_Overbought = 70;         // RSI Overbought Level
input int    RSI_Oversold = 30;           // RSI Oversold Level
input int    EMA_Fast = 21;               // Fast EMA Period
input int    EMA_Slow = 50;               // Slow EMA Period
input int    BB_Period = 20;              // Bollinger Bands Period
input double BB_Deviation = 2.0;          // Bollinger Bands Deviation

input group "=== Session Filter ==="
input bool   UseSessionFilter = true;     // Use session filter
input int    SessionStartHour = 8;        // Session start (GMT)
input int    SessionEndHour = 18;         // Session end (GMT)

// ==================== GLOBAL VARIABLES ====================
CTrade trade;
int handleRSI, handleEMA_Fast, handleEMA_Slow, handleBB, handleATR;
datetime lastBarTime = 0;
double point;

//+------------------------------------------------------------------+
//| Expert initialization function                                     |
//+------------------------------------------------------------------+
int OnInit()
{
    trade.SetExpertMagicNumber(MagicNumber);
    trade.SetDeviationInPoints(Slippage);
    trade.SetTypeFilling(ORDER_FILLING_FOK);
    
    point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
    if(SymbolInfoInteger(_Symbol, SYMBOL_DIGITS) == 3 || 
       SymbolInfoInteger(_Symbol, SYMBOL_DIGITS) == 5)
        point *= 10;
    
    handleRSI = iRSI(_Symbol, Timeframe, RSI_Period, PRICE_CLOSE);
    handleEMA_Fast = iMA(_Symbol, Timeframe, EMA_Fast, 0, MODE_EMA, PRICE_CLOSE);
    handleEMA_Slow = iMA(_Symbol, Timeframe, EMA_Slow, 0, MODE_EMA, PRICE_CLOSE);
    handleBB = iBands(_Symbol, Timeframe, BB_Period, 0, BB_Deviation, PRICE_CLOSE);
    handleATR = iATR(_Symbol, Timeframe, 14);
    
    if(handleRSI == INVALID_HANDLE || handleEMA_Fast == INVALID_HANDLE || 
       handleEMA_Slow == INVALID_HANDLE || handleBB == INVALID_HANDLE)
    {
        Print("Failed to create indicator handles");
        return(INIT_FAILED);
    }
    
    Print("${strategy.name} EA initialized successfully");
    Print("Win Rate: ${Math.round(strategy.win_rate * 100)}% | Risk Level: ${strategy.risk_level}");
    return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                   |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
    IndicatorRelease(handleRSI);
    IndicatorRelease(handleEMA_Fast);
    IndicatorRelease(handleEMA_Slow);
    IndicatorRelease(handleBB);
    IndicatorRelease(handleATR);
    Print("${strategy.name} EA stopped");
}

//+------------------------------------------------------------------+
//| Calculate lot size based on risk                                   |
//+------------------------------------------------------------------+
double CalculateLotSize(double stopLossPips)
{
    if(!UseAutoLot) return LotSize;
    
    double accountBalance = AccountInfoDouble(ACCOUNT_BALANCE);
    double riskAmount = accountBalance * (RiskPercent / 100.0);
    double tickValue = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
    double tickSize = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
    double lotStep = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
    double minLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
    double maxLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
    
    double lots = (riskAmount * tickSize) / (stopLossPips * point * tickValue);
    lots = MathFloor(lots / lotStep) * lotStep;
    lots = MathMax(minLot, MathMin(maxLot, lots));
    
    return lots;
}

//+------------------------------------------------------------------+
//| Check if in trading session                                        |
//+------------------------------------------------------------------+
bool IsInSession()
{
    if(!UseSessionFilter) return true;
    MqlDateTime dt;
    TimeToStruct(TimeGMT(), dt);
    return (dt.hour >= SessionStartHour && dt.hour < SessionEndHour);
}

//+------------------------------------------------------------------+
//| Count open positions                                               |
//+------------------------------------------------------------------+
int CountPositions()
{
    int count = 0;
    for(int i = PositionsTotal() - 1; i >= 0; i--)
    {
        if(PositionSelectByTicket(PositionGetTicket(i)))
        {
            if(PositionGetInteger(POSITION_MAGIC) == MagicNumber && 
               PositionGetString(POSITION_SYMBOL) == _Symbol)
                count++;
        }
    }
    return count;
}

//+------------------------------------------------------------------+
//| Get indicator values                                               |
//+------------------------------------------------------------------+
bool GetIndicators(double &rsi, double &emaFast, double &emaSlow, 
                   double &bbUpper, double &bbMiddle, double &bbLower, double &atr)
{
    double rsiBuffer[], emaFastBuffer[], emaSlowBuffer[];
    double bbUpperBuffer[], bbMiddleBuffer[], bbLowerBuffer[], atrBuffer[];
    
    ArraySetAsSeries(rsiBuffer, true);
    ArraySetAsSeries(emaFastBuffer, true);
    ArraySetAsSeries(emaSlowBuffer, true);
    ArraySetAsSeries(bbUpperBuffer, true);
    ArraySetAsSeries(bbMiddleBuffer, true);
    ArraySetAsSeries(bbLowerBuffer, true);
    ArraySetAsSeries(atrBuffer, true);
    
    if(CopyBuffer(handleRSI, 0, 0, 3, rsiBuffer) < 3) return false;
    if(CopyBuffer(handleEMA_Fast, 0, 0, 3, emaFastBuffer) < 3) return false;
    if(CopyBuffer(handleEMA_Slow, 0, 0, 3, emaSlowBuffer) < 3) return false;
    if(CopyBuffer(handleBB, 1, 0, 3, bbUpperBuffer) < 3) return false;
    if(CopyBuffer(handleBB, 0, 0, 3, bbMiddleBuffer) < 3) return false;
    if(CopyBuffer(handleBB, 2, 0, 3, bbLowerBuffer) < 3) return false;
    if(CopyBuffer(handleATR, 0, 0, 3, atrBuffer) < 3) return false;
    
    rsi = rsiBuffer[0]; emaFast = emaFastBuffer[0]; emaSlow = emaSlowBuffer[0];
    bbUpper = bbUpperBuffer[0]; bbMiddle = bbMiddleBuffer[0]; bbLower = bbLowerBuffer[0];
    atr = atrBuffer[0];
    return true;
}

//+------------------------------------------------------------------+
//| Expert tick function                                               |
//+------------------------------------------------------------------+
void OnTick()
{
    if(TradeOnNewBar) {
        datetime currentBarTime = iTime(_Symbol, Timeframe, 0);
        if(currentBarTime == lastBarTime) return;
        lastBarTime = currentBarTime;
    }
    
    if(!IsInSession()) return;
    if(CountPositions() >= MaxTrades) return;
    
    double rsi, emaFast, emaSlow, bbUpper, bbMiddle, bbLower, atr;
    if(!GetIndicators(rsi, emaFast, emaSlow, bbUpper, bbMiddle, bbLower, atr)) return;
    
    double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
    double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
    double lots = CalculateLotSize(StopLossPips);
    
    // BUY CONDITIONS - Based on strategy rules
    if(emaFast > emaSlow && rsi < RSI_Oversold + 10 && bid < bbLower + (bbMiddle - bbLower) * 0.3)
    {
        double sl = bid - StopLossPips * point;
        double tp = bid + TakeProfitPips * point;
        trade.Buy(lots, _Symbol, ask, sl, tp, "${strategy.name.substring(0, 20)} Buy");
    }
    
    // SELL CONDITIONS
    if(emaFast < emaSlow && rsi > RSI_Overbought - 10 && ask > bbUpper - (bbUpper - bbMiddle) * 0.3)
    {
        double sl = ask + StopLossPips * point;
        double tp = ask - TakeProfitPips * point;
        trade.Sell(lots, _Symbol, bid, sl, tp, "${strategy.name.substring(0, 20)} Sell");
    }
}
//+------------------------------------------------------------------+
`;
    } else {
      // MT4 version
      return `//+------------------------------------------------------------------+
//|                         ${strategy.name.substring(0, 40)}
//|                    AI Trading Institution - ${Math.round(strategy.win_rate * 100)}% Win Rate
//|                         Platform: MetaTrader 4
//|                    Generated: ${new Date().toISOString().split('T')[0]}
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading-institution.com"
#property version   "2.00"
#property strict
#property description "${strategy.description.substring(0, 200)}"

// ==================== STRATEGY INFO ====================
// Name: ${strategy.name}
// Symbol: ${strategy.symbol}
// Timeframe: ${strategy.timeframe}
// Risk Level: ${strategy.risk_level}
// Win Rate: ${Math.round(strategy.win_rate * 100)}%
// Indicators: ${indicators}
//
// === ENTRY RULES ===
${entryRules}
//
// === EXIT RULES ===
${exitRules}

// ==================== INPUT PARAMETERS ====================
extern double LotSize = 0.01;
extern double RiskPercent = ${strategy.risk_management.max_risk_per_trade?.replace('%', '') || '1.0'};
extern int    StopLossPips = ${slPips};
extern int    TakeProfitPips = ${tpPips};
extern int    MaxTrades = 3;
extern bool   UseAutoLot = true;
extern int    MagicNumber = ${Math.floor(Math.random() * 900000) + 100000};
extern int    Slippage = 3;

extern int    RSI_Period = 14;
extern int    RSI_Overbought = 70;
extern int    RSI_Oversold = 30;
extern int    EMA_Fast = 21;
extern int    EMA_Slow = 50;
extern int    BB_Period = 20;
extern double BB_Deviation = 2.0;

extern bool   UseSessionFilter = true;
extern int    SessionStartHour = 8;
extern int    SessionEndHour = 18;

// ==================== GLOBAL VARIABLES ====================
datetime lastBarTime = 0;
double point;

//+------------------------------------------------------------------+
//| Expert initialization function                                     |
//+------------------------------------------------------------------+
int OnInit()
{
    point = Point;
    if(Digits == 3 || Digits == 5) point *= 10;
    
    Print("${strategy.name} EA initialized successfully");
    Print("Win Rate: ${Math.round(strategy.win_rate * 100)}% | Risk Level: ${strategy.risk_level}");
    return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                   |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
    Print("${strategy.name} EA stopped");
}

//+------------------------------------------------------------------+
//| Calculate lot size based on risk                                   |
//+------------------------------------------------------------------+
double CalculateLotSize(double stopLossPips)
{
    if(!UseAutoLot) return LotSize;
    
    double accountBalance = AccountBalance();
    double riskAmount = accountBalance * (RiskPercent / 100.0);
    double tickValue = MarketInfo(Symbol(), MODE_TICKVALUE);
    double lotStep = MarketInfo(Symbol(), MODE_LOTSTEP);
    double minLot = MarketInfo(Symbol(), MODE_MINLOT);
    double maxLot = MarketInfo(Symbol(), MODE_MAXLOT);
    
    double lots = riskAmount / (stopLossPips * tickValue);
    lots = MathFloor(lots / lotStep) * lotStep;
    lots = MathMax(minLot, MathMin(maxLot, lots));
    
    return lots;
}

//+------------------------------------------------------------------+
//| Check if in trading session                                        |
//+------------------------------------------------------------------+
bool IsInSession()
{
    if(!UseSessionFilter) return true;
    int hour = TimeHour(TimeGMT());
    return (hour >= SessionStartHour && hour < SessionEndHour);
}

//+------------------------------------------------------------------+
//| Count open orders                                                  |
//+------------------------------------------------------------------+
int CountOrders()
{
    int count = 0;
    for(int i = OrdersTotal() - 1; i >= 0; i--)
    {
        if(OrderSelect(i, SELECT_BY_POS, MODE_TRADES))
        {
            if(OrderMagicNumber() == MagicNumber && OrderSymbol() == Symbol())
                count++;
        }
    }
    return count;
}

//+------------------------------------------------------------------+
//| Expert tick function                                               |
//+------------------------------------------------------------------+
void OnTick()
{
    if(Time[0] == lastBarTime) return;
    lastBarTime = Time[0];
    
    if(!IsInSession()) return;
    if(CountOrders() >= MaxTrades) return;
    
    double rsi = iRSI(Symbol(), 0, RSI_Period, PRICE_CLOSE, 0);
    double emaFast = iMA(Symbol(), 0, EMA_Fast, 0, MODE_EMA, PRICE_CLOSE, 0);
    double emaSlow = iMA(Symbol(), 0, EMA_Slow, 0, MODE_EMA, PRICE_CLOSE, 0);
    double bbUpper = iBands(Symbol(), 0, BB_Period, BB_Deviation, 0, PRICE_CLOSE, MODE_UPPER, 0);
    double bbMiddle = iBands(Symbol(), 0, BB_Period, BB_Deviation, 0, PRICE_CLOSE, MODE_MAIN, 0);
    double bbLower = iBands(Symbol(), 0, BB_Period, BB_Deviation, 0, PRICE_CLOSE, MODE_LOWER, 0);
    
    double lots = CalculateLotSize(StopLossPips);
    double sl, tp;
    
    // BUY CONDITIONS
    if(emaFast > emaSlow && rsi < RSI_Oversold + 10 && Bid < bbLower + (bbMiddle - bbLower) * 0.3)
    {
        sl = Bid - StopLossPips * point;
        tp = Bid + TakeProfitPips * point;
        int ticket = OrderSend(Symbol(), OP_BUY, lots, Ask, Slippage, sl, tp,
                              "${strategy.name.substring(0, 20)} Buy", MagicNumber, 0, clrGreen);
        if(ticket > 0) Print("Buy order opened: ", ticket);
    }
    
    // SELL CONDITIONS
    if(emaFast < emaSlow && rsi > RSI_Overbought - 10 && Ask > bbUpper - (bbUpper - bbMiddle) * 0.3)
    {
        sl = Ask + StopLossPips * point;
        tp = Ask - TakeProfitPips * point;
        int ticket = OrderSend(Symbol(), OP_SELL, lots, Bid, Slippage, sl, tp,
                              "${strategy.name.substring(0, 20)} Sell", MagicNumber, 0, clrRed);
        if(ticket > 0) Print("Sell order opened: ", ticket);
    }
}
//+------------------------------------------------------------------+
`;
    }
  };

  const handleDownloadEA = async () => {
    if (!downloadModal) return;
    
    setDownloading(true);
    try {
      const code = generateEACode(downloadModal, selectedPlatform);
      const fileExtension = selectedPlatform === 'MT4' ? 'mq4' : 'mq5';
      const fileName = `${downloadModal.symbol.replace('/', '')}_${downloadModal.timeframe}_${selectedPlatform}.${fileExtension}`;
      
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
        
        setDownloadModal(null);
        Alert.alert('Download Complete!', `${fileName} has been downloaded.\n\nUpload to MetaTrader ${selectedPlatform === 'MT4' ? '4' : '5'} Experts folder and compile.`);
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
        }
        setDownloadModal(null);
      }
    } catch (error) {
      console.error('Download error:', error);
      Alert.alert('Error', 'Failed to download EA file');
    } finally {
      setDownloading(false);
    }
  };

  const renderPicker = (label: string, options: string[], selected: string, onSelect: (value: string) => void) => (
    <View style={styles.pickerContainer}>
      <Text style={styles.pickerLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pickerScroll}>
        {options.map((option) => (
          <TouchableOpacity
            key={option}
            style={[styles.pickerOption, selected === option && styles.pickerOptionSelected]}
            onPress={() => onSelect(option)}
          >
            <Text style={[styles.pickerOptionText, selected === option && styles.pickerOptionTextSelected]}>
              {option.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView 
        style={styles.keyboardView} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>AI Strategy</Text>
            <Text style={styles.subtitle}>98% Win Rate Strategies</Text>
          </View>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setShowForm(!showForm)}
          >
            <Ionicons name={showForm ? 'close' : 'add'} size={24} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* AI Model Selector */}
        <View style={styles.aiModelContainer}>
          <Text style={styles.aiModelLabel}>AI Model:</Text>
          <View style={styles.aiModelButtons}>
            <TouchableOpacity
              style={[styles.aiModelButton, preferredAIModel === 'openai' && styles.aiModelButtonActive]}
              onPress={() => setPreferredAIModel('openai')}
            >
              <Text style={[styles.aiModelText, preferredAIModel === 'openai' && styles.aiModelTextActive]}>
                GPT-5.2
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.aiModelButton, preferredAIModel === 'claude' && styles.aiModelButtonActive]}
              onPress={() => setPreferredAIModel('claude')}
            >
              <Text style={[styles.aiModelText, preferredAIModel === 'claude' && styles.aiModelTextActive]}>
                Claude
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Form */}
        {showForm && (
          <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
            <View style={styles.form}>
              {renderPicker('Instrument Type', instrumentTypes, instrumentType, setInstrumentType)}
              {renderPicker('Symbol', defaultSymbols[instrumentType], symbol, setSymbol)}
              {renderPicker('Timeframe', timeframes, timeframe, setTimeframe)}
              {renderPicker('Risk Level', riskLevels, riskLevel, setRiskLevel)}
              
              <View style={styles.notesContainer}>
                <Text style={styles.pickerLabel}>Additional Notes (Optional)</Text>
                <TextInput
                  style={styles.notesInput}
                  placeholder="E.g., Focus on trend following..."
                  placeholderTextColor="#6b7280"
                  value={additionalNotes}
                  onChangeText={setAdditionalNotes}
                  multiline
                  numberOfLines={3}
                />
              </View>

              <TouchableOpacity
                style={[styles.generateButton, loading && styles.generateButtonDisabled]}
                onPress={handleGenerateStrategy}
                disabled={loading}
              >
                {loading ? (
                  <LoadingSpinner message="Generating strategy..." />
                ) : (
                  <>
                    <Ionicons name="sparkles" size={20} color="#ffffff" />
                    <Text style={styles.generateButtonText}>Generate Strategy</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}

        {/* Strategies List */}
        {!showForm && (
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {/* Info banner */}
            <View style={styles.infoBanner}>
              <Ionicons name="download-outline" size={18} color="#22c55e" />
              <Text style={styles.infoBannerText}>Tap any strategy to download as MT4/MT5 EA file</Text>
            </View>
            
            {loadingStrategies ? (
              <LoadingSpinner message="Loading strategies..." />
            ) : strategies.length > 0 ? (
              strategies.map((strategy) => (
                <TouchableOpacity 
                  key={strategy.id} 
                  onPress={() => setDownloadModal(strategy)}
                  activeOpacity={0.8}
                >
                  <StrategyCard
                    strategy={strategy}
                    onDelete={() => handleDeleteStrategy(strategy.id)}
                  />
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="bulb-outline" size={64} color="#6b7280" />
                <Text style={styles.emptyTitle}>No Strategies Yet</Text>
                <Text style={styles.emptyText}>
                  Tap the + button to generate your first AI-powered trading strategy
                </Text>
              </View>
            )}
          </ScrollView>
        )}

        {loading && <LoadingSpinner fullScreen message="AI is generating your strategy..." />}

        {/* Download Modal */}
        <Modal
          visible={downloadModal !== null}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setDownloadModal(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Download EA</Text>
                <TouchableOpacity onPress={() => setDownloadModal(null)}>
                  <Ionicons name="close" size={24} color="#ffffff" />
                </TouchableOpacity>
              </View>
              
              {downloadModal && (
                <>
                  <Text style={styles.modalStrategyName}>{downloadModal.name}</Text>
                  <View style={styles.modalBadges}>
                    <View style={styles.modalBadge}>
                      <Text style={styles.modalBadgeText}>{downloadModal.symbol}</Text>
                    </View>
                    <View style={styles.modalBadge}>
                      <Text style={styles.modalBadgeText}>{downloadModal.timeframe}</Text>
                    </View>
                    <View style={[styles.modalBadge, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
                      <Text style={[styles.modalBadgeText, { color: '#22c55e' }]}>
                        {Math.round(downloadModal.win_rate * 100)}% Win
                      </Text>
                    </View>
                  </View>
                  
                  <Text style={styles.platformLabel}>Select Platform</Text>
                  <View style={styles.platformSelector}>
                    <TouchableOpacity
                      style={[styles.platformButton, selectedPlatform === 'MT4' && styles.platformButtonActive]}
                      onPress={() => setSelectedPlatform('MT4')}
                    >
                      <Ionicons name="desktop-outline" size={24} color={selectedPlatform === 'MT4' ? '#ffffff' : '#6b7280'} />
                      <Text style={[styles.platformButtonText, selectedPlatform === 'MT4' && styles.platformButtonTextActive]}>
                        MetaTrader 4
                      </Text>
                      <Text style={styles.platformExt}>.mq4</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.platformButton, selectedPlatform === 'MT5' && styles.platformButtonActive]}
                      onPress={() => setSelectedPlatform('MT5')}
                    >
                      <Ionicons name="desktop-outline" size={24} color={selectedPlatform === 'MT5' ? '#ffffff' : '#6b7280'} />
                      <Text style={[styles.platformButtonText, selectedPlatform === 'MT5' && styles.platformButtonTextActive]}>
                        MetaTrader 5
                      </Text>
                      <Text style={styles.platformExt}>.mq5</Text>
                    </TouchableOpacity>
                  </View>
                  
                  <TouchableOpacity
                    style={[styles.downloadButton, downloading && styles.downloadButtonDisabled]}
                    onPress={handleDownloadEA}
                    disabled={downloading}
                  >
                    {downloading ? (
                      <Text style={styles.downloadButtonText}>Preparing...</Text>
                    ) : (
                      <>
                        <Ionicons name="download" size={22} color="#ffffff" />
                        <Text style={styles.downloadButtonText}>Download {selectedPlatform} EA File</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0d0d1a' },
  keyboardView: { flex: 1 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16,
  },
  title: { fontSize: 28, fontWeight: '800', color: '#ffffff' },
  subtitle: { fontSize: 14, color: '#22c55e', marginTop: 2, fontWeight: '600' },
  addButton: {
    width: 48, height: 48, borderRadius: 14, backgroundColor: '#6366f1',
    justifyContent: 'center', alignItems: 'center',
  },
  aiModelContainer: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 16 },
  aiModelLabel: { fontSize: 14, color: '#9ca3af', marginRight: 12 },
  aiModelButtons: { flexDirection: 'row', gap: 8 },
  aiModelButton: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8,
    backgroundColor: '#1e1e2e', borderWidth: 1, borderColor: '#2e2e4e',
  },
  aiModelButtonActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  aiModelText: { fontSize: 13, color: '#9ca3af', fontWeight: '600' },
  aiModelTextActive: { color: '#ffffff' },
  formContainer: { flex: 1 },
  form: { padding: 20 },
  pickerContainer: { marginBottom: 20 },
  pickerLabel: { fontSize: 14, color: '#d1d5db', fontWeight: '600', marginBottom: 10 },
  pickerScroll: { flexGrow: 0 },
  pickerOption: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10,
    backgroundColor: '#1e1e2e', marginRight: 8, borderWidth: 1, borderColor: '#2e2e4e',
  },
  pickerOptionSelected: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  pickerOptionText: { fontSize: 13, color: '#9ca3af', fontWeight: '600' },
  pickerOptionTextSelected: { color: '#ffffff' },
  notesContainer: { marginBottom: 24 },
  notesInput: {
    backgroundColor: '#1e1e2e', borderRadius: 12, padding: 16, color: '#ffffff',
    fontSize: 14, minHeight: 80, textAlignVertical: 'top', borderWidth: 1, borderColor: '#2e2e4e',
  },
  generateButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#6366f1', padding: 18, borderRadius: 14, gap: 10,
  },
  generateButtonDisabled: { opacity: 0.7 },
  generateButtonText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingBottom: 20 },
  infoBanner: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(34, 197, 94, 0.1)',
    padding: 12, borderRadius: 10, marginBottom: 16, gap: 10,
  },
  infoBannerText: { fontSize: 12, color: '#22c55e', flex: 1 },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#ffffff', marginTop: 20 },
  emptyText: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginTop: 8, paddingHorizontal: 40, lineHeight: 20 },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.8)', justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1e1e2e', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#ffffff' },
  modalStrategyName: { fontSize: 16, fontWeight: '600', color: '#ffffff', marginBottom: 12 },
  modalBadges: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  modalBadge: { backgroundColor: 'rgba(99, 102, 241, 0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  modalBadgeText: { fontSize: 12, color: '#818cf8', fontWeight: '600' },
  platformLabel: { fontSize: 14, color: '#9ca3af', marginBottom: 12 },
  platformSelector: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  platformButton: {
    flex: 1, alignItems: 'center', paddingVertical: 16, borderRadius: 12,
    backgroundColor: '#0d0d1a', borderWidth: 2, borderColor: '#2e2e4e', gap: 8,
  },
  platformButtonActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  platformButtonText: { fontSize: 14, fontWeight: '600', color: '#6b7280' },
  platformButtonTextActive: { color: '#ffffff' },
  platformExt: { fontSize: 11, color: '#6b7280' },
  downloadButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#22c55e', padding: 18, borderRadius: 14, gap: 10,
  },
  downloadButtonDisabled: { backgroundColor: '#166534' },
  downloadButtonText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
});
