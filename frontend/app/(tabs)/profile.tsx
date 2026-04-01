import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Platform, Alert, ActivityIndicator, Image, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const COLORS = {
  primary: '#FFD700',
  secondary: '#1a1a2e',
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

interface User {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
  subscription_tier: 'free' | 'pro' | 'elite';
  is_owner?: boolean;
  unlimited_signals?: boolean;
  unlimited_eas?: boolean;
  all_agents_access?: boolean;
  omega_access?: boolean;
  premium_strategies?: boolean;
  indicator_tools?: boolean;
  chart_analyzer?: boolean;
  video_academy?: boolean;
}

const SUBSCRIPTION_TIERS = [
  {
    id: 'free',
    name: 'FREE',
    price: '$0',
    period: 'forever',
    color: '#6b7280',
    features: [
      'Basic AI Signals (5/day)',
      'Limited Chart Analysis',
      'Basic EA Templates',
      'Community Access',
    ],
    limitations: [
      'No OMEGA Agent',
      'No Premium Strategies',
      'Ads Enabled',
    ],
  },
  {
    id: 'pro',
    name: 'PRO',
    price: '$29',
    period: '/month',
    color: '#FFD700',
    popular: true,
    features: [
      'Unlimited AI Signals',
      'All 10 AI Agents',
      'Full Chart Analysis',
      'All EA Templates',
      'Premium Strategies',
      'Priority Support',
    ],
    limitations: [],
  },
  {
    id: 'elite',
    name: 'ELITE',
    price: '$99',
    period: '/month',
    color: '#FF00FF',
    features: [
      'Everything in PRO',
      'OMEGA Trading God Access',
      '1-on-1 Mentorship',
      'Custom EA Development',
      'Exclusive Signals Group',
      'Prop Firm Strategies',
      'Lifetime Updates',
    ],
    limitations: [],
  },
];

export default function ProfileScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'profile' | 'subscription' | 'indicators'>('profile');
  const [priceInput, setPriceInput] = useState('');
  const [indicatorResults, setIndicatorResults] = useState<any>(null);
  const [calculatingIndicators, setCalculatingIndicators] = useState(false);
  
  // Auth state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const sessionToken = await AsyncStorage.getItem('session_token');
      if (sessionToken) {
        const response = await fetch(`${API_BASE}/api/auth/me`, {
          headers: { 'Authorization': `Bearer ${sessionToken}` },
        });
        if (response.ok) {
          const userData = await response.json();
          setUser(userData);
        }
      }
    } catch (error) {
      console.error('Auth check error:', error);
    }
    setLoading(false);
  };

  const handleEmailLogin = async () => {
    if (!email || !password) {
      setAuthError('Please enter both email and password');
      return;
    }
    
    triggerHaptic();
    setAuthLoading(true);
    setAuthError('');
    
    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        await AsyncStorage.setItem('session_token', data.session_token);
        setUser(data.user);
        setEmail('');
        setPassword('');
        Alert.alert('Welcome!', data.message || 'Login successful!');
      } else {
        setAuthError(data.detail || 'Login failed. Please try again.');
      }
    } catch (error) {
      console.error('Login error:', error);
      setAuthError('Network error. Please check your connection.');
    }
    setAuthLoading(false);
  };

  const handleEmailRegister = async () => {
    if (!email || !password || !name) {
      setAuthError('Please fill in all fields');
      return;
    }
    
    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters');
      return;
    }
    
    triggerHaptic();
    setAuthLoading(true);
    setAuthError('');
    
    try {
      const response = await fetch(`${API_BASE}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name }),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        await AsyncStorage.setItem('session_token', data.session_token);
        setUser(data.user);
        setEmail('');
        setPassword('');
        setName('');
        Alert.alert('Welcome!', data.message || 'Registration successful!');
      } else {
        setAuthError(data.detail || 'Registration failed. Please try again.');
      }
    } catch (error) {
      console.error('Register error:', error);
      setAuthError('Network error. Please check your connection.');
    }
    setAuthLoading(false);
  };

  const handleLogout = async () => {
    triggerHaptic();
    try {
      const sessionToken = await AsyncStorage.getItem('session_token');
      if (sessionToken) {
        await fetch(`${API_BASE}/api/auth/logout`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${sessionToken}` },
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
    }
    await AsyncStorage.removeItem('session_token');
    setUser(null);
    Alert.alert('Logged Out', 'You have been logged out successfully.');
  };

  const handleSubscribe = async (tier: string) => {
    triggerHaptic();
    if (!user) {
      Alert.alert('Login Required', 'Please login first to subscribe.');
      return;
    }
    
    if (tier === 'free') {
      Alert.alert('Free Tier', 'You are already on the free tier or it will be applied.');
      return;
    }
    
    // In production, this would integrate with Stripe/payment provider
    Alert.alert(
      'Subscribe to ' + tier.toUpperCase(),
      `This would redirect to payment for the ${tier.toUpperCase()} plan.\n\nFor demo purposes, we'll activate it immediately.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Activate Demo',
          onPress: async () => {
            try {
              const sessionToken = await AsyncStorage.getItem('session_token');
              const response = await fetch(`${API_BASE}/api/auth/subscription`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${sessionToken}`,
                },
                body: JSON.stringify({ tier }),
              });
              if (response.ok) {
                setUser(prev => prev ? { ...prev, subscription_tier: tier as any } : null);
                Alert.alert('Success!', `You are now subscribed to ${tier.toUpperCase()}!`);
              }
            } catch (error) {
              console.error('Subscription error:', error);
            }
          },
        },
      ]
    );
  };

  const calculateIndicators = async () => {
    if (!priceInput.trim()) {
      Alert.alert('Enter Prices', 'Please enter comma-separated prices (e.g., 1.1020,1.1025,1.1018...)');
      return;
    }
    
    triggerHaptic();
    setCalculatingIndicators(true);
    
    try {
      const prices = priceInput.split(',').map(p => parseFloat(p.trim())).filter(p => !isNaN(p));
      
      if (prices.length < 26) {
        Alert.alert('More Data Needed', 'Please enter at least 26 price points for accurate MACD calculation.');
        setCalculatingIndicators(false);
        return;
      }
      
      const response = await fetch(`${API_BASE}/api/indicators/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prices }),
      });
      
      const data = await response.json();
      setIndicatorResults(data);
    } catch (error) {
      console.error('Indicator calculation error:', error);
      Alert.alert('Error', 'Failed to calculate indicators.');
    }
    setCalculatingIndicators(false);
  };

  // Profile Tab
  const renderProfileTab = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      {user ? (
        <>
          <LinearGradient colors={user.is_owner ? ['#2a0a3a', '#1a0a2e', '#0a0a12'] : ['#1a1a2e', '#0a0a12']} style={styles.profileCard}>
            {user.is_owner && (
              <View style={styles.ownerBanner}>
                <Ionicons name="shield-checkmark" size={16} color="#FFD700" />
                <Text style={styles.ownerBannerText}>👑 APP OWNER - FULL ACCESS</Text>
              </View>
            )}
            <View style={styles.avatarContainer}>
              {user.picture ? (
                <Image source={{ uri: user.picture }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatarPlaceholder, user.is_owner && { borderWidth: 3, borderColor: '#FFD700' }]}>
                  <Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text>
                </View>
              )}
              <View style={[styles.subscriptionBadge, { backgroundColor: user.is_owner ? '#FF00FF' : SUBSCRIPTION_TIERS.find(t => t.id === user.subscription_tier)?.color || '#6b7280' }]}>
                <Text style={styles.subscriptionBadgeText}>{user.is_owner ? '👑 OWNER' : user.subscription_tier.toUpperCase()}</Text>
              </View>
            </View>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
            
            {user.is_owner && (
              <View style={styles.ownerFeaturesSection}>
                <Text style={styles.ownerPerksTitle}>✨ YOUR OWNER PRIVILEGES ✨</Text>
                <View style={styles.ownerFeaturesList}>
                  {[
                    { icon: 'infinite', label: 'Unlimited AI Signals', active: true },
                    { icon: 'people', label: 'All 10 AI Agents', active: true },
                    { icon: 'planet', label: 'OMEGA (1M+ IQ) Access', active: true },
                    { icon: 'download', label: 'Unlimited EA Downloads', active: true },
                    { icon: 'diamond', label: 'Premium Strategies', active: true },
                    { icon: 'analytics', label: 'RSI/MACD/EMA Tools', active: true },
                    { icon: 'camera', label: 'Chart Analyzer', active: true },
                    { icon: 'videocam', label: 'Video Academy', active: true },
                    { icon: 'time', label: 'Lifetime Access', active: true },
                  ].map((feature, i) => (
                    <View key={i} style={styles.ownerFeatureItem}>
                      <Ionicons name={feature.icon as any} size={18} color={feature.active ? COLORS.success : COLORS.textMuted} />
                      <Text style={[styles.ownerFeatureText, feature.active && { color: COLORS.success }]}>{feature.label}</Text>
                      <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
                    </View>
                  ))}
                </View>
              </View>
            )}
            
            {!user.is_owner && (
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>127</Text>
                  <Text style={styles.statLabel}>Signals</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>89%</Text>
                  <Text style={styles.statLabel}>Win Rate</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>45</Text>
                  <Text style={styles.statLabel}>EAs</Text>
                </View>
              </View>
            )}
          </LinearGradient>
          
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={20} color={COLORS.danger} />
            <Text style={styles.logoutBtnText}>Logout</Text>
          </TouchableOpacity>
        </>
      ) : (
        <View style={styles.loginContainer}>
          <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.loginCard}>
            <Ionicons name="person-circle-outline" size={64} color={COLORS.gold} />
            <Text style={styles.loginTitle}>
              {authMode === 'login' ? 'Welcome Back!' : 'Create Account'}
            </Text>
            <Text style={styles.loginSubtitle}>
              {authMode === 'login' ? 'Login to access your account' : 'Sign up to unlock all features'}
            </Text>
            
            {authError ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
                <Text style={styles.errorText}>{authError}</Text>
              </View>
            ) : null}
            
            {authMode === 'register' && (
              <View style={styles.inputContainer}>
                <Ionicons name="person-outline" size={20} color={COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.authInput}
                  placeholder="Full Name"
                  placeholderTextColor={COLORS.textMuted}
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                />
              </View>
            )}
            
            <View style={styles.inputContainer}>
              <Ionicons name="mail-outline" size={20} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.authInput}
                placeholder="Email Address"
                placeholderTextColor={COLORS.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
            
            <View style={styles.inputContainer}>
              <Ionicons name="lock-closed-outline" size={20} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.authInput}
                placeholder="Password"
                placeholderTextColor={COLORS.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>
            
            <TouchableOpacity 
              onPress={authMode === 'login' ? handleEmailLogin : handleEmailRegister}
              disabled={authLoading}
            >
              <LinearGradient colors={[COLORS.gold, '#FFA500']} style={styles.loginBtn}>
                {authLoading ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <>
                    <Ionicons name={authMode === 'login' ? 'log-in' : 'person-add'} size={24} color="#000" />
                    <Text style={styles.loginBtnText}>
                      {authMode === 'login' ? 'Sign In' : 'Create Account'}
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.switchAuthBtn}
              onPress={() => {
                setAuthMode(authMode === 'login' ? 'register' : 'login');
                setAuthError('');
              }}
            >
              <Text style={styles.switchAuthText}>
                {authMode === 'login' 
                  ? "Don't have an account? Sign Up" 
                  : 'Already have an account? Sign In'}
              </Text>
            </TouchableOpacity>
            
            <Text style={styles.loginNote}>Free account includes basic features. Upgrade for full access.</Text>
          </LinearGradient>
        </View>
      )}
      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // Subscription Tab
  const renderSubscriptionTab = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionTitle}>Choose Your Plan</Text>
      
      {SUBSCRIPTION_TIERS.map(tier => (
        <TouchableOpacity
          key={tier.id}
          style={[styles.tierCard, user?.subscription_tier === tier.id && styles.tierCardActive]}
          onPress={() => handleSubscribe(tier.id)}
        >
          <LinearGradient
            colors={user?.subscription_tier === tier.id ? [tier.color + '40', tier.color + '20'] : ['#1a1a2e', '#141428']}
            style={styles.tierGradient}
          >
            {tier.popular && (
              <View style={styles.popularBadge}>
                <Text style={styles.popularBadgeText}>MOST POPULAR</Text>
              </View>
            )}
            
            <View style={styles.tierHeader}>
              <Text style={[styles.tierName, { color: tier.color }]}>{tier.name}</Text>
              <View style={styles.tierPrice}>
                <Text style={styles.tierPriceValue}>{tier.price}</Text>
                <Text style={styles.tierPricePeriod}>{tier.period}</Text>
              </View>
            </View>
            
            <View style={styles.tierFeatures}>
              {tier.features.map((feature, i) => (
                <View key={i} style={styles.featureItem}>
                  <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
                  <Text style={styles.featureText}>{feature}</Text>
                </View>
              ))}
              {tier.limitations.map((limitation, i) => (
                <View key={i} style={styles.featureItem}>
                  <Ionicons name="close-circle" size={18} color={COLORS.danger} />
                  <Text style={[styles.featureText, { color: COLORS.textMuted }]}>{limitation}</Text>
                </View>
              ))}
            </View>
            
            <View style={[styles.selectBtn, { backgroundColor: user?.subscription_tier === tier.id ? COLORS.success : tier.color }]}>
              <Text style={styles.selectBtnText}>
                {user?.subscription_tier === tier.id ? 'CURRENT PLAN' : 'SELECT'}
              </Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      ))}
      <View style={{ height: 100 }} />
    </ScrollView>
  );

  // Indicators Tab
  const renderIndicatorsTab = () => (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#1a1a2e', '#0a0a12']} style={styles.indicatorHeader}>
        <Ionicons name="analytics" size={48} color={COLORS.gold} />
        <Text style={styles.indicatorTitle}>📊 INDICATOR CALCULATOR</Text>
        <Text style={styles.indicatorSubtitle}>RSI, MACD, EMA Analysis Tool</Text>
      </LinearGradient>
      
      <View style={styles.inputSection}>
        <Text style={styles.inputLabel}>Enter Price Data (comma-separated)</Text>
        <TextInput
          style={styles.priceInput}
          placeholder="1.1020, 1.1025, 1.1018, 1.1030, ..."
          placeholderTextColor={COLORS.textMuted}
          value={priceInput}
          onChangeText={setPriceInput}
          multiline
        />
        <Text style={styles.inputHint}>Enter at least 26 closing prices for accurate MACD</Text>
        
        <TouchableOpacity onPress={calculateIndicators} disabled={calculatingIndicators}>
          <LinearGradient colors={[COLORS.gold, '#FFA500']} style={styles.calculateBtn}>
            {calculatingIndicators ? (
              <ActivityIndicator color="#000" />
            ) : (
              <>
                <Ionicons name="calculator" size={24} color="#000" />
                <Text style={styles.calculateBtnText}>CALCULATE INDICATORS</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>
      
      {indicatorResults && !indicatorResults.error && (
        <View style={styles.resultsSection}>
          <Text style={styles.resultsTitle}>📈 RESULTS</Text>
          
          {/* RSI */}
          <View style={styles.indicatorCard}>
            <View style={styles.indicatorCardHeader}>
              <Text style={styles.indicatorName}>RSI (14)</Text>
              <Text style={[styles.indicatorSignal, { color: indicatorResults.rsi < 30 ? COLORS.success : indicatorResults.rsi > 70 ? COLORS.danger : COLORS.textMuted }]}>
                {indicatorResults.rsi_signal}
              </Text>
            </View>
            <Text style={styles.indicatorValue}>{indicatorResults.rsi}</Text>
            <View style={styles.rsiBar}>
              <View style={[styles.rsiFill, { width: `${indicatorResults.rsi}%`, backgroundColor: indicatorResults.rsi < 30 ? COLORS.success : indicatorResults.rsi > 70 ? COLORS.danger : COLORS.accent }]} />
            </View>
            <View style={styles.rsiLabels}>
              <Text style={styles.rsiLabel}>0 (Oversold)</Text>
              <Text style={styles.rsiLabel}>50</Text>
              <Text style={styles.rsiLabel}>100 (Overbought)</Text>
            </View>
          </View>
          
          {/* MACD */}
          <View style={styles.indicatorCard}>
            <View style={styles.indicatorCardHeader}>
              <Text style={styles.indicatorName}>MACD (12,26,9)</Text>
              <Text style={[styles.indicatorSignal, { color: indicatorResults.macd.histogram > 0 ? COLORS.success : COLORS.danger }]}>
                {indicatorResults.macd.trend}
              </Text>
            </View>
            <View style={styles.macdValues}>
              <View style={styles.macdItem}>
                <Text style={styles.macdLabel}>MACD Line</Text>
                <Text style={styles.macdValue}>{indicatorResults.macd.line}</Text>
              </View>
              <View style={styles.macdItem}>
                <Text style={styles.macdLabel}>Signal Line</Text>
                <Text style={styles.macdValue}>{indicatorResults.macd.signal}</Text>
              </View>
              <View style={styles.macdItem}>
                <Text style={styles.macdLabel}>Histogram</Text>
                <Text style={[styles.macdValue, { color: indicatorResults.macd.histogram > 0 ? COLORS.success : COLORS.danger }]}>
                  {indicatorResults.macd.histogram}
                </Text>
              </View>
            </View>
          </View>
          
          {/* EMA */}
          <View style={styles.indicatorCard}>
            <View style={styles.indicatorCardHeader}>
              <Text style={styles.indicatorName}>EMA Trend</Text>
              <Text style={[styles.indicatorSignal, { color: indicatorResults.trend === 'Bullish' ? COLORS.success : COLORS.danger }]}>
                {indicatorResults.trend}
              </Text>
            </View>
            <View style={styles.emaValues}>
              <View style={styles.emaItem}>
                <Text style={styles.emaLabel}>EMA 20</Text>
                <Text style={styles.emaValue}>{indicatorResults.ema_20}</Text>
              </View>
              {indicatorResults.ema_50 && (
                <View style={styles.emaItem}>
                  <Text style={styles.emaLabel}>EMA 50</Text>
                  <Text style={styles.emaValue}>{indicatorResults.ema_50}</Text>
                </View>
              )}
            </View>
          </View>
        </View>
      )}
      
      <View style={{ height: 100 }} />
    </ScrollView>
  );

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={COLORS.gold} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient colors={[COLORS.darker, COLORS.dark]} style={styles.background}>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          {/* Tab Selector */}
          <View style={styles.tabSelector}>
            {[
              { id: 'profile', label: 'Profile', icon: 'person' },
              { id: 'subscription', label: 'Plans', icon: 'diamond' },
              { id: 'indicators', label: 'Indicators', icon: 'analytics' },
            ].map(tab => (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabBtn, activeTab === tab.id && styles.tabBtnActive]}
                onPress={() => { setActiveTab(tab.id as any); triggerHaptic(); }}
              >
                <Ionicons name={tab.icon as any} size={20} color={activeTab === tab.id ? '#000' : COLORS.textMuted} />
                <Text style={[styles.tabLabel, activeTab === tab.id && styles.tabLabelActive]}>{tab.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {activeTab === 'profile' && renderProfileTab()}
          {activeTab === 'subscription' && renderSubscriptionTab()}
          {activeTab === 'indicators' && renderIndicatorsTab()}
        </SafeAreaView>
      </LinearGradient>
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
  tabLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted },
  tabLabelActive: { color: '#000' },
  
  // Profile
  profileCard: { borderRadius: 24, padding: 24, alignItems: 'center', marginTop: 20 },
  avatarContainer: { position: 'relative', marginBottom: 16 },
  avatar: { width: 100, height: 100, borderRadius: 50 },
  avatarPlaceholder: { width: 100, height: 100, borderRadius: 50, backgroundColor: COLORS.gold, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 40, fontWeight: '800', color: '#000' },
  subscriptionBadge: { position: 'absolute', bottom: -4, right: -4, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  subscriptionBadgeText: { fontSize: 10, fontWeight: '800', color: '#000' },
  userName: { fontSize: 24, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  userEmail: { fontSize: 14, color: COLORS.textMuted, marginBottom: 20 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', width: '100%' },
  statItem: { alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '800', color: COLORS.gold },
  statLabel: { fontSize: 11, color: COLORS.textMuted, marginTop: 4 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, marginTop: 20, backgroundColor: 'rgba(255,71,87,0.1)', borderRadius: 12 },
  logoutBtnText: { fontSize: 16, fontWeight: '700', color: COLORS.danger },
  
  // Login
  loginContainer: { flex: 1, justifyContent: 'center', paddingTop: 40 },
  loginCard: { borderRadius: 24, padding: 32, alignItems: 'center' },
  loginTitle: { fontSize: 24, fontWeight: '800', color: COLORS.text, marginTop: 20, marginBottom: 8 },
  loginSubtitle: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', marginBottom: 32 },
  loginBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16, paddingHorizontal: 32, borderRadius: 16 },
  loginBtnText: { fontSize: 16, fontWeight: '800', color: '#000' },
  loginNote: { fontSize: 12, color: COLORS.textMuted, marginTop: 20, textAlign: 'center' },
  
  // Subscription
  sectionTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginTop: 20, marginBottom: 16 },
  tierCard: { marginBottom: 16, borderRadius: 20, overflow: 'hidden' },
  tierCardActive: { borderWidth: 2, borderColor: COLORS.gold },
  tierGradient: { padding: 20 },
  popularBadge: { position: 'absolute', top: 12, right: 12, backgroundColor: COLORS.gold, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  popularBadgeText: { fontSize: 10, fontWeight: '800', color: '#000' },
  tierHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  tierName: { fontSize: 24, fontWeight: '900' },
  tierPrice: { flexDirection: 'row', alignItems: 'baseline' },
  tierPriceValue: { fontSize: 32, fontWeight: '900', color: COLORS.text },
  tierPricePeriod: { fontSize: 14, color: COLORS.textMuted, marginLeft: 4 },
  tierFeatures: { marginBottom: 16 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  featureText: { fontSize: 14, color: COLORS.text },
  selectBtn: { paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  selectBtnText: { fontSize: 14, fontWeight: '800', color: '#000' },
  
  // Indicators
  indicatorHeader: { borderRadius: 20, padding: 24, alignItems: 'center', marginTop: 10, marginBottom: 20 },
  indicatorTitle: { fontSize: 20, fontWeight: '900', color: COLORS.gold, marginTop: 12 },
  indicatorSubtitle: { fontSize: 13, color: COLORS.textMuted, marginTop: 4 },
  inputSection: { marginBottom: 20 },
  inputLabel: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  priceInput: { backgroundColor: COLORS.card, borderRadius: 16, padding: 16, color: COLORS.text, fontSize: 14, minHeight: 100, textAlignVertical: 'top', borderWidth: 1, borderColor: COLORS.cardBorder },
  inputHint: { fontSize: 12, color: COLORS.textMuted, marginTop: 8 },
  calculateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16, borderRadius: 16, marginTop: 16 },
  calculateBtnText: { fontSize: 16, fontWeight: '800', color: '#000' },
  resultsSection: { marginTop: 10 },
  resultsTitle: { fontSize: 18, fontWeight: '800', color: COLORS.gold, marginBottom: 16 },
  indicatorCard: { backgroundColor: COLORS.card, borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: COLORS.cardBorder },
  indicatorCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  indicatorName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  indicatorSignal: { fontSize: 14, fontWeight: '700' },
  indicatorValue: { fontSize: 32, fontWeight: '900', color: COLORS.gold, marginBottom: 12 },
  rsiBar: { height: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 4, overflow: 'hidden' },
  rsiFill: { height: '100%', borderRadius: 4 },
  rsiLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  rsiLabel: { fontSize: 10, color: COLORS.textMuted },
  macdValues: { flexDirection: 'row', justifyContent: 'space-between' },
  macdItem: { alignItems: 'center' },
  macdLabel: { fontSize: 11, color: COLORS.textMuted, marginBottom: 4 },
  macdValue: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  emaValues: { flexDirection: 'row', gap: 40 },
  emaItem: { alignItems: 'center' },
  emaLabel: { fontSize: 11, color: COLORS.textMuted, marginBottom: 4 },
  emaValue: { fontSize: 18, fontWeight: '700', color: COLORS.accent },
  // Auth form styles
  inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: 14, marginBottom: 12, borderWidth: 1, borderColor: COLORS.cardBorder, width: '100%' },
  inputIcon: { paddingLeft: 16 },
  authInput: { flex: 1, padding: 16, color: COLORS.text, fontSize: 15 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,71,87,0.15)', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, marginBottom: 16, width: '100%' },
  errorText: { color: COLORS.danger, fontSize: 13, flex: 1 },
  switchAuthBtn: { marginTop: 16 },
  switchAuthText: { color: COLORS.accent, fontSize: 14, fontWeight: '600' },
  // Owner badge styles
  ownerBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: 'rgba(255,215,0,0.2)', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, marginBottom: 16 },
  ownerBannerText: { fontSize: 14, fontWeight: '800', color: '#FFD700', letterSpacing: 1 },
  ownerPerks: { backgroundColor: 'rgba(255,0,255,0.15)', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 12, marginTop: 12, marginBottom: 8 },
  ownerPerksText: { fontSize: 12, color: '#FF00FF', fontWeight: '600', textAlign: 'center' },
  ownerFeaturesSection: { width: '100%', marginTop: 20, backgroundColor: 'rgba(255,215,0,0.05)', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(255,215,0,0.2)' },
  ownerPerksTitle: { fontSize: 14, fontWeight: '800', color: '#FFD700', textAlign: 'center', marginBottom: 16, letterSpacing: 1 },
  ownerFeaturesList: { gap: 10 },
  ownerFeatureItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 10 },
  ownerFeatureText: { flex: 1, fontSize: 13, color: COLORS.text, fontWeight: '600' },
});
