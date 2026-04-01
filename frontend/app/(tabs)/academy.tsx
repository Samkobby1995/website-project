import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  Platform, Alert, Modal, ActivityIndicator, Animated, Dimensions, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const { width: SCREEN_WIDTH } = Dimensions.get('window');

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

// Pre-built video course templates
const VIDEO_COURSES = [
  {
    id: 'beginner',
    title: 'Trading Beginner Masterclass',
    description: 'Complete foundation from zero to confident trader',
    icon: '🎓',
    color: '#00FF88',
    duration: '2 hours',
    lessons: 12,
    topics: ['Market Basics', 'Chart Reading', 'Order Types', 'Risk Management', 'First Trade'],
  },
  {
    id: 'smart_money',
    title: 'Smart Money Concepts',
    description: 'Trade like banks and institutions',
    icon: '🏦',
    color: '#FFD700',
    duration: '3 hours',
    lessons: 18,
    topics: ['Order Blocks', 'Liquidity Zones', 'Market Structure', 'BOS & CHOCH', 'Entry Models'],
  },
  {
    id: 'price_action',
    title: 'Price Action Mastery',
    description: 'Read charts without indicators',
    icon: '📊',
    color: '#00D4FF',
    duration: '2.5 hours',
    lessons: 15,
    topics: ['Candlestick Patterns', 'Support/Resistance', 'Trend Analysis', 'Breakouts', 'Reversals'],
  },
  {
    id: 'scalping',
    title: 'Pro Scalping Strategies',
    description: 'Quick profits with fast trades',
    icon: '⚡',
    color: '#FF6B00',
    duration: '2 hours',
    lessons: 10,
    topics: ['M1-M5 Setups', 'Spread Management', 'Quick Entry/Exit', 'Risk Control', 'Best Sessions'],
  },
  {
    id: 'psychology',
    title: 'Trading Psychology',
    description: 'Master your emotions and mindset',
    icon: '🧠',
    color: '#9B59B6',
    duration: '1.5 hours',
    lessons: 8,
    topics: ['Fear & Greed', 'Discipline', 'Revenge Trading', 'Confidence', 'Trading Journal'],
  },
  {
    id: 'crypto',
    title: 'Crypto Trading Secrets',
    description: 'Profit from BTC, ETH & altcoins',
    icon: '₿',
    color: '#F39C12',
    duration: '2 hours',
    lessons: 12,
    topics: ['Crypto Cycles', 'On-Chain Analysis', 'DeFi Trading', 'Whale Tracking', 'Risk Management'],
  },
  {
    id: 'gold',
    title: 'Gold & Commodities',
    description: 'Master XAU/USD and safe-haven assets',
    icon: '🥇',
    color: '#FFD700',
    duration: '1.5 hours',
    lessons: 9,
    topics: ['Gold Correlations', 'News Trading', 'Session Times', 'Volatility', 'Prop Firm Ready'],
  },
  {
    id: 'account_growth',
    title: 'From $50 to $10,000',
    description: 'Step-by-step account growth blueprint',
    icon: '🚀',
    color: '#E91E63',
    duration: '2 hours',
    lessons: 10,
    topics: ['Compound Growth', 'Lot Sizing', 'Milestones', 'Withdrawals', 'Scaling Strategy'],
  },
];

interface GeneratedVideo {
  id: string;
  title: string;
  content: string;
  slides: Array<{ title: string; content: string; visual: string }>;
  duration: string;
  level: string;
  createdAt: Date;
  topic: string;
}

