import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  Platform, Alert, Modal, ActivityIndicator, Animated, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const { width: SCREEN_WIDTH } = Dimensions.get('window');

const COLORS = {
  primary: '#FFD700',
  accent: '#00D4FF',
  success: '#00FF88',
  danger: '#FF4757',
  dark: '#0a0a12',
  darker: '#050508',
  card: '#141428',
  cardBorder: '#2a2a4e',
  text: '#FFFFFF',
  textMuted: '#8a8aa3',
  gold: '#FFD700',
  purple: '#9B59B6',
};

// Voice options for narration
const VOICE_OPTIONS = [
  { id: 'male', name: 'Marcus', gender: 'male', icon: '👨‍💼', description: 'Professional Male Voice', language: 'en-US' },
  { id: 'female', name: 'Sarah', gender: 'female', icon: '👩‍💼', description: 'Professional Female Voice', language: 'en-US' },
];

// Pre-built video course templates
const VIDEO_COURSES = [
  { id: 'beginner', title: 'Trading Beginner Masterclass', icon: '🎓', color: '#00FF88', duration: '15 min' },
  { id: 'smart_money', title: 'Smart Money Concepts', icon: '🏦', color: '#FFD700', duration: '20 min' },
  { id: 'price_action', title: 'Price Action Mastery', icon: '📊', color: '#00D4FF', duration: '18 min' },
  { id: 'scalping', title: 'Pro Scalping Strategies', icon: '⚡', color: '#FF6B00', duration: '12 min' },
  { id: 'psychology', title: 'Trading Psychology', icon: '🧠', color: '#9B59B6', duration: '10 min' },
  { id: 'crypto', title: 'Crypto Trading Secrets', icon: '₿', color: '#F39C12', duration: '15 min' },
  { id: 'account_growth', title: '$50 to $10,000 Blueprint', icon: '🚀', color: '#E91E63', duration: '12 min' },
  { id: 'indicators', title: 'RSI & MACD Mastery', icon: '📈', color: '#3498DB', duration: '14 min' },
];

interface VideoScript {
  id: string;
  title: string;
  voice: 'male' | 'female';
  scenes: Array<{
    title: string;
    narration: string;
    visual: string;
    duration: number;
  }>;
  totalDuration: string;
  createdAt: Date;
}

