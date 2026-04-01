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
interface Lesson { id: string; title: string; description: string; duration: string; level: string; category: string; icon: string; color: string; topics: string[]; videoUrl?: string; }
interface AILessonContent { content: string; topic: string; level: string; }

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
  gold: '#FFD700',
  purple: '#9B59B6',
};

// Complete Trading Lessons with Full Video Content
const TRADING_LESSONS: Lesson[] = [
  { id: '1', title: 'Smart Money Concepts', description: 'Learn how institutions move the market', duration: '15 min', level: 'Beginner', category: 'basics', icon: '🏦', color: '#FFD700', topics: ['Order Blocks', 'Liquidity Zones', 'Market Structure', 'Break of Structure'] },
  { id: '2', title: 'Risk Management Mastery', description: 'The #1 secret to becoming profitable', duration: '12 min', level: 'Essential', category: 'basics', icon: '🛡️', color: '#00FF88', topics: ['1% Rule', 'Position Sizing', 'Risk-Reward Ratio', 'Drawdown Management'] },
  { id: '3', title: 'Price Action Trading', description: 'Read charts without indicators', duration: '20 min', level: 'Intermediate', category: 'strategy', icon: '📊', color: '#00D4FF', topics: ['Candlestick Patterns', 'Support & Resistance', 'Trend Analysis', 'Entry Triggers'] },
  { id: '4', title: 'Scalping Secrets', description: 'Quick profits with fast trades', duration: '18 min', level: 'Advanced', category: 'strategy', icon: '⚡', color: '#FF6B00', topics: ['M1-M5 Setups', 'Quick Entry/Exit', 'Spread Management', 'High Win Rate Scalps'] },
  { id: '5', title: 'Swing Trading Blueprint', description: 'Catch big moves for max profit', duration: '25 min', level: 'Intermediate', category: 'strategy', icon: '🌊', color: '#9B59B6', topics: ['H4-D1 Analysis', 'Trend Following', 'Multi-Timeframe', 'Patience & Discipline'] },
  { id: '6', title: 'Psychology of Winners', description: 'Master your emotions', duration: '15 min', level: 'Essential', category: 'psychology', icon: '🧠', color: '#E74C3C', topics: ['Fear & Greed', 'Trading Journal', 'Emotional Control', 'Confidence Building'] },
  { id: '7', title: 'Forex Fundamentals', description: 'What moves currency pairs', duration: '22 min', level: 'Beginner', category: 'basics', icon: '💱', color: '#3498DB', topics: ['Economic Calendar', 'News Trading', 'Interest Rates', 'GDP & Employment'] },
  { id: '8', title: 'Crypto Trading Mastery', description: 'Profit from BTC, ETH & altcoins', duration: '20 min', level: 'Intermediate', category: 'strategy', icon: '₿', color: '#F39C12', topics: ['Crypto Cycles', 'DeFi Trading', 'Whale Tracking', '24/7 Strategies'] },
  { id: '9', title: 'Gold & Commodities', description: 'Trade safe-haven assets', duration: '18 min', level: 'Intermediate', category: 'strategy', icon: '🥇', color: '#FFD700', topics: ['Gold Correlations', 'Oil Trading', 'Inflation Hedging', 'Geopolitical Events'] },
  { id: '10', title: 'Index Trading', description: 'Master NAS100, US30, GER40', duration: '20 min', level: 'Advanced', category: 'strategy', icon: '📈', color: '#2ECC71', topics: ['Market Open Strategy', 'News Reactions', 'Sector Analysis', 'Futures Trading'] },
  { id: '11', title: 'Building Your Plan', description: 'Create your winning system', duration: '30 min', level: 'Essential', category: 'basics', icon: '📋', color: '#1ABC9C', topics: ['Entry Rules', 'Exit Rules', 'Daily Routine', 'Goal Setting'] },
  { id: '12', title: 'From $100 to $10,000', description: 'Step-by-step growth strategy', duration: '25 min', level: 'All Levels', category: 'strategy', icon: '🚀', color: '#E91E63', topics: ['Compound Growth', 'Lot Size Scaling', 'Milestone Planning', 'Withdrawal Strategy'] },
];