export default function AcademyScreen() {
  const [activeTab, setActiveTab] = useState<'courses' | 'create' | 'library'>('courses');
  const [selectedCourse, setSelectedCourse] = useState<typeof VIDEO_COURSES[0] | null>(null);
  const [generatedVideos, setGeneratedVideos] = useState<GeneratedVideo[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  
  // Video creation state
  const [customTopic, setCustomTopic] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [selectedType, setSelectedType] = useState<'strategy' | 'psychology' | 'analysis' | 'custom'>('strategy');
  
  // Video player state
  const [currentVideo, setCurrentVideo] = useState<GeneratedVideo | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  
  const progressAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  }, []);

  // Auto-play video slides
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && currentVideo && currentVideo.slides.length > 0) {
      progressAnim.setValue(0);
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 10000,
        useNativeDriver: false,
      }).start();
      
      interval = setInterval(() => {
        if (currentSlide < currentVideo.slides.length - 1) {
          nextSlide();
        } else {
          setIsPlaying(false);
        }
      }, 10000);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentSlide, currentVideo]);

  const generateVideoContent = async (topic: string, level: string, type: string): Promise<GeneratedVideo> => {
    const res = await fetch(`${API_BASE}/api/generate-video-lesson`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, level, type }),
    });
    const data = await res.json();
    
    // Parse the content into slides
    const content = data.content || '';
    const slides = parseContentToSlides(content, topic);
    
    return {
      id: `video_${Date.now()}`,
      title: topic,
      content,
      slides,
      duration: `${Math.ceil(slides.length * 0.5)} min`,
      level,
      createdAt: new Date(),
      topic,
    };
  };

  const parseContentToSlides = (content: string, topic: string): Array<{ title: string; content: string; visual: string }> => {
    const sections = content.split(/\n##\s+/).filter(s => s.trim());
    const slides: Array<{ title: string; content: string; visual: string }> = [];
    
    // Intro slide
    slides.push({
      title: `🎬 ${topic}`,
      content: 'Welcome to this comprehensive trading lesson. Get ready to learn powerful strategies that will transform your trading!',
      visual: '🎯📈💰',
    });
    
    // Parse each section into a slide
    sections.forEach((section, index) => {
      const lines = section.trim().split('\n');
      const title = lines[0]?.replace(/^#+\s*/, '').trim() || `Section ${index + 1}`;
      const content = lines.slice(1).join('\n').trim();
      
      const visuals = ['📊', '🎯', '💡', '📈', '🔥', '💰', '🏆', '⚡', '🛡️', '📉'];
      
      if (content.length > 50) {
        slides.push({
          title: title.length > 50 ? title.substring(0, 50) + '...' : title,
          content: content.length > 500 ? content.substring(0, 500) + '...' : content,
          visual: visuals[index % visuals.length],
        });
      }
    });
    
    // Summary slide
    slides.push({
      title: '✅ Lesson Complete!',
      content: 'Great job completing this lesson! Remember to practice these concepts on a demo account before trading live. Consistency and discipline are key to success!',
      visual: '🎓🏆💪',
    });
    
    return slides.length > 2 ? slides : [
      { title: `🎬 ${topic}`, content: 'Loading comprehensive lesson content...', visual: '📚' },
      { title: '📊 Key Concepts', content: content || 'AI is generating your personalized lesson...', visual: '💡' },
      { title: '✅ Summary', content: 'Practice these strategies to become a profitable trader!', visual: '🎓' },
    ];
  };

  const generateCourseVideo = async (course: typeof VIDEO_COURSES[0]) => {
    triggerHaptic();
    setLoading(true);
    try {
      const topicsStr = course.topics.join(', ');
      const video = await generateVideoContent(
        `${course.title}: ${topicsStr}`,
        'comprehensive',
        'course'
      );
      video.title = course.title;
      setGeneratedVideos(prev => [video, ...prev]);
      setCurrentVideo(video);
      setCurrentSlide(0);
      Alert.alert('✅ Video Generated!', `${course.title} is ready to watch!`);
    } catch (e) {
      console.error('Course generation error:', e);
      Alert.alert('Error', 'Failed to generate video. Please try again.');
    }
    setLoading(false);
  };

  const generateCustomVideo = async () => {
    if (!customTopic.trim()) {
      Alert.alert('Enter Topic', 'Please enter a topic for your custom video.');
      return;
    }
    triggerHaptic();
    setLoading(true);
    try {
      const video = await generateVideoContent(customTopic, selectedLevel, selectedType);
      setGeneratedVideos(prev => [video, ...prev]);
      setCurrentVideo(video);
      setCurrentSlide(0);
      setCustomTopic('');
      Alert.alert('✅ Video Created!', 'Your custom video is ready to watch!');
    } catch (e) {
      console.error('Custom video error:', e);
      Alert.alert('Error', 'Failed to generate video. Please try again.');
    }
    setLoading(false);
  };

  const downloadVideo = async (video: GeneratedVideo) => {
    triggerHaptic();
    try {
      // Create downloadable text content
      let exportContent = `# ${video.title}\n\n`;
      exportContent += `Level: ${video.level}\n`;
      exportContent += `Duration: ${video.duration}\n`;
      exportContent += `Created: ${video.createdAt.toLocaleDateString()}\n\n`;
      exportContent += `---\n\n`;
      
      video.slides.forEach((slide, i) => {
        exportContent += `## ${slide.title}\n\n`;
        exportContent += `${slide.content}\n\n`;
        exportContent += `---\n\n`;
      });
      
      exportContent += `\n\n© AI Trading Academy - Generated with OMEGA Trading AI`;

      if (Platform.OS === 'web') {
        const blob = new Blob([exportContent], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${video.title.replace(/\s+/g, '_')}_Lesson.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        Alert.alert('✅ Downloaded!', 'Video lesson saved as markdown file.');
      } else {
        const fileUri = FileSystem.documentDirectory + `${video.title.replace(/\s+/g, '_')}_Lesson.md`;
        await FileSystem.writeAsStringAsync(fileUri, exportContent, { encoding: FileSystem.EncodingType.UTF8 });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, { mimeType: 'text/markdown', dialogTitle: 'Download Lesson' });
        }
        Alert.alert('✅ Downloaded!', 'Video lesson saved!');
      }
    } catch (e) {
      console.error('Download error:', e);
      Alert.alert('Error', 'Failed to download video.');
    }
  };

  const nextSlide = () => {
    if (currentVideo && currentSlide < currentVideo.slides.length - 1) {
      triggerHaptic();
      Animated.timing(slideAnim, { toValue: -SCREEN_WIDTH, duration: 300, useNativeDriver: true }).start(() => {
        setCurrentSlide(currentSlide + 1);
        slideAnim.setValue(SCREEN_WIDTH);
        Animated.timing(slideAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start();
      });
      progressAnim.setValue(0);
      if (isPlaying) {
        Animated.timing(progressAnim, { toValue: 1, duration: 10000, useNativeDriver: false }).start();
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

  const closeVideo = () => {
    setCurrentVideo(null);
    setCurrentSlide(0);
    setIsPlaying(false);
  };

  // Courses Tab
  const renderCoursesTab = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.header}>
        <Text style={styles.headerIcon}>🎬</Text>
        <Text style={styles.headerTitle}>AI TRADING ACADEMY</Text>
        <Text style={styles.headerSubtitle}>Professional Video Courses Generated by AI</Text>
      </LinearGradient>

      <Text style={styles.sectionTitle}>📚 Complete Courses</Text>
      <Text style={styles.sectionSubtitle}>Tap any course to generate a full video lesson</Text>

      <View style={styles.coursesGrid}>
        {VIDEO_COURSES.map(course => (
          <TouchableOpacity
            key={course.id}
            style={styles.courseCard}
            onPress={() => generateCourseVideo(course)}
            disabled={loading}
          >
            <LinearGradient colors={[course.color + '40', course.color + '15']} style={styles.courseGradient}>
              <View style={styles.courseHeader}>
                <Text style={styles.courseIcon}>{course.icon}</Text>
                <View style={styles.courseMeta}>
                  <Text style={styles.courseDuration}>⏱️ {course.duration}</Text>
                  <Text style={styles.courseLessons}>📖 {course.lessons} lessons</Text>
                </View>
              </View>
              <Text style={styles.courseTitle}>{course.title}</Text>
              <Text style={styles.courseDescription}>{course.description}</Text>
              <View style={styles.courseTopics}>
                {course.topics.slice(0, 3).map((topic, i) => (
                  <View key={i} style={[styles.topicChip, { backgroundColor: course.color + '30' }]}>
                    <Text style={[styles.topicText, { color: course.color }]}>{topic}</Text>
                  </View>
                ))}
              </View>
              <View style={[styles.generateBtn, { backgroundColor: course.color }]}>
                {loading ? (
                  <ActivityIndicator size="small" color="#000" />
                ) : (
                  <>
                    <Ionicons name="play" size={16} color="#000" />
                    <Text style={styles.generateBtnText}>GENERATE VIDEO</Text>
                  </>
                )}
              </View>
            </LinearGradient>
          </TouchableOpacity>
        ))}
      </View>
      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // Create Tab
  const renderCreateTab = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.header}>
        <Text style={styles.headerIcon}>🎥</Text>
        <Text style={styles.headerTitle}>CREATE CUSTOM VIDEO</Text>
        <Text style={styles.headerSubtitle}>Generate any trading video you want</Text>
      </LinearGradient>

      <View style={styles.createSection}>
        <Text style={styles.inputLabel}>📝 What do you want to learn?</Text>
        <TextInput
          style={styles.topicInput}
          placeholder="e.g., How to identify Order Blocks, Scalping EURUSD on M5..."
          placeholderTextColor={COLORS.textMuted}
          value={customTopic}
          onChangeText={setCustomTopic}
          multiline
        />

        <Text style={styles.inputLabel}>📊 Level</Text>
        <View style={styles.levelSelector}>
          {(['beginner', 'intermediate', 'advanced'] as const).map(level => (
            <TouchableOpacity
              key={level}
              style={[styles.levelBtn, selectedLevel === level && styles.levelBtnActive]}
              onPress={() => setSelectedLevel(level)}
            >
              <Text style={[styles.levelBtnText, selectedLevel === level && styles.levelBtnTextActive]}>
                {level === 'beginner' ? '🟢' : level === 'intermediate' ? '🟡' : '🔴'} {level.charAt(0).toUpperCase() + level.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.inputLabel}>🎯 Video Type</Text>
        <View style={styles.typeSelector}>
          {[
            { id: 'strategy', label: '📈 Strategy', icon: '📈' },
            { id: 'psychology', label: '🧠 Psychology', icon: '🧠' },
            { id: 'analysis', label: '📊 Analysis', icon: '📊' },
            { id: 'custom', label: '✨ Custom', icon: '✨' },
          ].map(type => (
            <TouchableOpacity
              key={type.id}
              style={[styles.typeBtn, selectedType === type.id && styles.typeBtnActive]}
              onPress={() => setSelectedType(type.id as any)}
            >
              <Text style={styles.typeIcon}>{type.icon}</Text>
              <Text style={[styles.typeBtnText, selectedType === type.id && styles.typeBtnTextActive]}>
                {type.label.split(' ')[1]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity onPress={generateCustomVideo} disabled={loading || !customTopic.trim()}>
          <LinearGradient
            colors={loading ? ['#444', '#333'] : [COLORS.gold, '#FFA500', '#FF6B00']}
            style={styles.createBtn}
          >
            {loading ? (
              <>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={styles.createBtnText}>GENERATING VIDEO...</Text>
              </>
            ) : (
              <>
                <Ionicons name="videocam" size={24} color="#000" />
                <Text style={[styles.createBtnText, { color: '#000' }]}>CREATE VIDEO</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.suggestionsBox}>
          <Text style={styles.suggestionsTitle}>💡 Ideas to try:</Text>
          {[
            'How to compound a $100 account',
            'Best scalping strategy for gold',
            'Psychology of winning traders',
            'SMC order block entry model',
            'Risk management for prop firms',
          ].map((idea, i) => (
            <TouchableOpacity key={i} style={styles.suggestionChip} onPress={() => setCustomTopic(idea)}>
              <Text style={styles.suggestionText}>{idea}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // Library Tab
  const renderLibraryTab = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.header}>
        <Text style={styles.headerIcon}>📚</Text>
        <Text style={styles.headerTitle}>MY LIBRARY</Text>
        <Text style={styles.headerSubtitle}>{generatedVideos.length} videos generated</Text>
      </LinearGradient>

      {generatedVideos.length === 0 ? (
        <View style={styles.emptyLibrary}>
          <Text style={styles.emptyIcon}>🎬</Text>
          <Text style={styles.emptyTitle}>No Videos Yet</Text>
          <Text style={styles.emptyText}>Generate your first video from Courses or Create tabs</Text>
        </View>
      ) : (
        <View style={styles.libraryGrid}>
          {generatedVideos.map(video => (
            <TouchableOpacity
              key={video.id}
              style={styles.libraryCard}
              onPress={() => { setCurrentVideo(video); setCurrentSlide(0); }}
            >
              <LinearGradient colors={['#1a1a2e', '#141428']} style={styles.libraryGradient}>
                <View style={styles.libraryHeader}>
                  <Text style={styles.libraryIcon}>🎬</Text>
                  <View style={styles.libraryMeta}>
                    <Text style={styles.libraryDuration}>{video.duration}</Text>
                    <Text style={styles.libraryLevel}>{video.level}</Text>
                  </View>
                </View>
                <Text style={styles.libraryTitle} numberOfLines={2}>{video.title}</Text>
                <Text style={styles.libraryDate}>{video.createdAt.toLocaleDateString()}</Text>
                <View style={styles.libraryActions}>
                  <TouchableOpacity style={styles.libraryBtn} onPress={() => { setCurrentVideo(video); setCurrentSlide(0); }}>
                    <Ionicons name="play" size={16} color={COLORS.gold} />
                    <Text style={styles.libraryBtnText}>Watch</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.libraryBtn} onPress={() => downloadVideo(video)}>
                    <Ionicons name="download" size={16} color={COLORS.accent} />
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
      <View style={styles.videoModal}>
        <LinearGradient colors={[COLORS.dark, COLORS.darker]} style={styles.videoModalContent}>
          <View style={styles.videoHeader}>
            <TouchableOpacity onPress={closeVideo} style={styles.closeBtn}>
              <Ionicons name="close" size={28} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.videoTitle} numberOfLines={1}>{currentVideo?.title}</Text>
            <TouchableOpacity onPress={() => currentVideo && downloadVideo(currentVideo)} style={styles.downloadBtn}>
              <Ionicons name="download" size={24} color={COLORS.gold} />
            </TouchableOpacity>
          </View>

          <View style={styles.slideCounter}>
            <Text style={styles.slideCounterText}>
              {currentSlide + 1} / {currentVideo?.slides.length || 0}
            </Text>
          </View>

          <View style={styles.progressContainer}>
            <Animated.View
              style={[styles.progressFill, {
                width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] })
              }]}
            />
          </View>

          <ScrollView style={styles.slideContent} showsVerticalScrollIndicator={false}>
            {currentVideo?.slides[currentSlide] && (
              <Animated.View style={[styles.slideInner, { transform: [{ translateX: slideAnim }] }]}>
                <Text style={styles.slideVisual}>{currentVideo.slides[currentSlide].visual}</Text>
                <Text style={styles.slideTitle}>{currentVideo.slides[currentSlide].title}</Text>
                <Text style={styles.slideText}>{currentVideo.slides[currentSlide].content}</Text>
              </Animated.View>
            )}
          </ScrollView>

          <View style={styles.videoControls}>
            <TouchableOpacity
              style={[styles.controlBtn, currentSlide === 0 && styles.controlBtnDisabled]}
              onPress={prevSlide}
              disabled={currentSlide === 0}
            >
              <Ionicons name="play-back" size={28} color={currentSlide === 0 ? '#555' : COLORS.text} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.playPauseBtn} onPress={() => setIsPlaying(!isPlaying)}>
              <LinearGradient colors={[COLORS.gold, '#FFA500']} style={styles.playPauseGradient}>
                <Ionicons name={isPlaying ? 'pause' : 'play'} size={32} color="#000" />
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.controlBtn, currentVideo && currentSlide === currentVideo.slides.length - 1 && styles.controlBtnDisabled]}
              onPress={nextSlide}
              disabled={currentVideo ? currentSlide === currentVideo.slides.length - 1 : true}
            >
              <Ionicons name="play-forward" size={28} color={currentVideo && currentSlide === currentVideo.slides.length - 1 ? '#555' : COLORS.text} />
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
              { id: 'courses', label: 'Courses', icon: '📚' },
              { id: 'create', label: 'Create', icon: '🎥' },
              { id: 'library', label: 'Library', icon: '📂' },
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

          {activeTab === 'courses' && renderCoursesTab()}
          {activeTab === 'create' && renderCreateTab()}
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
  
  // Tab Selector
  tabSelector: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)' },
  tabBtnActive: { backgroundColor: COLORS.gold },
  tabIcon: { fontSize: 16 },
  tabLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted },
  tabLabelActive: { color: '#000' },
  
  // Header
  header: { borderRadius: 20, padding: 24, marginBottom: 20, alignItems: 'center' },
  headerIcon: { fontSize: 48, marginBottom: 12 },
  headerTitle: { fontSize: 24, fontWeight: '900', color: COLORS.gold, letterSpacing: 2, textAlign: 'center' },
  headerSubtitle: { fontSize: 14, color: COLORS.textMuted, marginTop: 8, textAlign: 'center' },
  
  // Section
  sectionTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  sectionSubtitle: { fontSize: 13, color: COLORS.textMuted, marginBottom: 16 },
  
  // Courses Grid
  coursesGrid: { gap: 16 },
  courseCard: { borderRadius: 20, overflow: 'hidden' },
  courseGradient: { padding: 20 },
  courseHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  courseIcon: { fontSize: 40 },
  courseMeta: { alignItems: 'flex-end' },
  courseDuration: { fontSize: 12, color: COLORS.textMuted },
  courseLessons: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  courseTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  courseDescription: { fontSize: 13, color: COLORS.textMuted, marginBottom: 12 },
  courseTopics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  topicChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  topicText: { fontSize: 11, fontWeight: '600' },
  generateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12 },
  generateBtnText: { fontSize: 14, fontWeight: '800', color: '#000' },
  
  // Create Tab
  createSection: { paddingVertical: 10 },
  inputLabel: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginBottom: 10, marginTop: 16 },
  topicInput: { backgroundColor: COLORS.card, borderRadius: 16, padding: 16, color: COLORS.text, fontSize: 15, minHeight: 100, textAlignVertical: 'top', borderWidth: 1, borderColor: COLORS.cardBorder },
  levelSelector: { flexDirection: 'row', gap: 10 },
  levelBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center' },
  levelBtnActive: { backgroundColor: COLORS.gold + '30', borderWidth: 1, borderColor: COLORS.gold },
  levelBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  levelBtnTextActive: { color: COLORS.gold },
  typeSelector: { flexDirection: 'row', gap: 10 },
  typeBtn: { flex: 1, paddingVertical: 16, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center' },
  typeBtnActive: { backgroundColor: COLORS.accent + '20', borderWidth: 1, borderColor: COLORS.accent },
  typeIcon: { fontSize: 24, marginBottom: 4 },
  typeBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  typeBtnTextActive: { color: COLORS.accent },
  createBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 18, borderRadius: 16, marginTop: 24 },
  createBtnText: { fontSize: 16, fontWeight: '800', color: '#fff' },
  suggestionsBox: { marginTop: 24, padding: 16, backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.cardBorder },
  suggestionsTitle: { fontSize: 14, fontWeight: '700', color: COLORS.gold, marginBottom: 12 },
  suggestionChip: { backgroundColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, marginBottom: 8 },
  suggestionText: { fontSize: 13, color: COLORS.textMuted },
  
  // Library Tab
  emptyLibrary: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 64 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginTop: 16 },
  emptyText: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', marginTop: 8 },
  libraryGrid: { gap: 16 },
  libraryCard: { borderRadius: 16, overflow: 'hidden' },
  libraryGradient: { padding: 16 },
  libraryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  libraryIcon: { fontSize: 32 },
  libraryMeta: { alignItems: 'flex-end' },
  libraryDuration: { fontSize: 12, color: COLORS.gold },
  libraryLevel: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  libraryTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  libraryDate: { fontSize: 11, color: COLORS.textMuted, marginBottom: 12 },
  libraryActions: { flexDirection: 'row', gap: 12 },
  libraryBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)' },
  libraryBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.gold },
  
  // Video Modal
  videoModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' },
  videoModalContent: { flex: 1, paddingTop: Platform.OS === 'ios' ? 60 : 40 },
  videoHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 12 },
  closeBtn: { padding: 8 },
  videoTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: COLORS.gold, textAlign: 'center', marginHorizontal: 8 },
  downloadBtn: { padding: 8 },
  slideCounter: { alignItems: 'center', marginBottom: 8 },
  slideCounterText: { fontSize: 13, color: COLORS.textMuted, fontWeight: '600' },
  progressContainer: { height: 4, backgroundColor: 'rgba(255,255,255,0.1)', marginHorizontal: 20, borderRadius: 2, marginBottom: 20 },
  progressFill: { height: '100%', backgroundColor: COLORS.gold, borderRadius: 2 },
  slideContent: { flex: 1, paddingHorizontal: 20 },
  slideInner: { alignItems: 'center' },
  slideVisual: { fontSize: 64, marginBottom: 20 },
  slideTitle: { fontSize: 22, fontWeight: '900', color: COLORS.gold, textAlign: 'center', marginBottom: 20, letterSpacing: 1 },
  slideText: { fontSize: 16, color: COLORS.text, lineHeight: 28, textAlign: 'left' },
  videoControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 40, paddingVertical: 30 },
  controlBtn: { padding: 16 },
  controlBtnDisabled: { opacity: 0.3 },
  playPauseBtn: { borderRadius: 40, overflow: 'hidden' },
  playPauseGradient: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
});
