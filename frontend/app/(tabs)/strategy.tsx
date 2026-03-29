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
    const magic = Math.floor(Math.random() * 900000) + 100000;
    const safeName = strategy.name.substring(0, 30).replace(/[^a-zA-Z0-9_ ]/g, '');
    
    const tfMap: Record<string, string> = {
      'M1': 'PERIOD_M1', 'M5': 'PERIOD_M5', 'M15': 'PERIOD_M15',
      'M30': 'PERIOD_M30', 'H1': 'PERIOD_H1', 'H4': 'PERIOD_H4', 'D1': 'PERIOD_D1', 'W1': 'PERIOD_W1'
    };

    if (isMT5) {
      return `//+------------------------------------------------------------------+
//|                         ${safeName}
//|                    AI Trading Institution
//|                         Platform: MetaTrader 5
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading-institution.com"
#property version   "4.00"
#property description "${strategy.description.substring(0, 150).replace(/"/g, "'")}"
#property strict

#include <Trade\\Trade.mqh>

// ==================== INPUT PARAMETERS ====================
input group "=== Risk Management ==="
input double InpLotSize       = 0.01;              // Lot Size
input double InpRiskPercent   = ${strategy.risk_management?.max_risk_per_trade?.replace('%', '') || '2.0'};  // Risk %
input int    InpStopLoss      = ${slPips};          // Stop Loss (pips)
input int    InpTakeProfit    = ${tpPips};          // Take Profit (pips)
input int    InpMaxTrades     = 3;                  // Max trades
input bool   InpUseAutoLot    = false;              // Auto lot sizing
input int    InpTrailStart    = 20;                 // Trail activation (pips)
input int    InpTrailStep     = 10;                 // Trail step (pips)

input group "=== Strategy ==="
input int    InpMagicNumber   = ${magic};            // Magic Number
input int    InpSlippage      = 10;                  // Max slippage
input ENUM_TIMEFRAMES InpTimeframe = ${tfMap[strategy.timeframe] || 'PERIOD_H1'}; // Timeframe

input group "=== Indicators ==="
input int    InpEMA_Fast      = 10;                  // Fast EMA
input int    InpEMA_Slow      = 30;                  // Slow EMA
input int    InpRSI_Period    = 14;                  // RSI Period
input int    InpRSI_BuyLevel  = 40;                  // RSI Buy level
input int    InpRSI_SellLevel = 60;                  // RSI Sell level

// ==================== GLOBALS ====================
CTrade trade;
int handleEmaFast, handleEmaSlow, handleRSI;
datetime lastBarTime;
double pipValue;
int pipDigits;

int OnInit()
{
   int digits = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);
   if(digits == 3 || digits == 5) { pipValue = SymbolInfoDouble(_Symbol, SYMBOL_POINT) * 10; pipDigits = digits - 1; }
   else { pipValue = SymbolInfoDouble(_Symbol, SYMBOL_POINT); pipDigits = digits; }

   trade.SetExpertMagicNumber(InpMagicNumber);
   trade.SetDeviationInPoints(InpSlippage);

   long fillType = SymbolInfoInteger(_Symbol, SYMBOL_FILLING_MODE);
   if((fillType & SYMBOL_FILLING_IOC) == SYMBOL_FILLING_IOC) trade.SetTypeFilling(ORDER_FILLING_IOC);
   else if((fillType & SYMBOL_FILLING_FOK) == SYMBOL_FILLING_FOK) trade.SetTypeFilling(ORDER_FILLING_FOK);
   else trade.SetTypeFilling(ORDER_FILLING_RETURN);

   handleEmaFast = iMA(_Symbol, InpTimeframe, InpEMA_Fast, 0, MODE_EMA, PRICE_CLOSE);
   handleEmaSlow = iMA(_Symbol, InpTimeframe, InpEMA_Slow, 0, MODE_EMA, PRICE_CLOSE);
   handleRSI = iRSI(_Symbol, InpTimeframe, InpRSI_Period, PRICE_CLOSE);

   if(handleEmaFast == INVALID_HANDLE || handleEmaSlow == INVALID_HANDLE || handleRSI == INVALID_HANDLE)
   { Print("ERROR: Indicator handles failed!"); return INIT_FAILED; }

   lastBarTime = 0;
   Print("=== ${safeName} v4.0 Started ===");
   return INIT_SUCCEEDED;
}

void OnDeinit(const int reason)
{
   if(handleEmaFast != INVALID_HANDLE) IndicatorRelease(handleEmaFast);
   if(handleEmaSlow != INVALID_HANDLE) IndicatorRelease(handleEmaSlow);
   if(handleRSI != INVALID_HANDLE) IndicatorRelease(handleRSI);
}

double CalcLots()
{
   if(!InpUseAutoLot) return InpLotSize;
   double bal = AccountInfoDouble(ACCOUNT_BALANCE);
   double risk = bal * InpRiskPercent / 100.0;
   double tickVal = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
   double tickSz = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   double lotStep = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   double minLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maxLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   if(tickVal <= 0) return InpLotSize;
   double slPts = InpStopLoss * pipValue / SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   double lots = risk / (slPts * tickVal / tickSz);
   lots = MathFloor(lots / lotStep) * lotStep;
   return NormalizeDouble(MathMax(minLot, MathMin(maxLot, lots)), 2);
}

int CountMyPositions()
{
   int count = 0;
   for(int i = PositionsTotal()-1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket > 0 && PositionSelectByTicket(ticket))
         if(PositionGetInteger(POSITION_MAGIC) == InpMagicNumber && PositionGetString(POSITION_SYMBOL) == _Symbol)
            count++;
   }
   return count;
}

void ManageTrailing()
{
   for(int i = PositionsTotal()-1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket <= 0 || !PositionSelectByTicket(ticket)) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      double openPx = PositionGetDouble(POSITION_PRICE_OPEN);
      double curSL = PositionGetDouble(POSITION_SL);
      double curTP = PositionGetDouble(POSITION_TP);
      long type = PositionGetInteger(POSITION_TYPE);
      if(type == POSITION_TYPE_BUY)
      {
         double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
         if((bid - openPx)/pipValue >= InpTrailStart)
         {
            double newSL = NormalizeDouble(bid - InpTrailStep * pipValue, pipDigits);
            if(newSL > curSL + pipValue) trade.PositionModify(ticket, newSL, curTP);
         }
      }
      else if(type == POSITION_TYPE_SELL)
      {
         double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
         if((openPx - ask)/pipValue >= InpTrailStart)
         {
            double newSL = NormalizeDouble(ask + InpTrailStep * pipValue, pipDigits);
            if(newSL < curSL - pipValue || curSL == 0) trade.PositionModify(ticket, newSL, curTP);
         }
      }
   }
}

void OnTick()
{
   ManageTrailing();

   datetime curBar = iTime(_Symbol, InpTimeframe, 0);
   if(curBar == lastBarTime) return;
   lastBarTime = curBar;

   if(CountMyPositions() >= InpMaxTrades) return;

   double emaF[3], emaS[3], rsi[3];
   ArraySetAsSeries(emaF, true);
   ArraySetAsSeries(emaS, true);
   ArraySetAsSeries(rsi, true);
   if(CopyBuffer(handleEmaFast, 0, 0, 3, emaF) < 3) return;
   if(CopyBuffer(handleEmaSlow, 0, 0, 3, emaS) < 3) return;
   if(CopyBuffer(handleRSI, 0, 0, 3, rsi) < 3) return;

   bool goldenCross = (emaF[1] > emaS[1] && emaF[2] <= emaS[2]);
   bool deathCross = (emaF[1] < emaS[1] && emaF[2] >= emaS[2]);
   bool bullish = (emaF[1] > emaS[1]);
   bool bearish = (emaF[1] < emaS[1]);
   bool rsiBuy = (rsi[1] < InpRSI_BuyLevel);
   bool rsiSell = (rsi[1] > InpRSI_SellLevel);

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double lots = CalcLots();

   // BUY: EMA cross OR (bullish trend + RSI confirmation)
   if(goldenCross || (bullish && rsiBuy))
   {
      double sl = NormalizeDouble(ask - InpStopLoss * pipValue, pipDigits);
      double tp = NormalizeDouble(ask + InpTakeProfit * pipValue, pipDigits);
      if(!trade.Buy(lots, _Symbol, ask, sl, tp, "${safeName} Buy"))
         Print("BUY FAILED: ", trade.ResultRetcodeDescription());
      else Print("BUY @ ", ask, " SL=", sl, " TP=", tp);
   }

   // SELL: EMA cross OR (bearish trend + RSI confirmation)
   if(deathCross || (bearish && rsiSell))
   {
      double sl = NormalizeDouble(bid + InpStopLoss * pipValue, pipDigits);
      double tp = NormalizeDouble(bid - InpTakeProfit * pipValue, pipDigits);
      if(!trade.Sell(lots, _Symbol, bid, sl, tp, "${safeName} Sell"))
         Print("SELL FAILED: ", trade.ResultRetcodeDescription());
      else Print("SELL @ ", bid, " SL=", sl, " TP=", tp);
   }
}
//+------------------------------------------------------------------+
`;
    } else {
      // MT4 version
      return `//+------------------------------------------------------------------+
//|                         ${safeName}
//|                    AI Trading Institution
//|                         Platform: MetaTrader 4
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading-institution.com"
#property version   "4.00"
#property strict
#property description "${strategy.description.substring(0, 150).replace(/"/g, "'")}"

extern double LotSize = 0.01;
extern double RiskPercent = ${strategy.risk_management?.max_risk_per_trade?.replace('%', '') || '2.0'};
extern int StopLossPips = ${slPips};
extern int TakeProfitPips = ${tpPips};
extern int MaxTrades = 3;
extern bool UseAutoLot = false;
extern int TrailStart = 20;
extern int TrailStep = 10;
extern int MagicNumber = ${magic};
extern int Slippage = 10;
extern int EMA_Fast = 10;
extern int EMA_Slow = 30;
extern int RSI_Period = 14;
extern int RSI_BuyLevel = 40;
extern int RSI_SellLevel = 60;

datetime lastBarTime;
double pipVal;

int OnInit()
{
   if(Digits == 3 || Digits == 5) pipVal = Point * 10;
   else pipVal = Point;
   lastBarTime = 0;
   Print("=== ${safeName} v4.0 Started ===");
   return INIT_SUCCEEDED;
}

void OnDeinit(const int reason) { Print("${safeName} stopped"); }

double CalcLots()
{
   if(!UseAutoLot) return LotSize;
   double bal = AccountBalance();
   double risk = bal * RiskPercent / 100.0;
   double tickVal = MarketInfo(Symbol(), MODE_TICKVALUE);
   double lotStep = MarketInfo(Symbol(), MODE_LOTSTEP);
   double minLot = MarketInfo(Symbol(), MODE_MINLOT);
   double maxLot = MarketInfo(Symbol(), MODE_MAXLOT);
   if(tickVal <= 0) return LotSize;
   double lots = risk / (StopLossPips * tickVal);
   lots = MathFloor(lots / lotStep) * lotStep;
   return NormalizeDouble(MathMax(minLot, MathMin(maxLot, lots)), 2);
}

int CountMyOrders()
{
   int count = 0;
   for(int i = OrdersTotal()-1; i >= 0; i--)
      if(OrderSelect(i, SELECT_BY_POS, MODE_TRADES))
         if(OrderMagicNumber() == MagicNumber && OrderSymbol() == Symbol()) count++;
   return count;
}

void ManageTrailing()
{
   for(int i = OrdersTotal()-1; i >= 0; i--)
   {
      if(!OrderSelect(i, SELECT_BY_POS, MODE_TRADES)) continue;
      if(OrderMagicNumber() != MagicNumber || OrderSymbol() != Symbol()) continue;
      double openPx = OrderOpenPrice();
      double curSL = OrderStopLoss();
      double curTP = OrderTakeProfit();
      if(OrderType() == OP_BUY)
      {
         if((Bid - openPx)/pipVal >= TrailStart)
         {
            double newSL = NormalizeDouble(Bid - TrailStep * pipVal, Digits);
            if(newSL > curSL + pipVal) OrderModify(OrderTicket(), openPx, newSL, curTP, 0, clrGreen);
         }
      }
      else if(OrderType() == OP_SELL)
      {
         if((openPx - Ask)/pipVal >= TrailStart)
         {
            double newSL = NormalizeDouble(Ask + TrailStep * pipVal, Digits);
            if(newSL < curSL - pipVal || curSL == 0) OrderModify(OrderTicket(), openPx, newSL, curTP, 0, clrRed);
         }
      }
   }
}

void OnTick()
{
   ManageTrailing();
   if(Time[0] == lastBarTime) return;
   lastBarTime = Time[0];
   if(CountMyOrders() >= MaxTrades) return;

   double emaF1 = iMA(Symbol(), 0, EMA_Fast, 0, MODE_EMA, PRICE_CLOSE, 1);
   double emaS1 = iMA(Symbol(), 0, EMA_Slow, 0, MODE_EMA, PRICE_CLOSE, 1);
   double emaF2 = iMA(Symbol(), 0, EMA_Fast, 0, MODE_EMA, PRICE_CLOSE, 2);
   double emaS2 = iMA(Symbol(), 0, EMA_Slow, 0, MODE_EMA, PRICE_CLOSE, 2);
   double rsiVal = iRSI(Symbol(), 0, RSI_Period, PRICE_CLOSE, 1);

   bool goldenCross = (emaF1 > emaS1 && emaF2 <= emaS2);
   bool deathCross = (emaF1 < emaS1 && emaF2 >= emaS2);
   bool bullish = (emaF1 > emaS1);
   bool bearish = (emaF1 < emaS1);
   bool rsiBuy = (rsiVal < RSI_BuyLevel);
   bool rsiSell = (rsiVal > RSI_SellLevel);

   double lots = CalcLots();

   if(goldenCross || (bullish && rsiBuy))
   {
      double sl = NormalizeDouble(Ask - StopLossPips * pipVal, Digits);
      double tp = NormalizeDouble(Ask + TakeProfitPips * pipVal, Digits);
      int ticket = OrderSend(Symbol(), OP_BUY, lots, Ask, Slippage, sl, tp, "${safeName} Buy", MagicNumber, 0, clrGreen);
      if(ticket > 0) Print("BUY #", ticket); else Print("BUY FAILED: ", GetLastError());
   }

   if(deathCross || (bearish && rsiSell))
   {
      double sl = NormalizeDouble(Bid + StopLossPips * pipVal, Digits);
      double tp = NormalizeDouble(Bid - TakeProfitPips * pipVal, Digits);
      int ticket = OrderSend(Symbol(), OP_SELL, lots, Bid, Slippage, sl, tp, "${safeName} Sell", MagicNumber, 0, clrRed);
      if(ticket > 0) Print("SELL #", ticket); else Print("SELL FAILED: ", GetLastError());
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