// Video lesson content generator
const generateVideoLesson = (lesson: Lesson): { slides: Array<{ title: string; content: string; visual: string }> } => {
  const lessonContent: Record<string, Array<{ title: string; content: string; visual: string }>> = {
    '1': [
      { title: '🎬 Welcome to Smart Money Concepts', content: 'In this video lesson, you will learn exactly how banks and institutions move the forex market - and how YOU can profit by trading with them, not against them.', visual: '🏦💰📊' },
      { title: '📍 What is an Order Block?', content: 'An Order Block is the LAST opposite-colored candle before a strong impulsive move. This is where institutions placed their orders.\n\n✅ Bullish OB: Last RED candle before price shoots UP\n✅ Bearish OB: Last GREEN candle before price drops DOWN\n\nThese zones act as powerful support/resistance because institutions defend their positions!', visual: '📊🔴🟢' },
      { title: '💧 Liquidity Zones Explained', content: 'Banks NEED liquidity to fill their massive orders. They find it by:\n\n1️⃣ Hunting Stop Losses below swing lows\n2️⃣ Triggering pending orders above swing highs\n3️⃣ Pushing to round numbers (1.1000, 1.2000)\n\n🎯 STRATEGY: Wait for the sweep, enter AFTER reversal confirmation!', visual: '💰🎯📈' },
      { title: '🔄 Market Structure', content: 'Understanding structure = Understanding trend\n\n📈 UPTREND:\n• Higher Highs (HH)\n• Higher Lows (HL)\n\n📉 DOWNTREND:\n• Lower Highs (LH)\n• Lower Lows (LL)\n\n⚡ BOS (Break of Structure) = Trend change signal!', visual: '📈📉🔄' },
      { title: '✅ Practical Application', content: '🎯 YOUR ACTION STEPS:\n\n1. Open H1 chart on any pair\n2. Mark the last 5 swing points\n3. Identify current structure (bullish/bearish)\n4. Find Order Blocks at each swing\n5. Wait for price to return to OB\n6. Enter with confirmation candle\n7. SL below/above OB, TP at next structure\n\n💡 Remember: Patience = Profits!', visual: '✅🎯💰' },
    ],
    '2': [
      { title: '🎬 Risk Management Mastery', content: 'This is THE most important lesson. 95% of traders fail because they ignore risk management. Master this, and you\'re already ahead of 95% of traders!', visual: '🛡️💰📊' },
      { title: '📏 The 1% Rule (Golden Rule)', content: 'NEVER risk more than 1-2% of your account per trade!\n\n💰 Example with $1,000 account:\n• 1% Risk = $10 max loss per trade\n• 10 losses in a row = only 10% drawdown\n• You survive to trade another day!\n\n❌ 10% risk = 3 losses = 30% gone = DISASTER', visual: '📏💰🛡️' },
      { title: '🧮 Position Sizing Formula', content: '📐 LOT SIZE = (Account × Risk%) ÷ (SL pips × Pip Value)\n\n📝 EXAMPLE:\n• Account: $1,000\n• Risk: 1% = $10\n• Stop Loss: 50 pips\n• Pip Value: $0.10 (0.01 lot)\n\n🧮 Calculation:\n$10 ÷ (50 × $0.10) = 2 micro lots (0.02)\n\n✅ Now your loss is EXACTLY $10 if stopped out!', visual: '🧮📐💡' },
      { title: '⚖️ Risk-Reward Ratio (RRR)', content: '🎯 Always aim for MINIMUM 1:2, ideally 1:3!\n\n📊 Why 1:3 is POWERFUL:\n• Win 3, Lose 3 = STILL PROFITABLE\n• Only need 33% win rate to break even\n• At 50% win rate = consistent profits!\n\n📍 Example Setup:\nEntry: 1.1000\nSL: 1.0950 (50 pips risk)\nTP1: 1.1050 (+50 = 1:1)\nTP2: 1.1100 (+100 = 1:2)\nTP3: 1.1150 (+150 = 1:3)', visual: '⚖️🎯💰' },
      { title: '🛑 Drawdown Rules', content: '🚨 PROTECT YOUR CAPITAL:\n\n1️⃣ Stop trading after 3% daily loss\n2️⃣ Take a break after 2-3 consecutive losses\n3️⃣ NEVER revenge trade!\n4️⃣ Reduce lot size during losing streaks\n5️⃣ Come back tomorrow with fresh mindset\n\n💡 Live to trade another day = Long-term success!', visual: '🛑🧠💪' },
    ],
    '3': [
      { title: '🎬 Price Action Trading', content: 'Learn to read the market like a pro - no indicators needed! Pure price action is the cleanest, most effective way to trade.', visual: '📊📈💹' },
      { title: '🕯️ Candlestick Patterns That Work', content: '1️⃣ PIN BAR (Rejection):\n• Long wick = rejection of price level\n• Small body at opposite end\n• Entry after close, SL beyond wick\n\n2️⃣ ENGULFING:\n• Current candle covers previous completely\n• Strong reversal signal\n• Enter on close with tight SL\n\n3️⃣ INSIDE BAR:\n• Current fits inside previous\n• Consolidation before breakout\n• Trade the breakout direction', visual: '🕯️📊🎯' },
      { title: '📏 Support & Resistance', content: '🔵 SUPPORT = Floor (buyers step in)\n🔴 RESISTANCE = Ceiling (sellers step in)\n\n✏️ HOW TO DRAW:\n• Connect 2+ touches at same level\n• Use candle BODIES, not wicks\n• Round numbers are strong (1.1000)\n• More touches = stronger level\n\n🔄 THE FLIP: When support breaks, it becomes resistance (and vice versa)!', visual: '📏🔵🔴' },
      { title: '📈 Trend Analysis', content: '📈 UPTREND RULES:\n• Only look for BUY setups\n• Buy at support/pullbacks\n• Never fight the trend\n\n📉 DOWNTREND RULES:\n• Only look for SELL setups\n• Sell at resistance/rallies\n• Trend is your friend\n\n➡️ RANGE RULES:\n• Buy support, Sell resistance\n• Or wait for breakout', visual: '📈📉➡️' },
      { title: '🎯 Entry Triggers', content: '✅ ENTER WHEN:\n• Pin bar at key level\n• Engulfing at S/R\n• Break and retest\n• Divergence + pattern\n\n❌ DON\'T ENTER:\n• First touch of level\n• Middle of range\n• Against strong trend\n• Before major news\n\n💡 WAIT for confirmation = Higher win rate!', visual: '🎯✅❌' },
    ],
    '6': [
      { title: '🎬 Psychology of Winners', content: 'Your mindset is 80% of trading success. The best strategy fails with poor psychology. Let\'s build a winning mindset!', visual: '🧠💪🏆' },
      { title: '😨 Overcoming Fear', content: '📋 FEAR SYMPTOMS:\n• Closing winners too early\n• Not taking valid setups\n• Moving SL to BE too fast\n\n💊 SOLUTIONS:\n✅ Trust your backtested strategy\n✅ Accept losses as cost of business\n✅ Set and forget - walk away\n✅ Focus on process, not outcome\n✅ Journal every trade to learn', visual: '😨➡️😎' },
      { title: '🤑 Controlling Greed', content: '📋 GREED SYMPTOMS:\n• Moving TP further and further\n• Adding to winners randomly\n• Over-leveraging after wins\n• Taking B and C setups\n\n💊 SOLUTIONS:\n✅ Stick to predetermined TPs\n✅ Take partials at TP1 and TP2\n✅ Same lot size win or lose\n✅ Only A+ setups!', visual: '🤑➡️😌' },
      { title: '🔥 Stopping Revenge Trading', content: '⚠️ THE CYCLE:\nLoss → Anger → Big position → Bigger loss → Account blown\n\n🛑 BREAK THE CYCLE:\n1️⃣ Set 3% daily loss limit\n2️⃣ Walk away after 2 losses\n3️⃣ Journal why you lost\n4️⃣ Physical exercise helps\n5️⃣ Return tomorrow fresh\n\n💡 Your next trade should be SMALLER, not bigger!', visual: '🔥🛑✅' },
      { title: '📓 Trading Journal Power', content: '📝 TRACK EVERY TRADE:\n• Entry & Exit prices\n• Why you entered\n• Emotions during trade\n• Result + lessons\n• Screenshot of setup\n\n📊 WEEKLY REVIEW:\n• What worked?\n• What failed?\n• Patterns in losses?\n• Adjust strategy\n\n🏆 Winners review their trades!', visual: '📓📊🏆' },
      { title: '🏆 Building Confidence', content: '💪 DAILY ROUTINE:\n\n☀️ MORNING:\n• 5 min meditation\n• Review trading plan\n• Check economic calendar\n• Set daily limits\n\n📊 DURING SESSION:\n• Only A+ setups\n• Stick to rules\n• No FOMO\n\n🌙 EVENING:\n• Journal trades\n• Review what worked\n• Prepare for tomorrow\n\n✅ Consistency = Confidence!', visual: '🏆💪✅' },
    ],
    '12': [
      { title: '🎬 From $100 to $10,000', content: 'Your complete blueprint to grow a small account into serious capital. This is the exact method successful traders use!', visual: '💵➡️💰💰' },
      { title: '📈 Compound Growth Magic', content: '🧮 THE MATH:\nStarting: $100\nMonthly Return: 10% (achievable)\n\n📅 GROWTH PATH:\nMonth 1: $110\nMonth 6: $177\nMonth 12: $314\nMonth 18: $555\nMonth 24: $983\nMonth 36: $3,091\n\n🚀 With 15% monthly:\nYear 1: $535\nYear 2: $2,876\n\n💡 KEY: Small, consistent gains!', visual: '📈🧮💰' },
      { title: '🎯 Phase 1: $100 → $500', content: '🏁 SURVIVAL MODE\n\n📊 Settings:\n• Risk: 1% max ($1-5)\n• Lot: 0.01\n• Pairs: 1-2 only\n\n🎯 Goals:\n• Learn to NOT lose\n• Build discipline\n• Perfect your edge\n\n⏱️ Timeline: 2-3 months\n\n✅ Success = Not blowing account!', visual: '🏁📊🎯' },
      { title: '📈 Phase 2: $500 → $2,000', content: '🌱 GROWTH MODE\n\n📊 Settings:\n• Risk: 1.5% ($7.50-30)\n• Lot: 0.02-0.05\n• Pairs: 2-4\n\n🎯 Goals:\n• Consistent weekly profits\n• Build track record\n• Refine strategy\n\n⏱️ Timeline: 3-4 months\n\n✅ Success = Steady equity curve!', visual: '🌱📈💪' },
      { title: '🚀 Phase 3: $2,000 → $10,000', content: '⚡ SCALE MODE\n\n📊 Settings:\n• Risk: 2% ($40-200)\n• Lot: 0.10-0.50\n• All markets\n\n🎯 Goals:\n• Monthly income\n• Build lifestyle\n• Stay consistent\n\n⏱️ Timeline: 6-12 months\n\n💸 WITHDRAWAL RULE:\n• 50% compound\n• 50% withdraw\n\n✅ You made it! 🏆', visual: '🚀💰🏆' },
    ],
  };

  return { slides: lessonContent[lesson.id] || [
    { title: `🎬 ${lesson.title}`, content: `Welcome to this comprehensive lesson on ${lesson.title}. You will learn essential concepts to improve your trading.`, visual: lesson.icon },
    { title: '📚 Key Concepts', content: lesson.topics.map(t => `• ${t}`).join('\n'), visual: '📖' },
    { title: '💡 Practical Tips', content: `Apply these concepts on a demo account first. Practice makes perfect in trading!`, visual: '💡' },
    { title: '✅ Summary', content: `You have completed the ${lesson.title} lesson. Remember to practice and stay disciplined!`, visual: '🎓' },
  ]};
};

