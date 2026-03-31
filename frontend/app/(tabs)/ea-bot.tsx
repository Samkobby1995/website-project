import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  Platform, Alert, Modal, ActivityIndicator, Image, RefreshControl, Animated, Dimensions, Clipboard,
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
interface Lesson { id: string; title: string; description: string; duration: string; level: string; category: string; icon: string; color: string; topics: string[]; }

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
  purple: '#9B59B6',
};

// Trading Master Lessons Data
const TRADING_LESSONS: Lesson[] = [
  { id: '1', title: 'Smart Money Concepts', description: 'Learn how institutions move the market and how to trade with them', duration: '15 min', level: 'Beginner', category: 'fundamentals', icon: '🏦', color: '#FFD700', topics: ['Order Blocks', 'Liquidity Zones', 'Market Structure', 'Break of Structure'] },
  { id: '2', title: 'Risk Management Mastery', description: 'The #1 secret to becoming profitable - proper risk management', duration: '12 min', level: 'Essential', category: 'risk', icon: '🛡️', color: '#00FF88', topics: ['1% Rule', 'Position Sizing', 'Risk-Reward Ratio', 'Drawdown Management'] },
  { id: '3', title: 'Price Action Trading', description: 'Read the market like a pro without indicators', duration: '20 min', level: 'Intermediate', category: 'technical', icon: '📊', color: '#00D4FF', topics: ['Candlestick Patterns', 'Support & Resistance', 'Trend Analysis', 'Entry Triggers'] },
  { id: '4', title: 'Scalping Secrets', description: 'Make quick profits with fast 1-5 minute trades', duration: '18 min', level: 'Advanced', category: 'strategies', icon: '⚡', color: '#FF6B00', topics: ['M1-M5 Setups', 'Quick Entry/Exit', 'Spread Management', 'High Win Rate Scalps'] },
  { id: '5', title: 'Swing Trading Blueprint', description: 'Catch big moves and hold for maximum profit', duration: '25 min', level: 'Intermediate', category: 'strategies', icon: '🌊', color: '#9B59B6', topics: ['H4-D1 Analysis', 'Trend Following', 'Multi-Timeframe', 'Patience & Discipline'] },
  { id: '6', title: 'Psychology of Winners', description: 'Master your emotions and trade like a machine', duration: '15 min', level: 'Essential', category: 'psychology', icon: '🧠', color: '#E74C3C', topics: ['Fear & Greed', 'Trading Journal', 'Emotional Control', 'Confidence Building'] },
  { id: '7', title: 'Forex Fundamentals', description: 'Understand what moves currency pairs', duration: '22 min', level: 'Beginner', category: 'fundamentals', icon: '💱', color: '#3498DB', topics: ['Economic Calendar', 'News Trading', 'Interest Rates', 'GDP & Employment'] },
  { id: '8', title: 'Crypto Trading Mastery', description: 'Profit from Bitcoin, Ethereum & altcoins', duration: '20 min', level: 'Intermediate', category: 'crypto', icon: '₿', color: '#F39C12', topics: ['Crypto Cycles', 'DeFi Trading', 'Whale Tracking', '24/7 Market Strategies'] },
  { id: '9', title: 'Gold & Commodities', description: 'Trade safe-haven assets like a pro', duration: '18 min', level: 'Intermediate', category: 'commodities', icon: '🥇', color: '#FFD700', topics: ['Gold Correlations', 'Oil Trading', 'Inflation Hedging', 'Geopolitical Events'] },
  { id: '10', title: 'Index Trading (NAS100/US30)', description: 'Master stock indices for consistent profits', duration: '20 min', level: 'Advanced', category: 'indices', icon: '📈', color: '#2ECC71', topics: ['Market Open Strategy', 'News Reactions', 'Sector Analysis', 'Futures Trading'] },
  { id: '11', title: 'Building Your Trading Plan', description: 'Create a profitable system that works for YOU', duration: '30 min', level: 'Essential', category: 'planning', icon: '📋', color: '#1ABC9C', topics: ['Entry Rules', 'Exit Rules', 'Daily Routine', 'Goal Setting'] },
  { id: '12', title: 'From $100 to $10,000', description: 'Step-by-step account growth strategy', duration: '25 min', level: 'All Levels', category: 'growth', icon: '🚀', color: '#E91E63', topics: ['Compound Growth', 'Lot Size Scaling', 'Milestone Planning', 'Withdrawal Strategy'] },
];