export default function AcademyScreen() {
  const [activeTab, setActiveTab] = useState<'studio' | 'courses' | 'library'>('studio');
  const [selectedVoice, setSelectedVoice] = useState<'male' | 'female'>('male');
  const [customTopic, setCustomTopic] = useState('');
  const [videoType, setVideoType] = useState<'strategy' | 'analysis' | 'psychology' | 'custom'>('strategy');
  const [loading, setLoading] = useState(false);
  const [generatedVideos, setGeneratedVideos] = useState<VideoScript[]>([]);
  
  // Video player state
  const [currentVideo, setCurrentVideo] = useState<VideoScript | null>(null);
  const [currentScene, setCurrentScene] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const progressAnim = useRef(new Animated.Value(0)).current;

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  }, []);

  // Stop speech when component unmounts or video closes
  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  // Generate comprehensive video script with AI trading knowledge
  const generateVideoScript = async (topic: string, voice: 'male' | 'female'): Promise<VideoScript> => {
    const scenes = generateTradingScenes(topic);
    
    return {
      id: `video_${Date.now()}`,
      title: topic,
      voice,
      scenes,
      totalDuration: `${Math.ceil(scenes.length * 1.5)} min`,
      createdAt: new Date(),
    };
  };

  // Generate trading lesson scenes with professional content
  const generateTradingScenes = (topic: string): VideoScript['scenes'] => {
    const topicLower = topic.toLowerCase();
    
    // Smart Money Concepts
    if (topicLower.includes('smart money') || topicLower.includes('smc')) {
      return [
        { title: 'Introduction', narration: 'Welcome to Smart Money Concepts, the trading methodology used by banks and institutional traders to move billions in the markets. In this video, you will learn exactly how the big players operate and how you can trade alongside them for consistent profits.', visual: '🏦💰', duration: 15 },
        { title: 'What is Smart Money?', narration: 'Smart Money refers to institutional capital, which includes banks, hedge funds, and market makers. These entities control over 90% of daily trading volume. Unlike retail traders who react to price, smart money CREATES price movements through strategic accumulation and distribution.', visual: '📊', duration: 18 },
        { title: 'Order Blocks Explained', narration: 'An Order Block is the last opposing candle before a strong impulsive move. For bullish order blocks, look for the last bearish candle before price shoots up. For bearish order blocks, find the last bullish candle before price crashes down. This is where institutions placed their orders.', visual: '🎯', duration: 20 },
        { title: 'How to Trade Order Blocks', narration: 'Step one: Identify the trend direction on higher timeframes. Step two: Wait for price to return to the order block zone. Step three: Look for a confirmation candle showing rejection. Step four: Enter with your stop loss just beyond the order block. Step five: Target the next liquidity zone.', visual: '📈', duration: 22 },
        { title: 'Liquidity Concepts', narration: 'Liquidity is where stop losses cluster. Buy-side liquidity sits above swing highs where shorts have their stops. Sell-side liquidity sits below swing lows where longs have their stops. Smart money HUNTS these zones before reversing. This is why your stops get hit before price goes your way.', visual: '💧', duration: 20 },
        { title: 'Market Structure', narration: 'In an uptrend, price makes higher highs and higher lows. In a downtrend, price makes lower highs and lower lows. A Break of Structure, or BOS, confirms trend continuation. A Change of Character, or CHOCH, signals a potential reversal. Always trade WITH the structure, never against it.', visual: '📊', duration: 18 },
        { title: 'The Perfect Entry Model', narration: 'Here is the institutional entry model: First, identify the trend. Second, wait for a liquidity sweep. Third, find your order block. Fourth, get confirmation. Fifth, enter with tight risk. Your stop should be 10 to 20 pips, and your target should be 3 times your risk minimum.', visual: '🎯', duration: 22 },
        { title: 'Risk Management', narration: 'Never risk more than 1 to 2 percent per trade. This means on a $1000 account, your maximum loss per trade is $10 to $20. Use proper lot sizing. A mini lot moves $1 per pip. Calculate your lot size based on your stop loss distance divided by your risk amount.', visual: '🛡️', duration: 18 },
        { title: 'Summary', narration: 'To summarize Smart Money Concepts: Trade with the trend. Wait for liquidity sweeps. Enter at order blocks with confirmation. Use tight stops and wide targets. Never risk more than 2%. Practice on a demo account for at least one month before going live. Consistency beats perfection every time.', visual: '✅', duration: 20 },
      ];
    }
    
    // Scalping
    if (topicLower.includes('scalp')) {
      return [
        { title: 'Welcome to Scalping', narration: 'Welcome to Professional Scalping Strategies. Scalping is the art of taking quick profits from small price movements. In this video, you will learn how to consistently make 5 to 20 pips multiple times per day.', visual: '⚡', duration: 12 },
        { title: 'What is Scalping?', narration: 'Scalping means entering and exiting trades within minutes, sometimes seconds. You are not looking for home runs. You are looking for consistent base hits. A good scalper aims for a 70% or higher win rate with small, controlled losses.', visual: '📊', duration: 15 },
        { title: 'Best Timeframes', narration: 'For scalping, use the 1-minute and 5-minute charts for entries. Check the 15-minute and 1-hour charts for overall trend direction. Never scalp against the higher timeframe trend. The trend is your friend.', visual: '⏱️', duration: 14 },
        { title: 'Best Sessions', narration: 'The London session from 3 AM to 6 AM Eastern is excellent for scalping. The New York session from 8 AM to 11 AM Eastern has the highest volatility. The London-New York overlap from 8 AM to noon Eastern is the golden window. Avoid the Asian session as spreads are wider and movement is slower.', visual: '🌍', duration: 18 },
        { title: 'Scalping Strategy 1', narration: 'The Range Breakout Strategy. Identify a consolidation range on the 5-minute chart. Wait for a strong candle to close outside the range. Enter in the direction of the breakout. Stop loss is 5 pips on the opposite side of the range. Take profit is 8 to 12 pips.', visual: '📈', duration: 18 },
        { title: 'Scalping Strategy 2', narration: 'The EMA Pullback Strategy. Add the 9 EMA and 21 EMA to your chart. In an uptrend, wait for price to pull back to the 9 or 21 EMA. Enter when you see a rejection candle. Stop loss is 8 pips below the EMA. Target is 12 to 15 pips.', visual: '📊', duration: 18 },
        { title: 'Risk Rules', narration: 'Scalping risk rules are critical. Risk only half a percent to 1 percent per trade. Set a daily loss limit of 3 percent. Stop trading after 3 consecutive losses. Never revenge trade. Keep a trading journal of every scalp.', visual: '🛡️', duration: 16 },
        { title: 'Summary', narration: 'Scalping requires discipline, fast execution, and strict risk management. Trade only during high-volume sessions. Use tight stops and realistic targets. Master one strategy before adding more. Practice for at least 100 trades on demo before going live.', visual: '✅', duration: 15 },
      ];
    }

    // Account Growth
    if (topicLower.includes('$50') || topicLower.includes('growth') || topicLower.includes('account')) {
      return [
        { title: 'The Growth Blueprint', narration: 'Welcome to the $50 to $10,000 Account Growth Blueprint. This is not a get-rich-quick scheme. This is a systematic approach to compounding small gains into life-changing capital over 6 to 12 months.', visual: '🚀', duration: 14 },
        { title: 'The Math of Compounding', narration: 'Here is the magic formula. If you make just 10% per week consistently, $50 becomes $130 in one month, $500 in 3 months, $4000 in 6 months, and over $10,000 in 9 months. The key is CONSISTENCY, not big wins.', visual: '📊', duration: 16 },
        { title: 'Phase 1: $50 to $200', narration: 'In phase one, your only goal is survival. Trade micro lots of 0.01. Risk maximum 3% per trade which is $1.50 on a $50 account. Focus on ONE strategy only. Aim for 2 to 3 quality trades per day. Target 10 to 15% weekly gains.', visual: '🎯', duration: 18 },
        { title: 'Phase 2: $200 to $1000', narration: 'Once you hit $200, increase to 0.02 to 0.03 lots. Reduce risk to 2% per trade. You should have a proven strategy by now. Aim for 8 to 10% weekly. Start withdrawing 10% of profits to prove the system works.', visual: '📈', duration: 17 },
        { title: 'Phase 3: $1000 to $5000', narration: 'At $1000, you are trading like a professional. Use 0.05 to 0.1 lots. Risk 1 to 2% maximum. Aim for 5 to 8% weekly. Withdraw 20% of profits monthly. This protects your gains and builds confidence.', visual: '💰', duration: 17 },
        { title: 'Phase 4: $5000 to $10000', narration: 'At this level, capital preservation is everything. Use 0.2 to 0.5 lots. Never risk more than 1% per trade. Aim for 3 to 5% weekly. You are now generating $150 to $500 per week in pure profit. Withdraw 30% monthly.', visual: '🏆', duration: 18 },
        { title: 'Protection Rules', narration: 'Never lose more than 5% in one day. Never lose more than 10% in one week. After hitting either limit, stop trading and review. Scale down lot size during losing streaks. Your account is your business, protect it at all costs.', visual: '🛡️', duration: 16 },
        { title: 'Summary', narration: 'The journey from $50 to $10,000 is a marathon, not a sprint. Focus on percentage gains, not dollar amounts. Compound consistently. Protect your capital. Withdraw profits regularly. Trust the process and in 6 to 12 months, you will achieve your goal.', visual: '✅', duration: 15 },
      ];
    }

    // Psychology
    if (topicLower.includes('psychology') || topicLower.includes('mindset')) {
      return [
        { title: 'Trading Psychology', narration: 'Welcome to Trading Psychology Mastery. 80% of trading success comes from psychology, only 20% from strategy. You can have the best system in the world, but without mental discipline, you will fail. Let me show you how to master your mind.', visual: '🧠', duration: 15 },
        { title: 'The Fear Problem', narration: 'Fear causes you to skip valid setups, close winners too early, move your stop loss, and freeze during execution. The solution is to accept risk BEFORE you enter. Write down your risk amount. Say out loud: I am okay losing this amount. Then execute without hesitation.', visual: '😨', duration: 18 },
        { title: 'The Greed Problem', narration: 'Greed makes you overtrade, oversize positions, hold winners too long hoping for more, and take random setups. The cure is to set fixed daily targets. When you hit 2% profit, stop trading. Take what the market gives you and walk away.', visual: '🤑', duration: 17 },
        { title: 'Revenge Trading', narration: 'Revenge trading is the account killer. After a loss, your brain screams: Make it back now! You then take bigger positions on worse setups and lose even more. The rule is simple: After 2 consecutive losses, close your platform. Come back tomorrow with a fresh mind.', visual: '😤', duration: 18 },
        { title: 'Building Discipline', narration: 'Discipline is a muscle you must train daily. Create a pre-market routine. Write your rules on paper. Before each trade, ask: Does this follow my rules? Grade yourself daily not on profits, but on rule following. Reward discipline, not results.', visual: '💪', duration: 17 },
        { title: 'The Trading Journal', narration: 'Every professional trader keeps a journal. Record: Date, pair, direction, entry reason, exit reason, profit or loss, emotions felt, and a screenshot. Review weekly. Look for patterns in your mistakes. Your journal is your path to improvement.', visual: '📓', duration: 16 },
        { title: 'Summary', narration: 'Master your psychology by accepting risk before entry, controlling fear and greed, never revenge trading, building daily discipline, and keeping a detailed journal. Your mind is your greatest asset or your biggest enemy. Choose to make it your asset.', visual: '✅', duration: 15 },
      ];
    }

    // Default comprehensive trading video
    return [
      { title: 'Welcome', narration: `Welcome to this comprehensive lesson on ${topic}. I am your AI trading instructor with over 1 million IQ in market analysis. In this video, you will learn proven strategies that professional traders use daily.`, visual: '🎬', duration: 12 },
      { title: 'Core Concepts', narration: `Understanding ${topic} is essential for consistent profitability. The key principles include proper market analysis, risk management, and disciplined execution. Let me break down each component for you.`, visual: '📊', duration: 15 },
      { title: 'Strategy Overview', narration: 'A winning strategy has three parts. First, clear entry rules based on price action or indicators. Second, defined risk management with stop losses and position sizing. Third, specific exit targets with at least 1 to 2 risk reward ratio.', visual: '🎯', duration: 16 },
      { title: 'Entry Technique', narration: 'For entries, wait for confirmation. Never enter on the first touch of a level. Look for rejection candles like pin bars or engulfing patterns. Enter on the close of the confirmation candle. Place your stop loss beyond the recent swing point.', visual: '📈', duration: 18 },
      { title: 'Risk Management', narration: 'Risk management is non-negotiable. Risk 1 to 2% maximum per trade. On a $1000 account, that means $10 to $20 risk. Calculate your lot size by dividing your risk by your stop loss in pips. Never move your stop loss further away.', visual: '🛡️', duration: 17 },
      { title: 'Exit Strategy', narration: 'For exits, use multiple take profit levels. Take 50% at 1 to 1 risk reward. Move stop to breakeven. Take another 25% at 2 to 1. Let the final 25% run with a trailing stop. This locks in profits while allowing for bigger moves.', visual: '💰', duration: 16 },
      { title: 'Common Mistakes', narration: 'Avoid these mistakes: Overtrading when bored. Revenge trading after losses. Moving stops further away. Not using a trading journal. Trading during news events without experience. These mistakes kill accounts faster than bad strategies.', visual: '⚠️', duration: 17 },
      { title: 'Summary', narration: `To summarize ${topic}: Follow your rules strictly. Manage risk religiously. Be patient for quality setups. Keep a detailed journal. Practice on demo before risking real money. Consistency and discipline will make you profitable.`, visual: '✅', duration: 14 },
    ];
  };

  // Generate video from course
  const generateFromCourse = async (course: typeof VIDEO_COURSES[0]) => {
    triggerHaptic();
    setLoading(true);
    
    const video = await generateVideoScript(course.title, selectedVoice);
    setGeneratedVideos(prev => [video, ...prev]);
    setCurrentVideo(video);
    setCurrentScene(0);
    setLoading(false);
    
    Alert.alert('✅ Video Ready!', `${course.title} has been generated with ${selectedVoice === 'male' ? 'Marcus' : 'Sarah'}'s voice!`);
  };

  // Generate custom video
  const generateCustomVideo = async () => {
    if (!customTopic.trim()) {
      Alert.alert('Enter Topic', 'Please enter a topic for your video.');
      return;
    }
    
    triggerHaptic();
    setLoading(true);
    
    const video = await generateVideoScript(customTopic, selectedVoice);
    setGeneratedVideos(prev => [video, ...prev]);
    setCurrentVideo(video);
    setCurrentScene(0);
    setCustomTopic('');
    setLoading(false);
    
    Alert.alert('✅ Video Created!', 'Your custom trading video is ready!');
  };

  // Play/Pause narration
  const togglePlayback = async () => {
    if (!currentVideo) return;
    
    triggerHaptic();
    
    if (isSpeaking) {
      Speech.stop();
      setIsSpeaking(false);
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      await speakCurrentScene();
    }
  };

  // Speak the current scene narration
  const speakCurrentScene = async () => {
    if (!currentVideo || currentScene >= currentVideo.scenes.length) return;
    
    const scene = currentVideo.scenes[currentScene];
    setIsSpeaking(true);
    
    // Animate progress
    progressAnim.setValue(0);
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: scene.duration * 1000,
      useNativeDriver: false,
    }).start();
    
    // Use the video's assigned voice, not the currently selected voice
    const voiceToUse = currentVideo.voice;
    
    Speech.speak(scene.narration, {
      language: 'en-US',
      // Marcus (male) = lower pitch (0.7), Sarah (female) = higher pitch (1.3)
      pitch: voiceToUse === 'male' ? 0.7 : 1.3,
      rate: 0.85,
      onDone: () => {
        setIsSpeaking(false);
        // Auto-advance to next scene
        if (currentScene < currentVideo.scenes.length - 1) {
          setTimeout(() => {
            setCurrentScene(prev => prev + 1);
            if (isPlaying) {
              speakCurrentScene();
            }
          }, 1000);
        } else {
          setIsPlaying(false);
        }
      },
      onStopped: () => {
        setIsSpeaking(false);
      },
    });
  };

  // Navigate scenes
  const nextScene = () => {
    if (currentVideo && currentScene < currentVideo.scenes.length - 1) {
      Speech.stop();
      setIsSpeaking(false);
      setCurrentScene(prev => prev + 1);
      triggerHaptic();
    }
  };

  const prevScene = () => {
    if (currentScene > 0) {
      Speech.stop();
      setIsSpeaking(false);
      setCurrentScene(prev => prev - 1);
      triggerHaptic();
    }
  };

  // Close video player
  const closeVideo = () => {
    Speech.stop();
    setIsSpeaking(false);
    setIsPlaying(false);
    setCurrentVideo(null);
    setCurrentScene(0);
  };

  // Download video script
  const downloadScript = async (video: VideoScript) => {
    triggerHaptic();
    
    let content = `# ${video.title}\n\n`;
    content += `Voice: ${video.voice === 'male' ? 'Marcus (Male)' : 'Sarah (Female)'}\n`;
    content += `Duration: ${video.totalDuration}\n`;
    content += `Generated: ${video.createdAt.toLocaleDateString()}\n\n`;
    content += `---\n\n`;
    
    video.scenes.forEach((scene, i) => {
      content += `## Scene ${i + 1}: ${scene.title}\n\n`;
      content += `${scene.narration}\n\n`;
      content += `---\n\n`;
    });
    
    if (Platform.OS === 'web') {
      const blob = new Blob([content], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${video.title.replace(/\s+/g, '_')}_Script.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } else {
      const fileUri = FileSystem.documentDirectory + `${video.title.replace(/\s+/g, '_')}_Script.md`;
      await FileSystem.writeAsStringAsync(fileUri, content, { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri);
      }
    }
    
    Alert.alert('✅ Downloaded!', 'Video script saved successfully.');
  };

  // Studio Tab
  const renderStudioTab = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#2a0a3a', '#1a1a2e', '#0a0a12']} style={styles.studioHeader}>
        <Text style={styles.studioIcon}>🎬</Text>
        <Text style={styles.studioTitle}>AI VIDEO STUDIO</Text>
        <Text style={styles.studioSubtitle}>1,000,000+ IQ Trading Intelligence</Text>
        <View style={styles.aiIndicator}>
          <Ionicons name="sparkles" size={16} color={COLORS.gold} />
          <Text style={styles.aiIndicatorText}>Powered by OMEGA AI</Text>
        </View>
      </LinearGradient>

      {/* Voice Selection */}
      <Text style={styles.sectionLabel}>🎙️ SELECT NARRATOR VOICE</Text>
      <View style={styles.voiceSelector}>
        {VOICE_OPTIONS.map(voice => (
          <TouchableOpacity
            key={voice.id}
            style={[styles.voiceCard, selectedVoice === voice.id && styles.voiceCardActive]}
            onPress={() => { setSelectedVoice(voice.id as any); triggerHaptic(); }}
          >
            <LinearGradient
              colors={selectedVoice === voice.id ? ['#FFD700', '#FFA500'] : ['#1a1a2e', '#141428']}
              style={styles.voiceGradient}
            >
              <Text style={styles.voiceIcon}>{voice.icon}</Text>
              <Text style={[styles.voiceName, selectedVoice === voice.id && { color: '#000' }]}>{voice.name}</Text>
              <Text style={[styles.voiceDesc, selectedVoice === voice.id && { color: '#333' }]}>{voice.gender === 'male' ? 'Male' : 'Female'}</Text>
              {selectedVoice === voice.id && <Ionicons name="checkmark-circle" size={20} color="#000" />}
            </LinearGradient>
          </TouchableOpacity>
        ))}
      </View>

      {/* Custom Topic Input */}
      <Text style={styles.sectionLabel}>✏️ CREATE CUSTOM VIDEO</Text>
      <View style={styles.customSection}>
        <TextInput
          style={styles.topicInput}
          placeholder="Enter any trading topic (e.g., 'How to find order blocks', 'Gold scalping strategy'...)"
          placeholderTextColor={COLORS.textMuted}
          value={customTopic}
          onChangeText={setCustomTopic}
          multiline
        />
        
        <TouchableOpacity onPress={generateCustomVideo} disabled={loading}>
          <LinearGradient colors={loading ? ['#444', '#333'] : ['#FF00FF', '#9B59B6']} style={styles.createBtn}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="videocam" size={24} color="#fff" />
                <Text style={styles.createBtnText}>GENERATE AI VIDEO</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Quick Topic Suggestions */}
      <Text style={styles.sectionLabel}>💡 QUICK IDEAS</Text>
      <View style={styles.suggestionsRow}>
        {['Smart Money Concepts', 'Scalping Gold', 'Trading Psychology', '$50 to $10K', 'RSI Strategy'].map((idea, i) => (
          <TouchableOpacity key={i} style={styles.suggestionChip} onPress={() => setCustomTopic(idea)}>
            <Text style={styles.suggestionText}>{idea}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // Courses Tab
  const renderCoursesTab = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionTitle}>📚 PRE-BUILT COURSES</Text>
      <Text style={styles.sectionSubtitle}>Tap to generate with {selectedVoice === 'male' ? "Marcus's" : "Sarah's"} voice</Text>
      
      <View style={styles.coursesGrid}>
        {VIDEO_COURSES.map(course => (
          <TouchableOpacity
            key={course.id}
            style={styles.courseCard}
            onPress={() => generateFromCourse(course)}
            disabled={loading}
          >
            <LinearGradient colors={[course.color + '40', course.color + '10']} style={styles.courseGradient}>
              <Text style={styles.courseIcon}>{course.icon}</Text>
              <Text style={styles.courseTitle}>{course.title}</Text>
              <Text style={[styles.courseDuration, { color: course.color }]}>⏱️ {course.duration}</Text>
              {loading ? (
                <ActivityIndicator color={course.color} size="small" style={{ marginTop: 10 }} />
              ) : (
                <View style={[styles.playBadge, { backgroundColor: course.color }]}>
                  <Ionicons name="play" size={14} color="#000" />
                  <Text style={styles.playBadgeText}>GENERATE</Text>
                </View>
              )}
            </LinearGradient>
          </TouchableOpacity>
        ))}
      </View>
      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // Library Tab
  const renderLibraryTab = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionTitle}>📂 MY VIDEOS</Text>
      
      {generatedVideos.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>🎬</Text>
          <Text style={styles.emptyTitle}>No Videos Yet</Text>
          <Text style={styles.emptyText}>Generate your first AI video from the Studio tab</Text>
        </View>
      ) : (
        <View style={styles.libraryList}>
          {generatedVideos.map(video => (
            <TouchableOpacity
              key={video.id}
              style={styles.libraryCard}
              onPress={() => { setCurrentVideo(video); setCurrentScene(0); }}
            >
              <LinearGradient colors={['#1a1a2e', '#141428']} style={styles.libraryGradient}>
                <View style={styles.libraryHeader}>
                  <Text style={styles.libraryIcon}>🎬</Text>
                  <View style={styles.libraryMeta}>
                    <Text style={styles.libraryVoice}>{video.voice === 'male' ? '👨‍💼 Marcus' : '👩‍💼 Sarah'}</Text>
                    <Text style={styles.libraryDuration}>{video.totalDuration}</Text>
                  </View>
                </View>
                <Text style={styles.libraryTitle}>{video.title}</Text>
                <Text style={styles.libraryDate}>{video.createdAt.toLocaleDateString()}</Text>
                <View style={styles.libraryActions}>
                  <TouchableOpacity style={styles.libraryBtn} onPress={() => { setCurrentVideo(video); setCurrentScene(0); }}>
                    <Ionicons name="play" size={18} color={COLORS.gold} />
                    <Text style={[styles.libraryBtnText, { color: COLORS.gold }]}>Play</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.libraryBtn} onPress={() => downloadScript(video)}>
                    <Ionicons name="download" size={18} color={COLORS.accent} />
                    <Text style={[styles.libraryBtnText, { color: COLORS.accent }]}>Download</Text>
                  </TouchableOpacity>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          ))}
        </View>
      )}
      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // Video Player Modal
  const renderVideoPlayer = () => (
    <Modal visible={currentVideo !== null} animationType="slide" transparent>
      <View style={styles.playerModal}>
        <LinearGradient colors={[COLORS.darker, COLORS.dark]} style={styles.playerContent}>
          {/* Header */}
          <View style={styles.playerHeader}>
            <TouchableOpacity onPress={closeVideo} style={styles.closeBtn}>
              <Ionicons name="close" size={28} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.playerTitle} numberOfLines={1}>{currentVideo?.title}</Text>
            <TouchableOpacity onPress={() => currentVideo && downloadScript(currentVideo)}>
              <Ionicons name="download" size={24} color={COLORS.gold} />
            </TouchableOpacity>
          </View>

          {/* Voice Indicator */}
          <View style={styles.voiceIndicator}>
            <Text style={styles.voiceIndicatorText}>
              {currentVideo?.voice === 'male' ? '👨‍💼 Marcus' : '👩‍💼 Sarah'} • Scene {currentScene + 1}/{currentVideo?.scenes.length}
            </Text>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressBar}>
            <Animated.View style={[styles.progressFill, { width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
          </View>

          {/* Scene Content */}
          <ScrollView style={styles.sceneContent}>
            {currentVideo?.scenes[currentScene] && (
              <View style={styles.sceneInner}>
                <Text style={styles.sceneVisual}>{currentVideo.scenes[currentScene].visual}</Text>
                <Text style={styles.sceneTitle}>{currentVideo.scenes[currentScene].title}</Text>
                <Text style={styles.sceneNarration}>{currentVideo.scenes[currentScene].narration}</Text>
              </View>
            )}
          </ScrollView>

          {/* Controls */}
          <View style={styles.playerControls}>
            <TouchableOpacity style={[styles.controlBtn, currentScene === 0 && { opacity: 0.3 }]} onPress={prevScene} disabled={currentScene === 0}>
              <Ionicons name="play-back" size={28} color={COLORS.text} />
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.playPauseBtn} onPress={togglePlayback}>
              <LinearGradient colors={[COLORS.gold, '#FFA500']} style={styles.playPauseGradient}>
                <Ionicons name={isSpeaking ? 'pause' : 'play'} size={32} color="#000" />
              </LinearGradient>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.controlBtn, currentVideo && currentScene === currentVideo.scenes.length - 1 && { opacity: 0.3 }]} 
              onPress={nextScene}
              disabled={currentVideo ? currentScene === currentVideo.scenes.length - 1 : true}
            >
              <Ionicons name="play-forward" size={28} color={COLORS.text} />
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      <LinearGradient colors={[COLORS.darker, COLORS.dark]} style={styles.background}>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          {/* Tab Selector */}
          <View style={styles.tabSelector}>
            {[
              { id: 'studio', label: 'AI Studio', icon: '🎬' },
              { id: 'courses', label: 'Courses', icon: '📚' },
              { id: 'library', label: 'My Videos', icon: '📂' },
            ].map(tab => (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabBtn, activeTab === tab.id && styles.tabBtnActive]}
                onPress={() => { setActiveTab(tab.id as any); triggerHaptic(); }}
              >
                <Text style={styles.tabIcon}>{tab.icon}</Text>
                <Text style={[styles.tabLabel, activeTab === tab.id && styles.tabLabelActive]}>{tab.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {activeTab === 'studio' && renderStudioTab()}
          {activeTab === 'courses' && renderCoursesTab()}
          {activeTab === 'library' && renderLibraryTab()}
        </SafeAreaView>
      </LinearGradient>
      
      {renderVideoPlayer()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  background: { flex: 1 },
  safeArea: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 16 },
  
  // Tabs
  tabSelector: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)' },
  tabBtnActive: { backgroundColor: COLORS.gold },
  tabIcon: { fontSize: 16 },
  tabLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  tabLabelActive: { color: '#000' },
  
  // Studio Header
  studioHeader: { borderRadius: 24, padding: 24, marginBottom: 20, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,0,255,0.3)' },
  studioIcon: { fontSize: 56 },
  studioTitle: { fontSize: 24, fontWeight: '900', color: COLORS.gold, marginTop: 12, letterSpacing: 2 },
  studioSubtitle: { fontSize: 14, color: COLORS.textMuted, marginTop: 4 },
  aiIndicator: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,215,0,0.15)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginTop: 16 },
  aiIndicatorText: { fontSize: 12, color: COLORS.gold, fontWeight: '700' },
  
  // Sections
  sectionLabel: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginBottom: 12, marginTop: 8 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginTop: 10, marginBottom: 4 },
  sectionSubtitle: { fontSize: 13, color: COLORS.textMuted, marginBottom: 16 },
  
  // Voice Selector
  voiceSelector: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  voiceCard: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  voiceCardActive: { borderWidth: 2, borderColor: COLORS.gold },
  voiceGradient: { padding: 16, alignItems: 'center', gap: 8 },
  voiceIcon: { fontSize: 32 },
  voiceName: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  voiceDesc: { fontSize: 12, color: COLORS.textMuted },
  
  // Custom Section
  customSection: { gap: 12 },
  topicInput: { backgroundColor: COLORS.card, borderRadius: 16, padding: 16, color: COLORS.text, fontSize: 15, minHeight: 80, textAlignVertical: 'top', borderWidth: 1, borderColor: COLORS.cardBorder },
  createBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 18, borderRadius: 16 },
  createBtnText: { fontSize: 16, fontWeight: '800', color: '#fff' },
  
  // Suggestions
  suggestionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestionChip: { backgroundColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: COLORS.cardBorder },
  suggestionText: { fontSize: 12, color: COLORS.textMuted },
  
  // Courses
  coursesGrid: { gap: 12 },
  courseCard: { borderRadius: 16, overflow: 'hidden' },
  courseGradient: { padding: 16, alignItems: 'center' },
  courseIcon: { fontSize: 36 },
  courseTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginTop: 8, textAlign: 'center' },
  courseDuration: { fontSize: 12, marginTop: 4 },
  playBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, marginTop: 12 },
  playBadgeText: { fontSize: 11, fontWeight: '800', color: '#000' },
  
  // Library
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 64 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginTop: 16 },
  emptyText: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', marginTop: 8 },
  libraryList: { gap: 12 },
  libraryCard: { borderRadius: 16, overflow: 'hidden' },
  libraryGradient: { padding: 16 },
  libraryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  libraryIcon: { fontSize: 28 },
  libraryMeta: { alignItems: 'flex-end' },
  libraryVoice: { fontSize: 12, color: COLORS.gold },
  libraryDuration: { fontSize: 11, color: COLORS.textMuted },
  libraryTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  libraryDate: { fontSize: 11, color: COLORS.textMuted, marginBottom: 12 },
  libraryActions: { flexDirection: 'row', gap: 12 },
  libraryBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)' },
  libraryBtnText: { fontSize: 13, fontWeight: '600' },
  
  // Player Modal
  playerModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' },
  playerContent: { flex: 1, paddingTop: Platform.OS === 'ios' ? 60 : 40 },
  playerHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 8 },
  closeBtn: { padding: 8 },
  playerTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: COLORS.gold, textAlign: 'center', marginHorizontal: 8 },
  voiceIndicator: { alignItems: 'center', marginBottom: 12 },
  voiceIndicatorText: { fontSize: 13, color: COLORS.textMuted },
  progressBar: { height: 4, backgroundColor: 'rgba(255,255,255,0.1)', marginHorizontal: 20, borderRadius: 2, marginBottom: 20 },
  progressFill: { height: '100%', backgroundColor: COLORS.gold, borderRadius: 2 },
  sceneContent: { flex: 1, paddingHorizontal: 20 },
  sceneInner: { alignItems: 'center' },
  sceneVisual: { fontSize: 72, marginBottom: 20 },
  sceneTitle: { fontSize: 22, fontWeight: '900', color: COLORS.gold, textAlign: 'center', marginBottom: 24, letterSpacing: 1 },
  sceneNarration: { fontSize: 17, color: COLORS.text, lineHeight: 30, textAlign: 'center' },
  playerControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 40, paddingVertical: 30 },
  controlBtn: { padding: 16 },
  playPauseBtn: { borderRadius: 40, overflow: 'hidden' },
  playPauseGradient: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
});