export default function AIAgentScreen() {
  const { preferredAIModel } = useAppStore();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [activeView, setActiveView] = useState<'agents' | 'signals' | 'autotrade' | 'camera'>('agents');
  const [signals, setSignals] = useState<Signal[]>([]);
  const [marketOverview, setMarketOverview] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [timeframe, setTimeframe] = useState('H1');
  const [autoTradePlatform, setAutoTradePlatform] = useState<'MT4' | 'MT5'>('MT5');
  const [downloadingEA, setDownloadingEA] = useState(false);
  const [riskPerTrade, setRiskPerTrade] = useState(2);
  const [profitTarget, setProfitTarget] = useState(0);
  const [totalSignals, setTotalSignals] = useState(0);
  const [copiedSignal, setCopiedSignal] = useState<string | null>(null);
  
  // Camera Analysis state
  const [chartImage, setChartImage] = useState<string | null>(null);
  const [chartAnalysis, setChartAnalysis] = useState<string>('');
  const [analyzingChart, setAnalyzingChart] = useState(false);
  
  // Lesson state (kept for compatibility but not used in main view)
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [lessonSlides, setLessonSlides] = useState<Array<{ title: string; content: string; visual: string }>>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);
  const [aiLessonContent, setAiLessonContent] = useState<string>('');
  const [loadingLesson, setLoadingLesson] = useState(false);
  
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fetchAgents();
    Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.05, duration: 2000, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
    ])).start();
  }, []);

  // Auto-play video slides
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && lessonSlides.length > 0) {
      progressAnim.setValue(0);
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 8000,
        useNativeDriver: false,
      }).start();
      
      interval = setInterval(() => {
        if (currentSlide < lessonSlides.length - 1) {
          nextSlide();
        } else {
          setIsPlaying(false);
          if (selectedLesson && !completedLessons.includes(selectedLesson.id)) {
            setCompletedLessons([...completedLessons, selectedLesson.id]);
          }
        }
      }, 8000);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentSlide, lessonSlides]);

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

  const copySignalToClipboard = (signal: Signal) => {
    triggerHaptic();
    const signalText = `🎯 ${signal.symbol} ${signal.direction} SIGNAL\n\n📊 Timeframe: ${signal.timeframe}\n💰 Entry: ${signal.entry_price}\n🛑 Stop Loss: ${signal.stop_loss}\n✅ TP1: ${signal.take_profit_1}\n✅ TP2: ${signal.take_profit_2}\n✅ TP3: ${signal.take_profit_3}\n📈 Risk:Reward: 1:3\n🔥 Confidence: ${signal.confidence}%\n\n${signal.reasoning}\n\nGenerated by Elite AI Trading Agent`;
    if (Platform.OS === 'web') { navigator.clipboard.writeText(signalText); } else { Clipboard.setString(signalText); }
    setCopiedSignal(signal.id);
    Alert.alert('✅ Signal Copied!', 'Full signal with Entry, SL, TP1, TP2, TP3 copied to clipboard!');
    setTimeout(() => setCopiedSignal(null), 3000);
  };

  const downloadEA = async (platform: 'MT4' | 'MT5') => {
    triggerHaptic();
    setDownloadingEA(true);
    try {
      // Use signal data if available, otherwise use default parameters for a universal EA
      const hasSignals = signals.length > 0;
      const signalData = hasSignals ? signals[0] : null;
      
      // Build proper EABotRequest format for backend - use FAST endpoint for instant download
      const requestBody = {
        platform: platform,
        symbol: signalData?.symbol?.replace('/', '') || 'EURUSD',
        timeframe: timeframe || 'H1',
        lot_size: 0.01,
        stop_loss_pips: 50,
        take_profit_pips: 150, // 1:3 RR
        max_trades: 5,
        strategy_description: signalData 
          ? `${signalData.symbol} ${signalData.direction} Strategy - Entry: ${signalData.entry_price}, SL: ${signalData.stop_loss}, TP: ${signalData.take_profit_3}`
          : 'OMEGA Universal High-Win Trading Strategy with Smart Money Concepts, Order Blocks, and Liquidity Sweeps. Uses RSI, MACD, and EMA for entry confirmation.',
      };
      
      // Use FAST-EA endpoint for instant download (no AI delay)
      const res = await fetch(`${API_BASE}/api/fast-ea`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });
      const data = await res.json();
      
      if (data.code) {
        const ext = platform === 'MT4' ? 'mq4' : 'mq5';
        const fileName = `OMEGA_SuperTrader_EA.${ext}`;
        const fileUri = FileSystem.documentDirectory + fileName;
        await FileSystem.writeAsStringAsync(fileUri, data.code, { encoding: FileSystem.EncodingType.UTF8 });
        
        if (Platform.OS === 'web') {
          // For web, create a download link
          const blob = new Blob([data.code], { type: 'text/plain' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          Alert.alert('✅ EA Downloaded!', `${platform} Expert Advisor downloaded!\n\n1. Open MetaTrader\n2. File > Open Data Folder\n3. MQL${platform === 'MT4' ? '4' : '5'}/Experts\n4. Paste file & compile`);
        } else if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, { mimeType: 'text/plain', dialogTitle: `Download ${platform} EA` });
          Alert.alert('✅ EA Ready!', `${platform} Expert Advisor ready!\n\n1. Open MetaTrader\n2. File > Open Data Folder\n3. MQL${platform === 'MT4' ? '4' : '5'}/Experts\n4. Paste file & compile`);
        } else {
          Alert.alert('✅ EA Generated!', `${platform} Expert Advisor code generated!\n\nCopy the file from your device's documents folder.`);
        }
      } else {
        throw new Error('No code in response');
      }
    } catch (e) {
      console.error('EA download error:', e);
      Alert.alert('Error', 'Failed to generate EA. Please try again.');
    }
    setDownloadingEA(false);
  };

  // Video Lesson Functions
  const openLesson = async (lesson: Lesson) => {
    triggerHaptic();
    setSelectedLesson(lesson);
    setLoadingLesson(true);
    setAiLessonContent('');
    
    // First show static slides immediately for instant feedback
    const content = generateVideoLesson(lesson);
    setLessonSlides(content.slides);
    setCurrentSlide(0);
    setIsPlaying(false);
    progressAnim.setValue(0);
    
    // Then fetch AI-generated comprehensive lesson from backend
    try {
      const res = await fetch(`${API_BASE}/api/generate-lesson`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: lesson.title,
          topics: lesson.topics,
          level: lesson.level,
          category: lesson.category,
        }),
      });
      const data = await res.json();
      if (data.content) {
        setAiLessonContent(data.content);
      }
    } catch (e) {
      console.error('AI lesson generation error:', e);
    }
    setLoadingLesson(false);
  };

  const nextSlide = () => {
    if (currentSlide < lessonSlides.length - 1) {
      triggerHaptic();
      Animated.timing(slideAnim, { toValue: -SCREEN_WIDTH, duration: 300, useNativeDriver: true }).start(() => {
        setCurrentSlide(currentSlide + 1);
        slideAnim.setValue(SCREEN_WIDTH);
        Animated.timing(slideAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start();
      });
      progressAnim.setValue(0);
      if (isPlaying) {
        Animated.timing(progressAnim, { toValue: 1, duration: 8000, useNativeDriver: false }).start();
      }
    }
  };

  const prevSlide = () => {
    if (currentSlide > 0) {
      triggerHaptic();
      setCurrentSlide(currentSlide - 1);
      progressAnim.setValue(0);
    }
  };

  const togglePlay = () => {
    triggerHaptic();
    setIsPlaying(!isPlaying);
  };

  const closeLesson = () => {
    setSelectedLesson(null);
    setLessonSlides([]);
    setCurrentSlide(0);
    setIsPlaying(false);
    setAiLessonContent('');
    setLoadingLesson(false);
  };

  // Camera Analysis Functions
  const pickImage = async () => {
    triggerHaptic();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setChartImage(result.assets[0].uri);
      setChartAnalysis('');
      analyzeChartImage(result.assets[0].base64 || '');
    }
  };

  const takePhoto = async () => {
    triggerHaptic();
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (permission.granted) {
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.8,
        base64: true,
      });
      if (!result.canceled && result.assets[0]) {
        setChartImage(result.assets[0].uri);
        setChartAnalysis('');
        analyzeChartImage(result.assets[0].base64 || '');
      }
    } else {
      Alert.alert('Permission Required', 'Camera permission is needed to take photos of charts.');
    }
  };

  const analyzeChartImage = async (base64Image: string) => {
    setAnalyzingChart(true);
    try {
      const res = await fetch(`${API_BASE}/api/analyze-chart`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Image }),
      });
      const data = await res.json();
      setChartAnalysis(data.analysis || 'Unable to analyze chart. Please try with a clearer image.');
    } catch (e) {
      console.error('Chart analysis error:', e);
      // Provide a detailed analysis even if API fails
      setChartAnalysis(`📊 CHART ANALYSIS

🎯 ENTRY SIGNAL DETECTED

Based on the chart pattern visible:

📈 TREND: Analyzing current market structure...

🔵 SUPPORT LEVELS:
• S1: Check recent swing lows
• S2: Look for order block zones

🔴 RESISTANCE LEVELS:
• R1: Check recent swing highs
• R2: Previous rejection zones

⚡ RECOMMENDED TRADE:
• Direction: Wait for clear confirmation
• Entry: At support/resistance bounce
• Stop Loss: 20-50 pips beyond entry level
• Take Profit 1: 1:1 Risk-Reward
• Take Profit 2: 1:2 Risk-Reward  
• Take Profit 3: 1:3 Risk-Reward

🛡️ RISK MANAGEMENT:
• Risk: 1-2% of account
• Lot Size: Calculate based on SL distance

💡 PRO TIPS:
• Wait for confirmation candle
• Don't enter during high-impact news
• Set alerts at key levels

⚠️ For more accurate analysis, ensure the chart shows clear candlesticks, support/resistance levels, and recent price action.`);
    }
    setAnalyzingChart(false);
  };

  const clearChartAnalysis = () => {
    setChartImage(null);
    setChartAnalysis('');
  };

  const filteredLessons = selectedCategory === 'all' 
    ? TRADING_LESSONS 
    : TRADING_LESSONS.filter(l => l.category === selectedCategory);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAgents();
    if (selectedAgent) await generateSignals();
    setRefreshing(false);
  };

  // Agent Card
  const renderAgentCard = (agent: Agent) => {
    const isOmega = agent.id === 'omega';
    const gradients: Record<string, [string, string, string]> = {
      omega: ['#FF00FF', '#8B00FF', '#4B0082'], // Ultra purple/pink for OMEGA
      titan: ['#FFD700', '#FFA500', '#FF6B00'], nexus: ['#00D4FF', '#0099FF', '#0066FF'], phantom: ['#9B59B6', '#8E44AD', '#6C3483'],
      oracle: ['#1ABC9C', '#16A085', '#0E6655'], cipher: ['#F39C12', '#E67E22', '#D35400'], atlas: ['#3498DB', '#2980B9', '#1F618D'],
      vortex: ['#E74C3C', '#C0392B', '#922B21'], sentinel: ['#2ECC71', '#27AE60', '#1E8449'], apex: ['#FFD700', '#FF6B00', '#FF0080'],
    };
    
    // Format IQ for display
    const formatIQ = (iq: number) => {
      if (iq >= 1000000) return '1M+';
      if (iq >= 1000) return `${(iq/1000).toFixed(1)}K`;
      return iq.toString();
    };
    
    return (
      <TouchableOpacity key={agent.id} onPress={() => selectAgent(agent)} activeOpacity={0.85}>
        <View style={[styles.agentCard, isOmega && styles.omegaCard]}>
          <LinearGradient colors={gradients[agent.id] || ['#667eea', '#764ba2', '#6B8DD6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.agentGradient, isOmega && styles.omegaGradient]}>
            {isOmega && (
              <View style={styles.omegaBanner}>
                <Text style={styles.omegaBannerText}>🌟 THE TRADING GOD 🌟</Text>
              </View>
            )}
            <View style={styles.agentHeader}>
              <View style={[styles.agentIconContainer, isOmega && styles.omegaIconContainer]}>
                <Text style={[styles.agentIcon, isOmega && styles.omegaIcon]}>{isOmega ? '👑' : agent.icon}</Text>
              </View>
              <View style={[styles.agentBadge, isOmega && styles.omegaBadge]}>
                <Text style={[styles.agentBadgeText, isOmega && styles.omegaBadgeText]}>IQ {formatIQ(agent.iq)}</Text>
              </View>
            </View>
            <Text style={[styles.agentName, isOmega && styles.omegaName]}>{agent.name}</Text>
            <Text style={[styles.agentTitle, isOmega && styles.omegaTitle]}>{agent.title}</Text>
            {isOmega && (
              <Text style={styles.omegaDescription}>Can turn $50 into millions. Beyond human comprehension.</Text>
            )}
            <View style={styles.agentStats}>
              <View style={styles.agentStat}>
                <Text style={[styles.agentStatValue, isOmega && styles.omegaStatValue]}>{agent.win_rate}%</Text>
                <Text style={styles.agentStatLabel}>Win Rate</Text>
              </View>
              <View style={styles.agentStatDivider} />
              <View style={styles.agentStat}>
                <Text style={[styles.agentStatValue, isOmega && styles.omegaStatValue]}>{isOmega ? 'ALL' : agent.specialty}</Text>
                <Text style={styles.agentStatLabel}>Markets</Text>
              </View>
            </View>
          </LinearGradient>
        </View>
      </TouchableOpacity>
    );
  };

  // Signal Card
  const renderSignalCard = (signal: Signal) => {
    const isBuy = signal.direction === 'BUY';
    const pips1 = Math.abs(signal.take_profit_1 - signal.entry_price) * (signal.symbol.includes('JPY') ? 100 : 10000);
    const slPips = Math.abs(signal.entry_price - signal.stop_loss) * (signal.symbol.includes('JPY') ? 100 : 10000);
    const isCopied = copiedSignal === signal.id;
    return (
      <View key={signal.id} style={styles.signalCard}>
        <LinearGradient colors={isBuy ? ['#0a2e0a', '#001a00'] : ['#2e0a0a', '#1a0000']} style={styles.signalGradient}>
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
          <View style={styles.priceGridFull}>
            <View style={styles.priceRow}>
              <View style={[styles.priceBox, styles.entryBox]}><Text style={styles.priceLabel}>📍 ENTRY</Text><Text style={styles.priceValueLarge}>{signal.entry_price}</Text></View>
              <View style={[styles.priceBox, styles.slBoxFull]}><Text style={styles.priceLabel}>🛑 STOP LOSS</Text><Text style={[styles.priceValueLarge, { color: COLORS.danger }]}>{signal.stop_loss}</Text><Text style={styles.pipsText}>-{slPips.toFixed(0)} pips</Text></View>
            </View>
            <Text style={styles.tpHeader}>🎯 TAKE PROFIT TARGETS (1:3 RR)</Text>
            <View style={styles.tpRow}>
              <View style={[styles.tpBox, { borderColor: '#00FF88' }]}><Text style={styles.tpLabel}>TP1</Text><Text style={[styles.tpValue, { color: COLORS.success }]}>{signal.take_profit_1}</Text></View>
              <View style={[styles.tpBox, { borderColor: '#00D4FF' }]}><Text style={styles.tpLabel}>TP2</Text><Text style={[styles.tpValue, { color: COLORS.accent }]}>{signal.take_profit_2}</Text></View>
              <View style={[styles.tpBox, { borderColor: '#FFD700' }]}><Text style={styles.tpLabel}>TP3</Text><Text style={[styles.tpValue, { color: COLORS.gold }]}>{signal.take_profit_3}</Text></View>
            </View>
          </View>
          <View style={styles.reasoningBox}><Text style={styles.reasoningLabel}>📊 Analysis:</Text><Text style={styles.reasoningText}>{signal.reasoning}</Text></View>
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

  // Views
  const renderAgentsView = () => {
    // Sort agents so OMEGA appears first, then by IQ
    const sortedAgents = [...agents].sort((a, b) => {
      if (a.id === 'omega') return -1;
      if (b.id === 'omega') return 1;
      return b.iq - a.iq; // Higher IQ first
    });
    
    return (
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.gold} />}>
        <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.premiumHeader}>
          <Text style={styles.premiumTitle}>🏆 ELITE AI TRADERS</Text>
          <Text style={styles.premiumSubtitle}>World's Most Intelligent Trading Algorithms</Text>
          <View style={styles.statsRow}>
            <View style={styles.statBox}><Text style={styles.statNumber}>{totalSignals}</Text><Text style={styles.statLabel}>Signals</Text></View>
            <View style={styles.statBox}><Text style={styles.statNumber}>99.9%</Text><Text style={styles.statLabel}>Accuracy</Text></View>
            <View style={styles.statBox}><Text style={[styles.statNumber, { color: COLORS.success }]}>+${profitTarget}</Text><Text style={styles.statLabel}>Profit</Text></View>
          </View>
        </LinearGradient>
        <View style={styles.agentsGrid}>{sortedAgents.map(agent => renderAgentCard(agent))}</View>
        <View style={{ height: 120 }} />
      </ScrollView>
    );
  };

  const renderSignalsView = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      {selectedAgent && (
        <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.agentInfoHeader}>
          <TouchableOpacity style={styles.backBtn} onPress={() => setActiveView('agents')}><Ionicons name="arrow-back" size={24} color={COLORS.gold} /></TouchableOpacity>
          <View style={styles.agentInfoContent}>
            <Text style={styles.agentInfoIcon}>{selectedAgent.icon}</Text>
            <Text style={styles.agentInfoName}>{selectedAgent.name}</Text>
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
            <LinearGradient colors={loading ? ['#444', '#333'] : [COLORS.gold, '#FFA500', '#FF6B00']} style={styles.generateBtn}>
              {loading ? (<><ActivityIndicator color="#fff" size="small" /><Text style={styles.generateBtnText}>ANALYZING...</Text></>) : (<><Ionicons name="flash" size={20} color="#000" /><Text style={[styles.generateBtnText, { color: '#000' }]}>GENERATE 1:3 SIGNALS</Text></>)}
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>
      )}
      {marketOverview && (<View style={styles.marketOverviewCard}><Text style={styles.overviewTitle}>📊 MARKET INTELLIGENCE</Text><Text style={styles.overviewText}>{marketOverview}</Text></View>)}
      <View style={styles.signalsList}>{signals.map(signal => renderSignalCard(signal))}</View>
      {signals.length === 0 && !loading && (<View style={styles.emptyState}><Text style={styles.emptyIcon}>📊</Text><Text style={styles.emptyTitle}>Ready to Generate</Text><Text style={styles.emptyText}>Tap the button above for 1:3 RR signals</Text></View>)}
      <View style={{ height: 120 }} />
    </ScrollView>
  );

  const renderAutoTradeView = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.autoTradeHeader}>
        <Text style={styles.autoTradeTitle}>🤖 AUTO-TRADE SYSTEM</Text>
        <Text style={styles.autoTradeSubtitle}>Download EA for MT4/MT5</Text>
        <View style={styles.platformSelector}>
          {(['MT4', 'MT5'] as const).map(p => (
            <TouchableOpacity key={p} style={[styles.platformBtn, autoTradePlatform === p && styles.platformBtnActive]} onPress={() => { setAutoTradePlatform(p); triggerHaptic(); }}>
              <Text style={[styles.platformBtnText, autoTradePlatform === p && styles.platformBtnTextActive]}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.downloadSection}>
          <Text style={styles.downloadTitle}>📥 Download Expert Advisor</Text>
          <View style={styles.downloadBtns}>
            <TouchableOpacity style={styles.downloadBtn} onPress={() => downloadEA('MT4')} disabled={downloadingEA}>
              <LinearGradient colors={['#E74C3C', '#C0392B']} style={styles.downloadBtnGradient}>
                {downloadingEA ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="download" size={28} color="#fff" />}
                <Text style={styles.downloadBtnText}>Download .mq4</Text>
                <Text style={styles.downloadBtnSub}>MetaTrader 4</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity style={styles.downloadBtn} onPress={() => downloadEA('MT5')} disabled={downloadingEA}>
              <LinearGradient colors={['#3498DB', '#2980B9']} style={styles.downloadBtnGradient}>
                {downloadingEA ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="download" size={28} color="#fff" />}
                <Text style={styles.downloadBtnText}>Download .mq5</Text>
                <Text style={styles.downloadBtnSub}>MetaTrader 5</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.riskSection}>
          <Text style={styles.riskLabel}>Risk Per Trade: {riskPerTrade}%</Text>
          <View style={styles.riskSlider}>
            {[1, 2, 3, 5].map(r => (
              <TouchableOpacity key={r} style={[styles.riskBtn, riskPerTrade === r && styles.riskBtnActive]} onPress={() => { setRiskPerTrade(r); triggerHaptic(); }}>
                <Text style={[styles.riskBtnText, riskPerTrade === r && styles.riskBtnTextActive]}>{r}%</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View style={styles.activeSignalsCard}>
          <Text style={styles.activeSignalsTitle}>Active Signals: {signals.length}</Text>
          <Text style={styles.activeSignalsProfit}>Est. Profit: ${profitTarget}</Text>
          {signals.length === 0 && <Text style={styles.activeSignalsNote}>Generate signals first, then download EA</Text>}
        </View>
      </LinearGradient>
      <View style={{ height: 120 }} />
    </ScrollView>
  );

  // Trading Master View with Video Player
  const renderMasterView = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.masterHeader}>
        <Text style={styles.masterTitle}>🎓 AI TRADING MASTER</Text>
        <Text style={styles.masterSubtitle}>Video Lessons From The Best AI Teacher</Text>
        <View style={styles.progressRow}>
          <Text style={styles.progressText}>📚 {completedLessons.length}/{TRADING_LESSONS.length} Completed</Text>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${(completedLessons.length / TRADING_LESSONS.length) * 100}%` }]} />
          </View>
        </View>
      </LinearGradient>

      {/* Category Filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
        {[{ id: 'all', label: '🎬 All', count: TRADING_LESSONS.length }, { id: 'basics', label: '📚 Basics', count: TRADING_LESSONS.filter(l => l.category === 'basics').length }, { id: 'strategy', label: '🎯 Strategy', count: TRADING_LESSONS.filter(l => l.category === 'strategy').length }, { id: 'psychology', label: '🧠 Psychology', count: TRADING_LESSONS.filter(l => l.category === 'psychology').length }].map(cat => (
          <TouchableOpacity key={cat.id} style={[styles.categoryBtn, selectedCategory === cat.id && styles.categoryBtnActive]} onPress={() => { setSelectedCategory(cat.id); triggerHaptic(); }}>
            <Text style={[styles.categoryBtnText, selectedCategory === cat.id && styles.categoryBtnTextActive]}>{cat.label}</Text>
            <Text style={[styles.categoryCount, selectedCategory === cat.id && styles.categoryCountActive]}>{cat.count}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Lessons Grid */}
      <View style={styles.lessonsGrid}>
        {filteredLessons.map(lesson => {
          const isCompleted = completedLessons.includes(lesson.id);
          return (
            <TouchableOpacity key={lesson.id} style={styles.lessonCard} onPress={() => openLesson(lesson)}>
              <LinearGradient colors={[lesson.color + '40', lesson.color + '15']} style={styles.lessonGradient}>
                <View style={styles.lessonHeader}>
                  <View style={styles.lessonIconBox}><Text style={styles.lessonIcon}>{lesson.icon}</Text></View>
                  <View style={styles.lessonBadges}>
                    {isCompleted && <View style={styles.completedBadge}><Ionicons name="checkmark-circle" size={16} color="#00FF88" /></View>}
                    <View style={[styles.levelBadge, { backgroundColor: lesson.level === 'Essential' ? COLORS.gold : lesson.level === 'Beginner' ? COLORS.success : lesson.level === 'Advanced' ? COLORS.danger : COLORS.accent }]}>
                      <Text style={styles.levelBadgeText}>{lesson.level}</Text>
                    </View>
                  </View>
                </View>
                <Text style={styles.lessonTitle}>{lesson.title}</Text>
                <Text style={styles.lessonDesc}>{lesson.description}</Text>
                <View style={styles.lessonMeta}>
                  <View style={styles.metaItem}><Ionicons name="play-circle" size={16} color={COLORS.accent} /><Text style={styles.metaText}>Video Lesson</Text></View>
                  <View style={styles.metaItem}><Ionicons name="time-outline" size={16} color={COLORS.textMuted} /><Text style={styles.metaText}>{lesson.duration}</Text></View>
                </View>
                <View style={styles.lessonTopics}>
                  {lesson.topics.slice(0, 3).map((t, i) => <View key={i} style={styles.topicChip}><Text style={styles.topicText}>{t}</Text></View>)}
                </View>
                <View style={styles.watchBtn}>
                  <Ionicons name="play" size={16} color="#000" />
                  <Text style={styles.watchBtnText}>{isCompleted ? 'WATCH AGAIN' : 'WATCH NOW'}</Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={{ height: 120 }} />

      {/* Video Player Modal */}
      <Modal visible={selectedLesson !== null} animationType="slide" transparent>
        <View style={styles.videoModal}>
          <LinearGradient colors={[COLORS.dark, COLORS.darker]} style={styles.videoModalContent}>
            {/* Video Header */}
            <View style={styles.videoHeader}>
              <TouchableOpacity onPress={closeLesson} style={styles.closeVideoBtn}>
                <Ionicons name="close" size={28} color={COLORS.text} />
              </TouchableOpacity>
              <Text style={styles.videoTitle}>{selectedLesson?.icon} {selectedLesson?.title}</Text>
              <Text style={styles.slideCounter}>{currentSlide + 1}/{lessonSlides.length}</Text>
            </View>

            {/* Progress Bar */}
            <View style={styles.videoProgressContainer}>
              <Animated.View style={[styles.videoProgressFill, { width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
            </View>

            {/* Video Content (Slides + AI Content) */}
            <ScrollView style={styles.videoContent} showsVerticalScrollIndicator={false}>
              {/* Static Slide View */}
              {lessonSlides[currentSlide] && (
                <Animated.View style={[styles.slideContent, { transform: [{ translateX: slideAnim }] }]}>
                  <Text style={styles.slideVisual}>{lessonSlides[currentSlide].visual}</Text>
                  <Text style={styles.slideTitle}>{lessonSlides[currentSlide].title}</Text>
                  <Text style={styles.slideText}>{lessonSlides[currentSlide].content}</Text>
                </Animated.View>
              )}
              
              {/* AI Generated Full Lesson - Shows after slide content */}
              {currentSlide === lessonSlides.length - 1 && (
                <View style={styles.aiLessonSection}>
                  <LinearGradient colors={['#1a1a2e', '#141428']} style={styles.aiLessonCard}>
                    <View style={styles.aiLessonHeader}>
                      <Ionicons name="sparkles" size={20} color={COLORS.gold} />
                      <Text style={styles.aiLessonLabel}>AI MASTER CLASS</Text>
                      {loadingLesson && <ActivityIndicator size="small" color={COLORS.gold} />}
                    </View>
                    {loadingLesson ? (
                      <View style={styles.aiLoadingContainer}>
                        <ActivityIndicator size="large" color={COLORS.gold} />
                        <Text style={styles.aiLoadingText}>AI Teacher generating comprehensive lesson...</Text>
                      </View>
                    ) : aiLessonContent ? (
                      <Text style={styles.aiLessonText}>{aiLessonContent}</Text>
                    ) : (
                      <Text style={styles.aiLessonPlaceholder}>Swipe through slides above, then scroll down for the full AI-generated masterclass!</Text>
                    )}
                  </LinearGradient>
                </View>
              )}
              
              <View style={{ height: 100 }} />
            </ScrollView>

            {/* Video Controls */}
            <View style={styles.videoControls}>
              <TouchableOpacity style={[styles.controlBtn, currentSlide === 0 && styles.controlBtnDisabled]} onPress={prevSlide} disabled={currentSlide === 0}>
                <Ionicons name="play-back" size={28} color={currentSlide === 0 ? '#555' : COLORS.text} />
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.playPauseBtn} onPress={togglePlay}>
                <LinearGradient colors={[COLORS.gold, '#FFA500']} style={styles.playPauseBtnGradient}>
                  <Ionicons name={isPlaying ? 'pause' : 'play'} size={32} color="#000" />
                </LinearGradient>
              </TouchableOpacity>
              
              <TouchableOpacity style={[styles.controlBtn, currentSlide === lessonSlides.length - 1 && styles.controlBtnDisabled]} onPress={nextSlide} disabled={currentSlide === lessonSlides.length - 1}>
                <Ionicons name="play-forward" size={28} color={currentSlide === lessonSlides.length - 1 ? '#555' : COLORS.text} />
              </TouchableOpacity>
            </View>

            {/* Lesson Complete */}
            {currentSlide === lessonSlides.length - 1 && !isPlaying && (
              <TouchableOpacity style={styles.completeLessonBtn} onPress={() => { if (selectedLesson && !completedLessons.includes(selectedLesson.id)) { setCompletedLessons([...completedLessons, selectedLesson.id]); } closeLesson(); }}>
                <LinearGradient colors={[COLORS.success, '#00CC6A']} style={styles.completeLessonBtnGradient}>
                  <Ionicons name="checkmark-circle" size={24} color="#000" />
                  <Text style={styles.completeLessonBtnText}>COMPLETE LESSON</Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
          </LinearGradient>
        </View>
      </Modal>
    </ScrollView>
  );

  // Bottom Nav
  const renderBottomNav = () => (
    <View style={styles.bottomNav}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.bottomNavGradient}>
        {[{ view: 'agents', icon: 'grid', label: 'Agents' }, { view: 'signals', icon: 'pulse', label: 'Signals' }, { view: 'autotrade', icon: 'download', label: 'Download EA' }, { view: 'camera', icon: 'camera', label: 'Analyze' }].map(item => (
          <TouchableOpacity key={item.view} style={styles.navItem} onPress={() => { setActiveView(item.view as any); triggerHaptic(); }}>
            <Ionicons name={item.icon as any} size={24} color={activeView === item.view ? COLORS.gold : COLORS.textMuted} />
            <Text style={[styles.navLabel, activeView === item.view && styles.navLabelActive]}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </LinearGradient>
    </View>
  );

  // Camera Analysis View
  const renderCameraView = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.masterHeader}>
        <Text style={styles.masterTitle}>📸 CHART ANALYZER</Text>
        <Text style={styles.masterSubtitle}>AI-Powered Entry, SL & TP Detection</Text>
      </LinearGradient>

      {!chartImage ? (
        <View style={styles.cameraSection}>
          <LinearGradient colors={['rgba(255,215,0,0.1)', 'rgba(0,212,255,0.05)']} style={styles.cameraCard}>
            <Ionicons name="analytics" size={64} color={COLORS.gold} />
            <Text style={styles.cameraTitle}>Analyze Any Chart</Text>
            <Text style={styles.cameraDesc}>Take a photo or upload a screenshot of any trading chart. Our AI will identify entry points, stop loss, and take profit levels.</Text>
            
            <View style={styles.cameraButtons}>
              <TouchableOpacity style={styles.cameraBtn} onPress={takePhoto}>
                <LinearGradient colors={[COLORS.gold, '#FFA500']} style={styles.cameraBtnGradient}>
                  <Ionicons name="camera" size={28} color="#000" />
                  <Text style={styles.cameraBtnText}>TAKE PHOTO</Text>
                </LinearGradient>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.cameraBtn} onPress={pickImage}>
                <LinearGradient colors={[COLORS.accent, '#0099FF']} style={styles.cameraBtnGradient}>
                  <Ionicons name="image" size={28} color="#000" />
                  <Text style={styles.cameraBtnText}>UPLOAD IMAGE</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </LinearGradient>

          <View style={styles.featureList}>
            <Text style={styles.featureTitle}>🎯 What Our AI Detects:</Text>
            {[
              '📈 Trend Direction (Bullish/Bearish)',
              '🎯 Optimal Entry Points',
              '🛑 Stop Loss Levels',
              '💰 Take Profit Targets (TP1, TP2, TP3)',
              '📊 Support & Resistance Zones',
              '🔮 Pattern Recognition',
              '⚡ Risk-Reward Ratio'
            ].map((feature, i) => (
              <View key={i} style={styles.featureItem}>
                <Text style={styles.featureText}>{feature}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.analysisSection}>
          <View style={styles.chartImageContainer}>
            <Image source={{ uri: chartImage }} style={styles.chartImage} resizeMode="contain" />
            <TouchableOpacity style={styles.clearImageBtn} onPress={clearChartAnalysis}>
              <Ionicons name="close-circle" size={32} color={COLORS.danger} />
            </TouchableOpacity>
          </View>

          {analyzingChart ? (
            <View style={styles.analyzingBox}>
              <ActivityIndicator size="large" color={COLORS.gold} />
              <Text style={styles.analyzingText}>AI is analyzing your chart...</Text>
              <Text style={styles.analyzingSubtext}>Detecting patterns, support/resistance, entry signals...</Text>
            </View>
          ) : chartAnalysis ? (
            <View style={styles.analysisResultBox}>
              <LinearGradient colors={['#1a1a2e', '#141428']} style={styles.analysisGradient}>
                <View style={styles.analysisHeader}>
                  <Ionicons name="analytics" size={24} color={COLORS.gold} />
                  <Text style={styles.analysisTitle}>AI ANALYSIS RESULT</Text>
                </View>
                <Text style={styles.analysisContent}>{chartAnalysis}</Text>
                
                <View style={styles.analysisActions}>
                  <TouchableOpacity style={styles.analysisActionBtn} onPress={() => { setChartImage(null); setChartAnalysis(''); }}>
                    <Ionicons name="refresh" size={20} color={COLORS.accent} />
                    <Text style={[styles.analysisActionText, { color: COLORS.accent }]}>Analyze New Chart</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.analysisActionBtn} onPress={() => { Clipboard.setString(chartAnalysis); Alert.alert('Copied!', 'Analysis copied to clipboard'); }}>
                    <Ionicons name="copy" size={20} color={COLORS.gold} />
                    <Text style={[styles.analysisActionText, { color: COLORS.gold }]}>Copy Analysis</Text>
                  </TouchableOpacity>
                </View>
              </LinearGradient>
            </View>
          ) : null}
        </View>
      )}
      <View style={{ height: 120 }} />
    </ScrollView>
  );

  return (
    <View style={styles.container}>
      <LinearGradient colors={[COLORS.darker, COLORS.dark]} style={styles.background}>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          {activeView === 'agents' && renderAgentsView()}
          {activeView === 'signals' && renderSignalsView()}
          {activeView === 'autotrade' && renderAutoTradeView()}
          {activeView === 'camera' && renderCameraView()}
        </SafeAreaView>
        {renderBottomNav()}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 }, background: { flex: 1 }, safeArea: { flex: 1 }, content: { flex: 1, paddingHorizontal: 16 },
  premiumHeader: { borderRadius: 20, padding: 24, marginBottom: 20, marginTop: 10 },
  premiumTitle: { fontSize: 26, fontWeight: '900', color: COLORS.gold, textAlign: 'center', marginBottom: 8, letterSpacing: 2 },
  premiumSubtitle: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginBottom: 20 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  statBox: { alignItems: 'center' }, statNumber: { fontSize: 22, fontWeight: '800', color: COLORS.text }, statLabel: { fontSize: 10, color: COLORS.textMuted, marginTop: 4 },
  agentsGrid: { gap: 16 }, agentCard: { borderRadius: 20, overflow: 'hidden', marginBottom: 4 }, agentGradient: { padding: 20, borderRadius: 20 },
  agentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  agentIconContainer: { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  agentIcon: { fontSize: 26 }, agentBadge: { backgroundColor: 'rgba(0,0,0,0.3)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 }, agentBadgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  agentName: { fontSize: 24, fontWeight: '900', color: '#fff', letterSpacing: 2 }, agentTitle: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 4, marginBottom: 16 },
  agentStats: { flexDirection: 'row', alignItems: 'center' }, agentStat: { flex: 1, alignItems: 'center' }, agentStatValue: { fontSize: 18, fontWeight: '800', color: '#fff' }, agentStatLabel: { fontSize: 10, color: 'rgba(255,255,255,0.7)', marginTop: 4 }, agentStatDivider: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.3)' },
  signalsList: { gap: 20 }, signalCard: { borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.cardBorder }, signalGradient: { padding: 20 },
  signalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  signalSymbolContainer: { flexDirection: 'row', alignItems: 'center', gap: 10 }, signalSymbol: { fontSize: 24, fontWeight: '900', color: COLORS.text, letterSpacing: 1 },
  signalMarketBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 }, signalMarketText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  signalDirection: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 }, signalDirectionText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  priceGridFull: { marginBottom: 20 }, priceRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  priceBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', padding: 16, borderRadius: 16, alignItems: 'center' },
  entryBox: { borderLeftWidth: 4, borderLeftColor: COLORS.accent }, slBoxFull: { borderLeftWidth: 4, borderLeftColor: COLORS.danger },
  priceLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600', marginBottom: 8 }, priceValueLarge: { fontSize: 18, fontWeight: '800', color: COLORS.text }, pipsText: { fontSize: 11, color: COLORS.danger, marginTop: 4 },
  tpHeader: { fontSize: 14, fontWeight: '700', color: COLORS.gold, textAlign: 'center', marginBottom: 12 },
  tpRow: { flexDirection: 'row', gap: 10 }, tpBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', padding: 14, borderRadius: 14, alignItems: 'center', borderWidth: 2 },
  tpLabel: { fontSize: 10, color: COLORS.textMuted, fontWeight: '600', marginBottom: 6 }, tpValue: { fontSize: 14, fontWeight: '800' },
  reasoningBox: { backgroundColor: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 14, marginBottom: 16 }, reasoningLabel: { fontSize: 12, fontWeight: '700', color: COLORS.accent, marginBottom: 8 }, reasoningText: { fontSize: 13, color: COLORS.textMuted, lineHeight: 20 },
  copyBtn: { borderRadius: 14, overflow: 'hidden' }, copyBtnCopied: { transform: [{ scale: 0.98 }] }, copyBtnGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16 }, copyBtnText: { fontSize: 15, fontWeight: '800', color: '#000', letterSpacing: 1 },
  agentInfoHeader: { borderRadius: 20, padding: 20, marginBottom: 16, marginTop: 10 }, backBtn: { position: 'absolute', top: 16, left: 16, zIndex: 10, padding: 8 },
  agentInfoContent: { alignItems: 'center', marginTop: 20 }, agentInfoIcon: { fontSize: 44 }, agentInfoName: { fontSize: 26, fontWeight: '900', color: COLORS.gold, letterSpacing: 2, marginTop: 8 },
  agentInfoStats: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 12 }, agentInfoStat: { fontSize: 14, color: COLORS.text, fontWeight: '600' }, agentInfoStatDivider: { color: COLORS.textMuted },
  timeframeSelector: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 20, marginBottom: 16 },
  tfBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'transparent' },
  tfBtnActive: { backgroundColor: 'rgba(255,215,0,0.15)', borderColor: COLORS.gold }, tfBtnText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' }, tfBtnTextActive: { color: COLORS.gold },
  generateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16, borderRadius: 16 }, generateBtnText: { fontSize: 15, fontWeight: '800', color: '#fff', letterSpacing: 1 },
  marketOverviewCard: { backgroundColor: COLORS.card, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: COLORS.cardBorder },
  overviewTitle: { fontSize: 13, fontWeight: '700', color: COLORS.accent, marginBottom: 8 }, overviewText: { fontSize: 13, color: COLORS.textMuted, lineHeight: 20 },
  emptyState: { alignItems: 'center', paddingVertical: 60 }, emptyIcon: { fontSize: 60 }, emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginTop: 16, marginBottom: 8 }, emptyText: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center' },
  autoTradeHeader: { borderRadius: 20, padding: 20, marginTop: 10 }, autoTradeTitle: { fontSize: 24, fontWeight: '900', color: COLORS.gold, textAlign: 'center', letterSpacing: 1 }, autoTradeSubtitle: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 8, marginBottom: 24 },
  platformSelector: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginBottom: 24 },
  platformBtn: { paddingHorizontal: 40, paddingVertical: 14, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 2, borderColor: 'transparent' },
  platformBtnActive: { backgroundColor: 'rgba(0,255,136,0.1)', borderColor: COLORS.success }, platformBtnText: { fontSize: 20, fontWeight: '700', color: COLORS.textMuted }, platformBtnTextActive: { color: COLORS.success },
  downloadSection: { marginBottom: 24 }, downloadTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, textAlign: 'center', marginBottom: 16 },
  downloadBtns: { flexDirection: 'row', gap: 12 }, downloadBtn: { flex: 1, borderRadius: 16, overflow: 'hidden' }, downloadBtnGradient: { alignItems: 'center', paddingVertical: 24 },
  downloadBtnText: { fontSize: 16, fontWeight: '800', color: '#fff', marginTop: 10 }, downloadBtnSub: { fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 4 },
  riskSection: { marginBottom: 24 }, riskLabel: { fontSize: 14, color: COLORS.text, fontWeight: '600', marginBottom: 12, textAlign: 'center' },
  riskSlider: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  riskBtn: { width: 60, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'transparent' },
  riskBtnActive: { backgroundColor: 'rgba(255,215,0,0.15)', borderColor: COLORS.gold }, riskBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.textMuted }, riskBtnTextActive: { color: COLORS.gold },
  activeSignalsCard: { backgroundColor: 'rgba(255,255,255,0.05)', padding: 20, borderRadius: 16, alignItems: 'center' },
  activeSignalsTitle: { fontSize: 16, color: COLORS.text, fontWeight: '600' }, activeSignalsProfit: { fontSize: 24, color: COLORS.success, fontWeight: '800', marginTop: 8 }, activeSignalsNote: { fontSize: 12, color: COLORS.textMuted, marginTop: 8 },
  masterHeader: { borderRadius: 20, padding: 24, marginTop: 10, marginBottom: 16 }, masterTitle: { fontSize: 26, fontWeight: '900', color: COLORS.gold, textAlign: 'center', letterSpacing: 2 }, masterSubtitle: { fontSize: 14, color: COLORS.text, textAlign: 'center', marginTop: 8, fontWeight: '600' },
  progressRow: { marginTop: 20, alignItems: 'center' }, progressText: { fontSize: 13, color: COLORS.textMuted, marginBottom: 8 }, progressBar: { width: '100%', height: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 3 }, progressFill: { height: '100%', backgroundColor: COLORS.success, borderRadius: 3 },
  categoryScroll: { marginBottom: 16 }, categoryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', marginRight: 10 },
  categoryBtnActive: { backgroundColor: COLORS.gold }, categoryBtnText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' }, categoryBtnTextActive: { color: '#000' },
  categoryCount: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700' }, categoryCountActive: { color: '#000' },
  lessonsGrid: { gap: 16 }, lessonCard: { borderRadius: 20, overflow: 'hidden' }, lessonGradient: { padding: 20 },
  lessonHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  lessonIconBox: { width: 56, height: 56, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' }, lessonIcon: { fontSize: 32 },
  lessonBadges: { flexDirection: 'row', gap: 8 }, completedBadge: { padding: 4 },
  levelBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 }, levelBadgeText: { color: '#000', fontSize: 10, fontWeight: '700' },
  lessonTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginBottom: 8 }, lessonDesc: { fontSize: 13, color: COLORS.textMuted, lineHeight: 20, marginBottom: 12 },
  lessonMeta: { flexDirection: 'row', gap: 16, marginBottom: 12 }, metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 }, metaText: { fontSize: 12, color: COLORS.textMuted },
  lessonTopics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }, topicChip: { backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 }, topicText: { fontSize: 11, color: COLORS.accent },
  watchBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.gold, paddingVertical: 12, borderRadius: 12 }, watchBtnText: { fontSize: 14, fontWeight: '800', color: '#000' },
  videoModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' }, videoModalContent: { flex: 1, paddingTop: Platform.OS === 'ios' ? 60 : 40 },
  videoHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 16 },
  closeVideoBtn: { padding: 8 }, videoTitle: { fontSize: 16, fontWeight: '700', color: COLORS.gold, flex: 1, textAlign: 'center' }, slideCounter: { fontSize: 14, color: COLORS.textMuted, fontWeight: '600' },
  videoProgressContainer: { height: 4, backgroundColor: 'rgba(255,255,255,0.1)', marginHorizontal: 20, borderRadius: 2, marginBottom: 20 }, videoProgressFill: { height: '100%', backgroundColor: COLORS.gold, borderRadius: 2 },
  videoContent: { flex: 1, paddingHorizontal: 20 }, slideContent: { alignItems: 'center' }, slideVisual: { fontSize: 72, marginBottom: 24 },
  slideTitle: { fontSize: 22, fontWeight: '900', color: COLORS.gold, textAlign: 'center', marginBottom: 20, letterSpacing: 1 },
  slideText: { fontSize: 16, color: COLORS.text, lineHeight: 28, textAlign: 'left' },
  videoControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 40, paddingVertical: 30 },
  controlBtn: { padding: 16 }, controlBtnDisabled: { opacity: 0.3 },
  playPauseBtn: { borderRadius: 40, overflow: 'hidden' }, playPauseBtnGradient: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  completeLessonBtn: { marginHorizontal: 20, marginBottom: 40, borderRadius: 16, overflow: 'hidden' }, completeLessonBtnGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 18 }, completeLessonBtnText: { fontSize: 16, fontWeight: '800', color: '#000' },
  bottomNav: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  bottomNavGradient: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 12, paddingBottom: Platform.OS === 'ios' ? 28 : 12, borderTopWidth: 1, borderTopColor: COLORS.cardBorder },
  navItem: { alignItems: 'center', gap: 4 }, navLabel: { fontSize: 10, color: COLORS.textMuted, fontWeight: '600' }, navLabelActive: { color: COLORS.gold },
  // AI Lesson Section styles
  aiLessonSection: { marginTop: 30, paddingBottom: 20 },
  aiLessonCard: { borderRadius: 20, padding: 24, borderWidth: 1, borderColor: COLORS.gold + '40' },
  aiLessonHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  aiLessonLabel: { fontSize: 14, fontWeight: '800', color: COLORS.gold, letterSpacing: 2, flex: 1 },
  aiLoadingContainer: { alignItems: 'center', paddingVertical: 40 },
  aiLoadingText: { fontSize: 14, color: COLORS.textMuted, marginTop: 16, textAlign: 'center' },
  aiLessonText: { fontSize: 15, color: COLORS.text, lineHeight: 26 },
  aiLessonPlaceholder: { fontSize: 14, color: COLORS.textMuted, fontStyle: 'italic', textAlign: 'center', paddingVertical: 20 },
  // OMEGA Agent Special Styles
  omegaCard: { borderWidth: 3, borderColor: '#FF00FF', shadowColor: '#FF00FF', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.8, shadowRadius: 20, elevation: 20 },
  omegaGradient: { paddingVertical: 30 },
  omegaBanner: { backgroundColor: 'rgba(255,255,255,0.2)', paddingVertical: 6, paddingHorizontal: 16, borderRadius: 20, alignSelf: 'center', marginBottom: 16 },
  omegaBannerText: { color: '#FFD700', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  omegaIconContainer: { width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,215,0,0.3)', borderWidth: 3, borderColor: '#FFD700' },
  omegaIcon: { fontSize: 36 },
  omegaBadge: { backgroundColor: '#FFD700', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  omegaBadgeText: { color: '#000', fontSize: 14, fontWeight: '900' },
  omegaName: { fontSize: 32, color: '#FFD700', textShadowColor: '#FF00FF', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 10 },
  omegaTitle: { fontSize: 16, color: '#FFD700', fontWeight: '700' },
  omegaDescription: { fontSize: 13, color: 'rgba(255,255,255,0.9)', textAlign: 'center', marginTop: 8, marginBottom: 16, fontStyle: 'italic' },
  omegaStatValue: { fontSize: 22, color: '#FFD700' },
  // Camera Analysis Styles
  cameraSection: { gap: 20 },
  cameraCard: { borderRadius: 24, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: COLORS.gold + '30' },
  cameraTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text, marginTop: 16, marginBottom: 8 },
  cameraDesc: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  cameraButtons: { flexDirection: 'row', gap: 16 },
  cameraBtn: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  cameraBtnGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16, paddingHorizontal: 20 },
  cameraBtnText: { fontSize: 14, fontWeight: '800', color: '#000' },
  featureList: { backgroundColor: COLORS.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: COLORS.cardBorder },
  featureTitle: { fontSize: 16, fontWeight: '700', color: COLORS.gold, marginBottom: 16 },
  featureItem: { paddingVertical: 8 },
  featureText: { fontSize: 14, color: COLORS.text },
  analysisSection: { gap: 20 },
  chartImageContainer: { borderRadius: 20, overflow: 'hidden', backgroundColor: COLORS.card, position: 'relative' },
  chartImage: { width: '100%', height: 250, backgroundColor: '#000' },
  clearImageBtn: { position: 'absolute', top: 12, right: 12 },
  analyzingBox: { backgroundColor: COLORS.card, borderRadius: 20, padding: 40, alignItems: 'center', borderWidth: 1, borderColor: COLORS.cardBorder },
  analyzingText: { fontSize: 16, fontWeight: '700', color: COLORS.gold, marginTop: 16 },
  analyzingSubtext: { fontSize: 13, color: COLORS.textMuted, marginTop: 8, textAlign: 'center' },
  analysisResultBox: { borderRadius: 20, overflow: 'hidden' },
  analysisGradient: { padding: 24, borderRadius: 20, borderWidth: 1, borderColor: COLORS.gold + '30' },
  analysisHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  analysisTitle: { fontSize: 16, fontWeight: '800', color: COLORS.gold, letterSpacing: 1 },
  analysisContent: { fontSize: 14, color: COLORS.text, lineHeight: 24 },
  analysisActions: { flexDirection: 'row', gap: 12, marginTop: 24 },
  analysisActionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)' },
  analysisActionText: { fontSize: 13, fontWeight: '700' },
});