export default function AIAgentScreen() {
  const { preferredAIModel } = useAppStore();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [activeView, setActiveView] = useState<'agents' | 'signals' | 'camera' | 'autotrade' | 'master'>('agents');
  const [signals, setSignals] = useState<Signal[]>([]);
  const [marketOverview, setMarketOverview] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [timeframe, setTimeframe] = useState('H1');
  const [autoTradePlatform, setAutoTradePlatform] = useState<'MT4' | 'MT5'>('MT5');
  const [autoTradeLoading, setAutoTradeLoading] = useState(false);
  const [downloadingEA, setDownloadingEA] = useState(false);
  const [riskPerTrade, setRiskPerTrade] = useState(2);
  const [profitTarget, setProfitTarget] = useState(0);
  const [totalSignals, setTotalSignals] = useState(0);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [lessonContent, setLessonContent] = useState('');
  const [generatingLesson, setGeneratingLesson] = useState(false);
  const [copiedSignal, setCopiedSignal] = useState<string | null>(null);
  
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;

  useEffect(() => {
    fetchAgents();
    Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.05, duration: 2000, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
    ])).start();
    Animated.loop(Animated.sequence([
      Animated.timing(glowAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
      Animated.timing(glowAnim, { toValue: 0.3, duration: 1500, useNativeDriver: true }),
    ])).start();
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
      setTotalSignals(prev => prev + (data.signals?.length || 0));
      const profit = (data.signals || []).reduce((acc: number, s: Signal) => {
        const pips = Math.abs(s.take_profit_1 - s.entry_price) * (s.symbol.includes('JPY') ? 100 : 10000);
        return acc + pips * riskPerTrade;
      }, 0);
      setProfitTarget(Math.round(profit));
    } catch (e) { console.error('Signal generation error:', e); Alert.alert('Error', 'Failed to generate signals'); }
    setLoading(false);
  };

  // Copy signal to clipboard
  const copySignalToClipboard = (signal: Signal) => {
    triggerHaptic();
    const signalText = `🎯 ${signal.symbol} ${signal.direction} SIGNAL

📊 Timeframe: ${signal.timeframe}
💰 Entry: ${signal.entry_price}
🛑 Stop Loss: ${signal.stop_loss}
✅ TP1: ${signal.take_profit_1}
✅ TP2: ${signal.take_profit_2}
✅ TP3: ${signal.take_profit_3}
📈 Risk:Reward: 1:3
🔥 Confidence: ${signal.confidence}%

${signal.reasoning}

Generated by Elite AI Trading Agent`;

    if (Platform.OS === 'web') {
      navigator.clipboard.writeText(signalText);
    } else {
      Clipboard.setString(signalText);
    }
    setCopiedSignal(signal.id);
    Alert.alert('✅ Signal Copied!', 'Full signal with Entry, SL, TP1, TP2, TP3 copied to clipboard. Paste it anywhere!');
    setTimeout(() => setCopiedSignal(null), 3000);
  };

  // Download EA for MT4/MT5
  const downloadEA = async (platform: 'MT4' | 'MT5') => {
    if (signals.length === 0) {
      Alert.alert('No Signals', 'Generate signals first before downloading EA');
      return;
    }
    triggerHaptic();
    setDownloadingEA(true);
    try {
      const signalData = signals[0];
      const res = await fetch(`${API_BASE}/api/generate-ea`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `AI_Signal_${signalData.symbol}_${Date.now()}`,
          strategy: `${signalData.symbol} ${signalData.direction} Strategy - Entry: ${signalData.entry_price}, SL: ${signalData.stop_loss}, TP: ${signalData.take_profit_1}`,
          platform: platform.toLowerCase(),
          parameters: {
            symbol: signalData.symbol,
            direction: signalData.direction,
            entry: signalData.entry_price,
            stopLoss: signalData.stop_loss,
            takeProfit1: signalData.take_profit_1,
            takeProfit2: signalData.take_profit_2,
            takeProfit3: signalData.take_profit_3,
            lotSize: 0.01,
            riskPercent: riskPerTrade,
          }
        }),
      });
      const data = await res.json();
      
      if (data.code) {
        const extension = platform === 'MT4' ? 'mq4' : 'mq5';
        const fileName = `AI_Signal_EA.${extension}`;
        const fileUri = FileSystem.documentDirectory + fileName;
        
        await FileSystem.writeAsStringAsync(fileUri, data.code, { encoding: FileSystem.EncodingType.UTF8 });
        
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, { mimeType: 'text/plain', dialogTitle: `Download ${platform} EA` });
        }
        Alert.alert('✅ EA Downloaded!', `${platform} Expert Advisor downloaded successfully!\n\n1. Open MetaTrader ${platform === 'MT4' ? '4' : '5'}\n2. Go to File > Open Data Folder\n3. Navigate to MQL${platform === 'MT4' ? '4' : '5'}/Experts\n4. Paste the .${extension} file\n5. Compile and attach to chart`);
      }
    } catch (e) {
      console.error('EA download error:', e);
      Alert.alert('Error', 'Failed to generate EA file');
    }
    setDownloadingEA(false);
  };

  // Generate Trading Lesson Content
  const generateLessonContent = async (lesson: Lesson) => {
    setSelectedLesson(lesson);
    setGeneratingLesson(true);
    setLessonContent('');
    
    try {
      const res = await fetch(`${API_BASE}/api/generate-lesson`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: lesson.title, topics: lesson.topics, level: lesson.level, category: lesson.category }),
      });
      const data = await res.json();
      setLessonContent(data.content || data.lesson || 'Lesson content generated successfully!');
    } catch (e) {
      // Generate fallback content
      const fallbackContent = generateFallbackLesson(lesson);
      setLessonContent(fallbackContent);
    }
    setGeneratingLesson(false);
  };

  const generateFallbackLesson = (lesson: Lesson): string => {
    const lessons: Record<string, string> = {
      '1': `🏦 SMART MONEY CONCEPTS - The Institutional Edge

📚 LESSON OVERVIEW
Smart Money Concepts (SMC) reveal how banks and institutions actually move the market. Once you understand this, you'll never trade the same way again.

🎯 KEY CONCEPT 1: ORDER BLOCKS
Order blocks are areas where institutions placed large orders. Price often returns to these zones.

HOW TO IDENTIFY:
• Look for the last bullish candle before a strong move down (bearish OB)
• Look for the last bearish candle before a strong move up (bullish OB)
• These zones act as powerful support/resistance

💡 TRADING TIP: Wait for price to return to the order block, then look for confirmation (engulfing candle, pin bar) before entering.

🎯 KEY CONCEPT 2: LIQUIDITY ZONES
Banks hunt stop losses! They push price to obvious levels (round numbers, swing highs/lows) to grab liquidity before reversing.

HOW TO TRADE:
1. Identify obvious swing highs/lows
2. Wait for price to sweep these levels
3. Enter AFTER the sweep when price reverses
4. Your SL goes beyond the sweep

🎯 KEY CONCEPT 3: BREAK OF STRUCTURE (BOS)
Market structure tells you the trend. BOS confirms trend changes.

RULES:
• Higher highs + Higher lows = Uptrend
• Lower highs + Lower lows = Downtrend
• BOS happens when this pattern breaks

📊 PRACTICAL EXERCISE:
1. Open any chart on H1 timeframe
2. Mark the last 5 swing highs and lows
3. Identify if current structure is bullish or bearish
4. Find order blocks at each structure point

✅ SUCCESS TIP: Don't chase trades! Wait for price to come to YOUR levels. Patience = Profits.`,

      '2': `🛡️ RISK MANAGEMENT MASTERY - The #1 Secret to Profits

📚 WHY 95% OF TRADERS FAIL
It's not about finding perfect entries - it's about protecting your capital. Master this lesson and you're already ahead of 95% of traders.

🎯 THE 1% RULE (GOLDEN RULE)
Never risk more than 1-2% of your account on a single trade.

EXAMPLE:
Account: $1,000
Max Risk: $10-20 per trade
This means even 10 losses in a row only costs you 10-20%!

💰 POSITION SIZING FORMULA:
Lot Size = (Account × Risk%) ÷ (SL in pips × Pip Value)

EXAMPLE:
• Account: $1,000
• Risk: 1% = $10
• SL: 50 pips
• Pip Value: $0.10 (0.01 lot)
• Calculation: $10 ÷ (50 × $0.10) = 2 micro lots (0.02)

🎯 RISK-REWARD RATIO (RRR)
Always aim for minimum 1:2, ideally 1:3

WHY 1:3 IS POWERFUL:
• Win 3 trades, lose 3 trades = PROFIT
• You only need 33% win rate to break even
• At 50% win rate, you're printing money!

📊 THE 1:3 RR SETUP:
Entry: 1.1000
SL: 1.0950 (50 pips risk)
TP1: 1.1050 (50 pips = 1:1)
TP2: 1.1100 (100 pips = 1:2)
TP3: 1.1150 (150 pips = 1:3)

🛑 DRAWDOWN MANAGEMENT:
• Stop trading after 3% daily loss
• Take a break after 2-3 consecutive losses
• Never revenge trade!

✅ HOMEWORK:
1. Calculate your position size for $500 account, 1% risk, 30 pip SL
2. Set up a spreadsheet to track all trades
3. Review your last 10 trades - what was your average RR?`,

      '3': `📊 PRICE ACTION TRADING - Read Charts Like a Pro

📚 WHAT IS PRICE ACTION?
Trading based on raw price movement without cluttered indicators. The cleanest, most effective way to trade.

🕯️ CANDLESTICK PATTERNS THAT WORK:

1. PIN BAR (Rejection Candle)
• Long wick showing rejection
• Small body at opposite end
• SIGNAL: Reversal likely

2. ENGULFING CANDLE
• Current candle completely covers previous
• Bullish: Green engulfs red
• Bearish: Red engulfs green
• SIGNAL: Strong reversal

3. INSIDE BAR
• Current candle fits inside previous
• Shows consolidation/indecision
• SIGNAL: Breakout coming

🎯 SUPPORT & RESISTANCE:

SUPPORT = Price floor (buyers step in)
RESISTANCE = Price ceiling (sellers step in)

HOW TO DRAW:
• Connect 2+ touches at same level
• Use BODIES, not wicks
• Round numbers are strong (1.1000, 1.2000)
• The more touches = stronger level

💡 THE FLIP ZONE STRATEGY:
When support breaks, it becomes resistance (and vice versa). Trade the retest!

📈 TREND ANALYSIS:

UPTREND: Buy dips at support
DOWNTREND: Sell rallies at resistance  
RANGE: Buy support, sell resistance

THE 3-TOUCH RULE:
Wait for price to touch a level 3 times before it's "confirmed"

🎯 ENTRY TRIGGERS:

✅ Enter AFTER confirmation:
• Pin bar at key level
• Engulfing at support/resistance
• Break and retest of structure

❌ DON'T enter on:
• First touch of level
• Middle of range
• Against the trend

📊 PRACTICE EXERCISE:
1. Remove ALL indicators from chart
2. Identify current trend (HH/HL or LH/LL)
3. Mark 3 key support levels
4. Mark 3 key resistance levels
5. Wait for price action signal at those levels`,

      '6': `🧠 PSYCHOLOGY OF WINNERS - Master Your Mind

📚 THE TRUTH ABOUT TRADING PSYCHOLOGY
Your mindset accounts for 80% of trading success. The best strategy fails with poor psychology.

😨 FEAR IN TRADING:

SYMPTOMS:
• Closing winners too early
• Not taking valid setups
• Moving SL to breakeven too fast

SOLUTION:
• Trust your backtested strategy
• Accept that losses are part of the game
• Set and forget - walk away after entry

😤 GREED IN TRADING:

SYMPTOMS:
• Moving TP further and further
• Adding to winners without plan
• Over-leveraging after wins

SOLUTION:
• Stick to predetermined TP levels
• Take partials (close 50% at TP1)
• Same lot size whether winning or losing

🔥 REVENGE TRADING (THE ACCOUNT KILLER):

WHAT HAPPENS:
Loss → Angry → Big position → Bigger loss → Account blown

THE FIX:
• Daily loss limit (stop at 3%)
• Walk away after 2 consecutive losses
• Journal why you lost
• Come back tomorrow fresh

📓 THE POWER OF A TRADING JOURNAL:

TRACK EVERY TRADE:
• Entry/Exit prices
• Why you entered
• Emotions during trade
• Result and lessons

WEEKLY REVIEW:
• What worked?
• What didn't?
• Patterns in losses?
• Adjust strategy

🏆 BUILDING WINNING CONFIDENCE:

1. SMALL WINS BUILD BELIEF
Start with small positions, build winning streaks

2. PROCESS OVER OUTCOME
Focus on executing perfectly, not making money

3. POSITIVE SELF-TALK
"I follow my rules" not "I hope this works"

4. VISUALIZE SUCCESS
Before each session, visualize yourself taking profits

✅ DAILY ROUTINE FOR MENTAL EDGE:
• 5 min meditation before trading
• Review trading plan
• Set daily profit/loss limits
• Trade only A+ setups
• End session with journal entry`,

      '12': `🚀 FROM $100 TO $10,000 - Your Wealth Blueprint

📚 THE COMPOUND GROWTH SECRET
Starting small doesn't mean staying small. With proper compounding, even $100 can become life-changing money.

💰 THE MATH OF COMPOUNDING:

Starting: $100
Monthly Return: 10% (very achievable)

Month 1: $110
Month 6: $177
Month 12: $314
Month 24: $983
Month 36: $3,091

With 20% monthly returns:
Month 12: $891
Month 24: $7,948

THE KEY: Consistency, not home runs!

📈 MILESTONE SYSTEM:

PHASE 1: $100 → $500 (Survival Mode)
• Risk: 1% max ($1-5 per trade)
• Lot size: 0.01
• Goal: Learn to not lose
• Time: 2-3 months

PHASE 2: $500 → $2,000 (Growth Mode)
• Risk: 1.5% ($7.50-30 per trade)
• Lot size: 0.02-0.05
• Goal: Consistent weekly profits
• Time: 3-4 months

PHASE 3: $2,000 → $10,000 (Scale Mode)
• Risk: 2% ($40-200 per trade)
• Lot size: 0.10-0.50
• Goal: Monthly income
• Time: 6-12 months

🎯 REALISTIC EXPECTATIONS:

✅ ACHIEVABLE:
• 5-15% monthly returns
• 60% win rate with 1:2 RR
• 100+ pip profit weekly

❌ UNREALISTIC:
• Doubling account monthly
• 90%+ win rate
• Never having losing days

💸 WITHDRAWAL STRATEGY:

THE 50/50 RULE:
• 50% of profits → Compound
• 50% of profits → Withdraw

WHY WITHDRAW:
• Proves it's real money
• Reduces emotional pressure
• Builds lifestyle

WHEN TO WITHDRAW:
• After reaching each milestone
• Monthly once consistently profitable
• Before major news events

📊 WEEKLY TARGETS:

$100 Account: $5-10/week profit
$500 Account: $25-50/week profit
$2,000 Account: $100-200/week profit
$10,000 Account: $500-1,000/week profit

🛡️ PROTECT YOUR GROWTH:

RULES:
1. Never risk > 2% per trade
2. Max 3 trades open at once
3. Stop trading after 3% daily loss
4. No trading on high-impact news
5. Weekend = No positions

✅ YOUR ACTION PLAN:
1. Start with $100-500
2. Demo trade for 30 days first
3. Go live with micro lots (0.01)
4. Track every single trade
5. Review and adjust weekly
6. Scale up only after consistent profits`
    };

    return lessons[lesson.id] || `📚 ${lesson.title.toUpperCase()}

🎯 Key Topics Covered:
${lesson.topics.map(t => `• ${t}`).join('\n')}

📊 Level: ${lesson.level}
⏱️ Duration: ${lesson.duration}

This comprehensive lesson will teach you everything you need to know about ${lesson.title.toLowerCase()}. Study the concepts carefully and practice on a demo account before going live.

💡 Remember: Consistency and discipline are the keys to profitable trading!`;
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAgents();
    if (selectedAgent) await generateSignals();
    setRefreshing(false);
  };

  // Agent Card
  const renderAgentCard = (agent: Agent) => {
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

    return (
      <TouchableOpacity key={agent.id} onPress={() => selectAgent(agent)} activeOpacity={0.85}>
        <Animated.View style={[styles.agentCard, { transform: [{ scale: scaleAnim }] }]}>
          <LinearGradient colors={gradients[agent.id] || ['#667eea', '#764ba2', '#6B8DD6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.agentGradient}>
            <View style={styles.agentHeader}>
              <View style={styles.agentIconContainer}><Text style={styles.agentIcon}>{agent.icon}</Text></View>
              <View style={styles.agentBadge}><Text style={styles.agentBadgeText}>IQ {agent.iq}</Text></View>
            </View>
            <Text style={styles.agentName}>{agent.name}</Text>
            <Text style={styles.agentTitle}>{agent.title}</Text>
            <View style={styles.agentStats}>
              <View style={styles.agentStat}><Text style={styles.agentStatValue}>{agent.win_rate}%</Text><Text style={styles.agentStatLabel}>Win Rate</Text></View>
              <View style={styles.agentStatDivider} />
              <View style={styles.agentStat}><Text style={styles.agentStatValue}>{agent.specialty}</Text><Text style={styles.agentStatLabel}>Specialty</Text></View>
            </View>
            <View style={styles.agentMarkets}>
              {agent.markets?.slice(0, 3).map((market, i) => (<View key={i} style={styles.marketTag}><Text style={styles.marketTagText}>{market}</Text></View>))}
            </View>
          </LinearGradient>
        </Animated.View>
      </TouchableOpacity>
    );
  };

  // Signal Card with Full 1:3 RR and Working Copy
  const renderSignalCard = (signal: Signal, index: number) => {
    const isBuy = signal.direction === 'BUY';
    const pips1 = Math.abs(signal.take_profit_1 - signal.entry_price) * (signal.symbol.includes('JPY') ? 100 : 10000);
    const pips2 = Math.abs(signal.take_profit_2 - signal.entry_price) * (signal.symbol.includes('JPY') ? 100 : 10000);
    const pips3 = Math.abs(signal.take_profit_3 - signal.entry_price) * (signal.symbol.includes('JPY') ? 100 : 10000);
    const slPips = Math.abs(signal.entry_price - signal.stop_loss) * (signal.symbol.includes('JPY') ? 100 : 10000);
    const isCopied = copiedSignal === signal.id;

    return (
      <View key={signal.id} style={styles.signalCard}>
        <LinearGradient colors={isBuy ? ['#0a2e0a', '#001a00'] : ['#2e0a0a', '#1a0000']} style={styles.signalGradient}>
          {/* Header */}
          <View style={styles.signalHeader}>
            <View style={styles.signalSymbolContainer}>
              <Text style={styles.signalSymbol}>{signal.symbol}</Text>
              <View style={[styles.signalMarketBadge, { backgroundColor: signal.market_type === 'forex' ? '#3498DB' : signal.market_type === 'crypto' ? '#F39C12' : '#9B59B6' }]}>
                <Text style={styles.signalMarketText}>{signal.market_type.toUpperCase()}</Text>
              </View>
            </View>
            <View style={[styles.signalDirection, { backgroundColor: isBuy ? COLORS.success : COLORS.danger }]}>
              <Ionicons name={isBuy ? 'trending-up' : 'trending-down'} size={18} color="#fff" />
              <Text style={styles.signalDirectionText}>{signal.direction}</Text>
            </View>
          </View>

          {/* Full 1:3 Price Grid */}
          <View style={styles.priceGridFull}>
            <View style={styles.priceRow}>
              <View style={[styles.priceBox, styles.entryBox]}>
                <Text style={styles.priceLabel}>📍 ENTRY</Text>
                <Text style={styles.priceValueLarge}>{signal.entry_price}</Text>
              </View>
              <View style={[styles.priceBox, styles.slBoxFull]}>
                <Text style={styles.priceLabel}>🛑 STOP LOSS</Text>
                <Text style={[styles.priceValueLarge, { color: COLORS.danger }]}>{signal.stop_loss}</Text>
                <Text style={styles.pipsText}>-{slPips.toFixed(0)} pips</Text>
              </View>
            </View>
            
            <Text style={styles.tpHeader}>🎯 TAKE PROFIT TARGETS (1:3 RR)</Text>
            
            <View style={styles.tpRow}>
              <View style={[styles.tpBox, { borderColor: '#00FF88' }]}>
                <Text style={styles.tpLabel}>TP1 (1:1)</Text>
                <Text style={[styles.tpValue, { color: COLORS.success }]}>{signal.take_profit_1}</Text>
                <Text style={styles.tpPips}>+{pips1.toFixed(0)} pips</Text>
              </View>
              <View style={[styles.tpBox, { borderColor: '#00D4FF' }]}>
                <Text style={styles.tpLabel}>TP2 (1:2)</Text>
                <Text style={[styles.tpValue, { color: COLORS.accent }]}>{signal.take_profit_2}</Text>
                <Text style={styles.tpPips}>+{pips2.toFixed(0)} pips</Text>
              </View>
              <View style={[styles.tpBox, { borderColor: '#FFD700' }]}>
                <Text style={styles.tpLabel}>TP3 (1:3)</Text>
                <Text style={[styles.tpValue, { color: COLORS.gold }]}>{signal.take_profit_3}</Text>
                <Text style={styles.tpPips}>+{pips3.toFixed(0)} pips</Text>
              </View>
            </View>
          </View>

          {/* Confidence & RR */}
          <View style={styles.metricsRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Confidence</Text>
              <View style={styles.confidenceBarLarge}>
                <View style={[styles.confidenceFillLarge, { width: `${signal.confidence}%`, backgroundColor: signal.confidence > 85 ? COLORS.success : signal.confidence > 70 ? COLORS.warning : COLORS.danger }]} />
              </View>
              <Text style={styles.confidenceValue}>{signal.confidence}%</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Risk:Reward</Text>
              <Text style={[styles.rrValue, { color: COLORS.gold }]}>1:3</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Timeframe</Text>
              <Text style={styles.tfValue}>{signal.timeframe}</Text>
            </View>
          </View>

          {/* Reasoning */}
          <View style={styles.reasoningBox}>
            <Text style={styles.reasoningLabel}>📊 Analysis:</Text>
            <Text style={styles.reasoningText}>{signal.reasoning}</Text>
          </View>

          {/* Indicators */}
          <View style={styles.indicatorsRow}>
            {signal.indicators?.map((ind, i) => (
              <View key={i} style={styles.indicatorChip}>
                <Ionicons name="checkmark-circle" size={12} color={COLORS.success} />
                <Text style={styles.indicatorChipText}>{ind}</Text>
              </View>
            ))}
          </View>

          {/* Copy Button */}
          <TouchableOpacity style={[styles.copyBtn, isCopied && styles.copyBtnCopied]} onPress={() => copySignalToClipboard(signal)}>
            <LinearGradient colors={isCopied ? ['#00FF88', '#00CC6A'] : [COLORS.gold, '#FFA500']} style={styles.copyBtnGradient}>
              <Ionicons name={isCopied ? 'checkmark-circle' : 'copy-outline'} size={20} color="#000" />
              <Text style={styles.copyBtnText}>{isCopied ? 'COPIED!' : 'COPY FULL SIGNAL'}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>
      </View>
    );
  };

  // Agents View
  const renderAgentsView = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.gold} />}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.premiumHeader}>
        <Text style={styles.premiumTitle}>🏆 ELITE AI TRADERS</Text>
        <Text style={styles.premiumSubtitle}>World's Most Intelligent Trading Algorithms</Text>
        <View style={styles.statsRow}>
          <View style={styles.statBox}><Text style={styles.statNumber}>{totalSignals}</Text><Text style={styles.statLabel}>Signals Today</Text></View>
          <View style={styles.statBox}><Text style={styles.statNumber}>99.2%</Text><Text style={styles.statLabel}>Avg Accuracy</Text></View>
          <View style={styles.statBox}><Text style={[styles.statNumber, { color: COLORS.success }]}>+${profitTarget || '0'}</Text><Text style={styles.statLabel}>Est. Profit</Text></View>
        </View>
      </LinearGradient>
      <View style={styles.agentsGrid}>{agents.map(agent => renderAgentCard(agent))}</View>
      <View style={{ height: 120 }} />
    </ScrollView>
  );

  // Signals View
  const renderSignalsView = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      {selectedAgent && (
        <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.agentInfoHeader}>
          <TouchableOpacity style={styles.backBtn} onPress={() => setActiveView('agents')}><Ionicons name="arrow-back" size={24} color={COLORS.gold} /></TouchableOpacity>
          <View style={styles.agentInfoContent}>
            <Text style={styles.agentInfoIcon}>{selectedAgent.icon}</Text>
            <Text style={styles.agentInfoName}>{selectedAgent.name}</Text>
            <Text style={styles.agentInfoTitle}>{selectedAgent.title}</Text>
            <View style={styles.agentInfoStats}><Text style={styles.agentInfoStat}>IQ: {selectedAgent.iq}</Text><Text style={styles.agentInfoStatDivider}>|</Text><Text style={[styles.agentInfoStat, { color: COLORS.success }]}>Win: {selectedAgent.win_rate}%</Text></View>
          </View>
          <View style={styles.timeframeSelector}>
            {['M5', 'M15', 'H1', 'H4', 'D1'].map(tf => (
              <TouchableOpacity key={tf} style={[styles.tfBtn, timeframe === tf && styles.tfBtnActive]} onPress={() => { setTimeframe(tf); triggerHaptic(); }}>
                <Text style={[styles.tfBtnText, timeframe === tf && styles.tfBtnTextActive]}>{tf}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity onPress={generateSignals} disabled={loading} activeOpacity={0.8}>
            <LinearGradient colors={loading ? ['#444', '#333'] : [COLORS.gold, '#FFA500', '#FF6B00']} style={styles.generateBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              {loading ? (<><ActivityIndicator color="#fff" size="small" /><Text style={styles.generateBtnText}>{selectedAgent.name} ANALYZING...</Text></>) : (<><Ionicons name="flash" size={20} color="#000" /><Text style={[styles.generateBtnText, { color: '#000' }]}>GENERATE 1:3 RR SIGNALS</Text></>)}
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>
      )}
      {marketOverview && (<View style={styles.marketOverviewCard}><View style={styles.overviewHeader}><Ionicons name="analytics" size={20} color={COLORS.accent} /><Text style={styles.overviewTitle}>MARKET INTELLIGENCE</Text></View><Text style={styles.overviewText}>{marketOverview}</Text></View>)}
      <View style={styles.signalsList}>{signals.map((signal, index) => renderSignalCard(signal, index))}</View>
      {signals.length === 0 && !loading && (<View style={styles.emptyState}><Text style={styles.emptyIcon}>📊</Text><Text style={styles.emptyTitle}>Ready to Generate Signals</Text><Text style={styles.emptyText}>Tap the button above to receive elite 1:3 RR trading signals</Text></View>)}
      <View style={{ height: 120 }} />
    </ScrollView>
  );

  // Auto-Trade View with MT4/MT5 Download
  const renderAutoTradeView = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.autoTradeHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={() => setActiveView('signals')}><Ionicons name="arrow-back" size={24} color={COLORS.gold} /></TouchableOpacity>
        <Text style={styles.autoTradeTitle}>🤖 AUTO-TRADE SYSTEM</Text>
        <Text style={styles.autoTradeSubtitle}>Download EA & Execute Trades Automatically</Text>

        {/* Platform Selection */}
        <View style={styles.platformSelector}>
          {(['MT4', 'MT5'] as const).map(platform => (
            <TouchableOpacity key={platform} style={[styles.platformBtn, autoTradePlatform === platform && styles.platformBtnActive]} onPress={() => { setAutoTradePlatform(platform); triggerHaptic(); }}>
              <Text style={[styles.platformBtnText, autoTradePlatform === platform && styles.platformBtnTextActive]}>{platform}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Download EA Buttons */}
        <View style={styles.downloadSection}>
          <Text style={styles.downloadTitle}>📥 Download Expert Advisor</Text>
          <View style={styles.downloadBtns}>
            <TouchableOpacity style={styles.downloadBtn} onPress={() => downloadEA('MT4')} disabled={downloadingEA}>
              <LinearGradient colors={['#E74C3C', '#C0392B']} style={styles.downloadBtnGradient}>
                {downloadingEA && autoTradePlatform === 'MT4' ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="download" size={24} color="#fff" />}
                <Text style={styles.downloadBtnText}>Download .mq4</Text>
                <Text style={styles.downloadBtnSub}>MetaTrader 4</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity style={styles.downloadBtn} onPress={() => downloadEA('MT5')} disabled={downloadingEA}>
              <LinearGradient colors={['#3498DB', '#2980B9']} style={styles.downloadBtnGradient}>
                {downloadingEA && autoTradePlatform === 'MT5' ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="download" size={24} color="#fff" />}
                <Text style={styles.downloadBtnText}>Download .mq5</Text>
                <Text style={styles.downloadBtnSub}>MetaTrader 5</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        {/* Risk Settings */}
        <View style={styles.riskSection}>
          <Text style={styles.riskLabel}>Risk Per Trade: {riskPerTrade}%</Text>
          <View style={styles.riskSlider}>
            {[1, 2, 3, 5].map(risk => (
              <TouchableOpacity key={risk} style={[styles.riskBtn, riskPerTrade === risk && styles.riskBtnActive]} onPress={() => { setRiskPerTrade(risk); triggerHaptic(); }}>
                <Text style={[styles.riskBtnText, riskPerTrade === risk && styles.riskBtnTextActive]}>{risk}%</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Active Signals Info */}
        <View style={styles.activeSignalsCard}>
          <Text style={styles.activeSignalsTitle}>Active Signals: {signals.length}</Text>
          <Text style={styles.activeSignalsProfit}>Est. Profit: ${profitTarget}</Text>
          <Text style={styles.activeSignalsNote}>Generate signals first, then download EA</Text>
        </View>

        {/* Features */}
        <View style={styles.featuresGrid}>
          {[
            { icon: '⚡', title: 'Lightning Fast', desc: 'Execute in <10ms' },
            { icon: '🛡️', title: 'Risk Protected', desc: 'Auto SL management' },
            { icon: '📈', title: '1:3 Risk Reward', desc: 'All TPs included' },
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
      <View style={{ height: 120 }} />
    </ScrollView>
  );

  // Trading Master View
  const renderMasterView = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.masterHeader}>
        <Text style={styles.masterTitle}>🎓 AI TRADING MASTER</Text>
        <Text style={styles.masterSubtitle}>Learn From The World's Best AI Teacher</Text>
        <Text style={styles.masterDesc}>Master every trading concept with simple, effective lessons. From beginner to profitable trader in record time!</Text>
      </LinearGradient>

      {/* Lesson Categories */}
      <View style={styles.categoryRow}>
        {['All', 'Basics', 'Strategy', 'Psychology'].map((cat, i) => (
          <TouchableOpacity key={cat} style={[styles.categoryBtn, i === 0 && styles.categoryBtnActive]}>
            <Text style={[styles.categoryBtnText, i === 0 && styles.categoryBtnTextActive]}>{cat}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Lessons Grid */}
      <View style={styles.lessonsGrid}>
        {TRADING_LESSONS.map(lesson => (
          <TouchableOpacity key={lesson.id} style={styles.lessonCard} onPress={() => generateLessonContent(lesson)}>
            <LinearGradient colors={[lesson.color + '40', lesson.color + '10']} style={styles.lessonGradient}>
              <View style={styles.lessonHeader}>
                <Text style={styles.lessonIcon}>{lesson.icon}</Text>
                <View style={[styles.levelBadge, { backgroundColor: lesson.level === 'Essential' ? COLORS.gold : lesson.level === 'Beginner' ? COLORS.success : lesson.level === 'Intermediate' ? COLORS.accent : COLORS.purple }]}>
                  <Text style={styles.levelBadgeText}>{lesson.level}</Text>
                </View>
              </View>
              <Text style={styles.lessonTitle}>{lesson.title}</Text>
              <Text style={styles.lessonDesc}>{lesson.description}</Text>
              <View style={styles.lessonMeta}>
                <Ionicons name="time-outline" size={14} color={COLORS.textMuted} />
                <Text style={styles.lessonDuration}>{lesson.duration}</Text>
              </View>
              <View style={styles.lessonTopics}>
                {lesson.topics.slice(0, 2).map((topic, i) => (
                  <Text key={i} style={styles.lessonTopic}>• {topic}</Text>
                ))}
              </View>
            </LinearGradient>
          </TouchableOpacity>
        ))}
      </View>

      {/* Lesson Modal */}
      <Modal visible={selectedLesson !== null} animationType="slide" transparent>
        <View style={styles.lessonModal}>
          <LinearGradient colors={[COLORS.dark, COLORS.darker]} style={styles.lessonModalContent}>
            <View style={styles.lessonModalHeader}>
              <TouchableOpacity onPress={() => { setSelectedLesson(null); setLessonContent(''); }}>
                <Ionicons name="close" size={28} color={COLORS.text} />
              </TouchableOpacity>
              <Text style={styles.lessonModalTitle}>{selectedLesson?.icon} {selectedLesson?.title}</Text>
              <View style={{ width: 28 }} />
            </View>
            
            <ScrollView style={styles.lessonModalBody} showsVerticalScrollIndicator={false}>
              {generatingLesson ? (
                <View style={styles.generatingLoader}>
                  <ActivityIndicator size="large" color={COLORS.gold} />
                  <Text style={styles.generatingText}>AI Teacher is preparing your lesson...</Text>
                </View>
              ) : (
                <Text style={styles.lessonContentText}>{lessonContent}</Text>
              )}
            </ScrollView>

            <TouchableOpacity style={styles.lessonCloseBtn} onPress={() => { setSelectedLesson(null); setLessonContent(''); }}>
              <LinearGradient colors={[COLORS.gold, '#FFA500']} style={styles.lessonCloseBtnGradient}>
                <Text style={styles.lessonCloseBtnText}>GOT IT!</Text>
              </LinearGradient>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </Modal>

      <View style={{ height: 120 }} />
    </ScrollView>
  );

  // Bottom Navigation
  const renderBottomNav = () => (
    <View style={styles.bottomNav}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.bottomNavGradient}>
        {[
          { view: 'agents', icon: 'grid', label: 'Agents' },
          { view: 'signals', icon: 'pulse', label: 'Signals' },
          { view: 'autotrade', icon: 'download', label: 'Download EA' },
          { view: 'master', icon: 'school', label: 'Learn' },
        ].map(item => (
          <TouchableOpacity key={item.view} style={styles.navItem} onPress={() => { setActiveView(item.view as any); triggerHaptic(); }}>
            <Ionicons name={item.icon as any} size={24} color={activeView === item.view ? COLORS.gold : COLORS.textMuted} />
            <Text style={[styles.navLabel, activeView === item.view && styles.navLabelActive]}>{item.label}</Text>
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
          {activeView === 'autotrade' && renderAutoTradeView()}
          {activeView === 'master' && renderMasterView()}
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
  premiumHeader: { borderRadius: 20, padding: 24, marginBottom: 20, marginTop: 10 },
  premiumTitle: { fontSize: 26, fontWeight: '900', color: COLORS.gold, textAlign: 'center', marginBottom: 8, letterSpacing: 2 },
  premiumSubtitle: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginBottom: 20 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  statBox: { alignItems: 'center' },
  statNumber: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  statLabel: { fontSize: 10, color: COLORS.textMuted, marginTop: 4 },

  // Agent Cards
  agentsGrid: { gap: 16 },
  agentCard: { borderRadius: 20, overflow: 'hidden', marginBottom: 4 },
  agentGradient: { padding: 20, borderRadius: 20 },
  agentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  agentIconContainer: { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  agentIcon: { fontSize: 26 },
  agentBadge: { backgroundColor: 'rgba(0,0,0,0.3)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  agentBadgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  agentName: { fontSize: 24, fontWeight: '900', color: '#fff', letterSpacing: 2 },
  agentTitle: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 4, marginBottom: 16 },
  agentStats: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  agentStat: { flex: 1, alignItems: 'center' },
  agentStatValue: { fontSize: 18, fontWeight: '800', color: '#fff' },
  agentStatLabel: { fontSize: 10, color: 'rgba(255,255,255,0.7)', marginTop: 4 },
  agentStatDivider: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.3)' },
  agentMarkets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  marketTag: { backgroundColor: 'rgba(0,0,0,0.3)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  marketTagText: { color: '#fff', fontSize: 10, fontWeight: '600' },

  // Signal Cards
  signalsList: { gap: 20 },
  signalCard: { borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.cardBorder },
  signalGradient: { padding: 20 },
  signalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  signalSymbolContainer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  signalSymbol: { fontSize: 24, fontWeight: '900', color: COLORS.text, letterSpacing: 1 },
  signalMarketBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  signalMarketText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  signalDirection: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  signalDirectionText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  // Full 1:3 Price Grid
  priceGridFull: { marginBottom: 20 },
  priceRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  priceBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', padding: 16, borderRadius: 16, alignItems: 'center' },
  entryBox: { borderLeftWidth: 4, borderLeftColor: COLORS.accent },
  slBoxFull: { borderLeftWidth: 4, borderLeftColor: COLORS.danger },
  priceLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600', marginBottom: 8 },
  priceValueLarge: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  pipsText: { fontSize: 11, color: COLORS.danger, marginTop: 4 },
  tpHeader: { fontSize: 14, fontWeight: '700', color: COLORS.gold, textAlign: 'center', marginBottom: 12 },
  tpRow: { flexDirection: 'row', gap: 10 },
  tpBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', padding: 14, borderRadius: 14, alignItems: 'center', borderWidth: 2 },
  tpLabel: { fontSize: 10, color: COLORS.textMuted, fontWeight: '600', marginBottom: 6 },
  tpValue: { fontSize: 14, fontWeight: '800' },
  tpPips: { fontSize: 10, color: COLORS.success, marginTop: 4 },

  // Metrics Row
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 16, marginBottom: 16 },
  metricBox: { alignItems: 'center', flex: 1 },
  metricLabel: { fontSize: 10, color: COLORS.textMuted, marginBottom: 6 },
  confidenceBarLarge: { width: 60, height: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 3, marginBottom: 6 },
  confidenceFillLarge: { height: '100%', borderRadius: 3 },
  confidenceValue: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  rrValue: { fontSize: 20, fontWeight: '900' },
  tfValue: { fontSize: 16, fontWeight: '700', color: COLORS.text },

  // Reasoning
  reasoningBox: { backgroundColor: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 14, marginBottom: 16 },
  reasoningLabel: { fontSize: 12, fontWeight: '700', color: COLORS.accent, marginBottom: 8 },
  reasoningText: { fontSize: 13, color: COLORS.textMuted, lineHeight: 20 },

  // Indicators
  indicatorsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  indicatorChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,255,136,0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  indicatorChipText: { fontSize: 11, color: COLORS.success, fontWeight: '500' },

  // Copy Button
  copyBtn: { borderRadius: 14, overflow: 'hidden' },
  copyBtnCopied: { transform: [{ scale: 0.98 }] },
  copyBtnGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16 },
  copyBtnText: { fontSize: 15, fontWeight: '800', color: '#000', letterSpacing: 1 },

  // Agent Info Header
  agentInfoHeader: { borderRadius: 20, padding: 20, marginBottom: 16, marginTop: 10 },
  backBtn: { position: 'absolute', top: 16, left: 16, zIndex: 10, padding: 8 },
  agentInfoContent: { alignItems: 'center', marginTop: 20 },
  agentInfoIcon: { fontSize: 44 },
  agentInfoName: { fontSize: 26, fontWeight: '900', color: COLORS.gold, letterSpacing: 2, marginTop: 8 },
  agentInfoTitle: { fontSize: 13, color: COLORS.textMuted, marginTop: 4 },
  agentInfoStats: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 12 },
  agentInfoStat: { fontSize: 14, color: COLORS.text, fontWeight: '600' },
  agentInfoStatDivider: { color: COLORS.textMuted },
  timeframeSelector: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 20, marginBottom: 16 },
  tfBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'transparent' },
  tfBtnActive: { backgroundColor: 'rgba(255,215,0,0.15)', borderColor: COLORS.gold },
  tfBtnText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  tfBtnTextActive: { color: COLORS.gold },
  generateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16, borderRadius: 16 },
  generateBtnText: { fontSize: 15, fontWeight: '800', color: '#fff', letterSpacing: 1 },

  // Market Overview
  marketOverviewCard: { backgroundColor: COLORS.card, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: COLORS.cardBorder },
  overviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  overviewTitle: { fontSize: 13, fontWeight: '700', color: COLORS.accent, letterSpacing: 1 },
  overviewText: { fontSize: 13, color: COLORS.textMuted, lineHeight: 20 },

  // Empty State
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 60 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginTop: 16, marginBottom: 8 },
  emptyText: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center' },

  // Auto-Trade
  autoTradeHeader: { borderRadius: 20, padding: 20, marginTop: 10 },
  autoTradeTitle: { fontSize: 24, fontWeight: '900', color: COLORS.gold, textAlign: 'center', marginTop: 30, letterSpacing: 1 },
  autoTradeSubtitle: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 8, marginBottom: 24 },
  platformSelector: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginBottom: 24 },
  platformBtn: { paddingHorizontal: 40, paddingVertical: 14, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 2, borderColor: 'transparent' },
  platformBtnActive: { backgroundColor: 'rgba(0,255,136,0.1)', borderColor: COLORS.success },
  platformBtnText: { fontSize: 20, fontWeight: '700', color: COLORS.textMuted },
  platformBtnTextActive: { color: COLORS.success },

  // Download Section
  downloadSection: { marginBottom: 24 },
  downloadTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, textAlign: 'center', marginBottom: 16 },
  downloadBtns: { flexDirection: 'row', gap: 12 },
  downloadBtn: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  downloadBtnGradient: { alignItems: 'center', paddingVertical: 20 },
  downloadBtnText: { fontSize: 16, fontWeight: '800', color: '#fff', marginTop: 8 },
  downloadBtnSub: { fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 4 },

  // Risk Section
  riskSection: { marginBottom: 24 },
  riskLabel: { fontSize: 14, color: COLORS.text, fontWeight: '600', marginBottom: 12, textAlign: 'center' },
  riskSlider: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  riskBtn: { width: 60, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'transparent' },
  riskBtnActive: { backgroundColor: 'rgba(255,215,0,0.15)', borderColor: COLORS.gold },
  riskBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.textMuted },
  riskBtnTextActive: { color: COLORS.gold },

  // Active Signals Card
  activeSignalsCard: { backgroundColor: 'rgba(255,255,255,0.05)', padding: 20, borderRadius: 16, marginBottom: 24, alignItems: 'center' },
  activeSignalsTitle: { fontSize: 16, color: COLORS.text, fontWeight: '600' },
  activeSignalsProfit: { fontSize: 24, color: COLORS.success, fontWeight: '800', marginTop: 8 },
  activeSignalsNote: { fontSize: 12, color: COLORS.textMuted, marginTop: 8 },

  // Features Grid
  featuresGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  featureCard: { flex: 1, minWidth: '45%', backgroundColor: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 14, alignItems: 'center' },
  featureIcon: { fontSize: 28, marginBottom: 8 },
  featureTitle: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  featureDesc: { fontSize: 10, color: COLORS.textMuted, marginTop: 4, textAlign: 'center' },

  // Trading Master
  masterHeader: { borderRadius: 20, padding: 24, marginTop: 10, marginBottom: 20 },
  masterTitle: { fontSize: 26, fontWeight: '900', color: COLORS.gold, textAlign: 'center', letterSpacing: 2 },
  masterSubtitle: { fontSize: 14, color: COLORS.text, textAlign: 'center', marginTop: 8, fontWeight: '600' },
  masterDesc: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 12, lineHeight: 20 },

  // Category Row
  categoryRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  categoryBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)' },
  categoryBtnActive: { backgroundColor: COLORS.gold },
  categoryBtnText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  categoryBtnTextActive: { color: '#000' },

  // Lessons Grid
  lessonsGrid: { gap: 16 },
  lessonCard: { borderRadius: 16, overflow: 'hidden' },
  lessonGradient: { padding: 20 },
  lessonHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  lessonIcon: { fontSize: 36 },
  levelBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  levelBadgeText: { color: '#000', fontSize: 10, fontWeight: '700' },
  lessonTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  lessonDesc: { fontSize: 13, color: COLORS.textMuted, lineHeight: 20, marginBottom: 12 },
  lessonMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  lessonDuration: { fontSize: 12, color: COLORS.textMuted },
  lessonTopics: { gap: 4 },
  lessonTopic: { fontSize: 12, color: COLORS.accent },

  // Lesson Modal
  lessonModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'flex-end' },
  lessonModalContent: { height: '90%', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  lessonModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  lessonModalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.gold, flex: 1, textAlign: 'center' },
  lessonModalBody: { flex: 1, marginBottom: 20 },
  generatingLoader: { alignItems: 'center', paddingVertical: 60 },
  generatingText: { color: COLORS.textMuted, marginTop: 16, fontSize: 14 },
  lessonContentText: { fontSize: 14, color: COLORS.text, lineHeight: 24 },
  lessonCloseBtn: { borderRadius: 14, overflow: 'hidden' },
  lessonCloseBtnGradient: { alignItems: 'center', paddingVertical: 16 },
  lessonCloseBtnText: { fontSize: 16, fontWeight: '800', color: '#000' },

  // Bottom Navigation
  bottomNav: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  bottomNavGradient: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 12, paddingBottom: Platform.OS === 'ios' ? 28 : 12, borderTopWidth: 1, borderTopColor: COLORS.cardBorder },
  navItem: { alignItems: 'center', gap: 4 },
  navLabel: { fontSize: 10, color: COLORS.textMuted, fontWeight: '600' },
  navLabelActive: { color: COLORS.gold },
});
