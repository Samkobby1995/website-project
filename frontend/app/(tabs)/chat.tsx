import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { chatWithAI } from '../../src/services/api';
import { useAppStore } from '../../src/stores/appStore';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  attachments?: string[];
}

const suggestionPrompts = [
  { icon: 'analytics', text: 'Analyze EUR/USD for today', color: '#6366f1' },
  { icon: 'logo-bitcoin', text: 'Best crypto to trade now?', color: '#f59e0b' },
  { icon: 'pulse', text: 'Explain RSI divergence', color: '#22c55e' },
  { icon: 'shield-checkmark', text: 'Risk management tips', color: '#ef4444' },
  { icon: 'trending-up', text: 'How to pass FTMO challenge?', color: '#8b5cf6' },
  { icon: 'cash', text: 'Best strategy for $50 account', color: '#06b6d4' },
];

const quickActions = [
  { id: 'strategy', label: 'Generate Strategy', icon: 'bulb' },
  { id: 'analysis', label: 'Market Analysis', icon: 'analytics' },
  { id: 'signals', label: 'Trading Signals', icon: 'pulse' },
  { id: 'education', label: 'Learn Trading', icon: 'school' },
];

export default function ChatScreen() {
  const { preferredAIModel, setPreferredAIModel } = useAppStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showQuickActions, setShowQuickActions] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: text.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    Keyboard.dismiss();
    setLoading(true);

    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);

    try {
      const response = await chatWithAI(text.trim(), undefined, preferredAIModel);
      
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.response,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error: any) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  };

  const handleQuickAction = (actionId: string) => {
    setShowQuickActions(false);
    const prompts: Record<string, string> = {
      strategy: 'Generate a high-probability trading strategy for EUR/USD on H1 timeframe with conservative risk management.',
      analysis: 'Provide a comprehensive market analysis for major forex pairs, gold, and Bitcoin for today.',
      signals: 'What are the best trading signals and setups to watch for today across forex and crypto markets?',
      education: 'Explain the most important concepts every trader should know to become consistently profitable.',
    };
    if (prompts[actionId]) {
      sendMessage(prompts[actionId]);
    }
  };

  const handleVoiceInput = () => {
    Alert.alert('Voice Input', 'Voice input feature coming soon! This will allow you to speak your trading questions.');
  };

  const handleAttachment = () => {
    Alert.alert(
      'Attachments', 
      'You can attach:\n• Chart screenshots for analysis\n• Trading journal entries\n• Strategy documents',
      [{ text: 'OK' }]
    );
  };

  const clearChat = () => {
    setMessages([]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.agentAvatar}>
              <Ionicons name="sparkles" size={20} color="#6366f1" />
            </View>
            <View>
              <Text style={styles.title}>Trading Agent</Text>
              <View style={styles.statusRow}>
                <View style={styles.onlineIndicator} />
                <Text style={styles.statusText}>Online • {preferredAIModel === 'openai' ? 'GPT-5.2' : 'Claude'}</Text>
              </View>
            </View>
          </View>
          <View style={styles.headerActions}>
            {messages.length > 0 && (
              <TouchableOpacity style={styles.headerButton} onPress={clearChat}>
                <Ionicons name="trash-outline" size={20} color="#ef4444" />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.headerButton} onPress={() => setShowSettings(true)}>
              <Ionicons name="settings-outline" size={20} color="#9ca3af" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Messages */}
        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.logoContainer}>
                <Ionicons name="chatbubbles" size={48} color="#6366f1" />
              </View>
              <Text style={styles.emptyTitle}>AI Trading Agent</Text>
              <Text style={styles.emptyText}>
                Your personal trading assistant. Ask anything about markets, strategies, or trading psychology.
              </Text>

              {/* Quick Action Buttons */}
              <View style={styles.quickActionsGrid}>
                {quickActions.map((action) => (
                  <TouchableOpacity
                    key={action.id}
                    style={styles.quickActionCard}
                    onPress={() => handleQuickAction(action.id)}
                  >
                    <Ionicons name={action.icon as any} size={22} color="#6366f1" />
                    <Text style={styles.quickActionText}>{action.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Suggestions */}
              <View style={styles.suggestionsContainer}>
                <Text style={styles.suggestionsTitle}>Try asking:</Text>
                {suggestionPrompts.map((prompt, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.suggestionButton}
                    onPress={() => sendMessage(prompt.text)}
                  >
                    <View style={[styles.suggestionIcon, { backgroundColor: prompt.color + '20' }]}>
                      <Ionicons name={prompt.icon as any} size={16} color={prompt.color} />
                    </View>
                    <Text style={styles.suggestionText}>{prompt.text}</Text>
                    <Ionicons name="chevron-forward" size={16} color="#6b7280" />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            messages.map((message) => (
              <View
                key={message.id}
                style={[
                  styles.messageContainer,
                  message.role === 'user' ? styles.userMessage : styles.assistantMessage,
                ]}
              >
                <View style={styles.messageHeader}>
                  <View style={[
                    styles.messageAvatar,
                    message.role === 'user' ? styles.userAvatar : styles.assistantAvatar
                  ]}>
                    <Ionicons
                      name={message.role === 'user' ? 'person' : 'sparkles'}
                      size={12}
                      color="#ffffff"
                    />
                  </View>
                  <Text style={styles.messageRole}>
                    {message.role === 'user' ? 'You' : 'Trading Agent'}
                  </Text>
                </View>
                <Text style={styles.messageText}>{message.content}</Text>
                <Text style={styles.messageTime}>
                  {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            ))
          )}

          {loading && (
            <View style={[styles.messageContainer, styles.assistantMessage]}>
              <View style={styles.messageHeader}>
                <View style={[styles.messageAvatar, styles.assistantAvatar]}>
                  <Ionicons name="sparkles" size={12} color="#ffffff" />
                </View>
                <Text style={styles.messageRole}>Trading Agent</Text>
              </View>
              <View style={styles.typingIndicator}>
                <View style={[styles.typingDot, styles.typingDot1]} />
                <View style={[styles.typingDot, styles.typingDot2]} />
                <View style={[styles.typingDot, styles.typingDot3]} />
              </View>
            </View>
          )}
        </ScrollView>

        {/* Enhanced Input Area */}
        <View style={styles.inputWrapper}>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Message Agent..."
              placeholderTextColor="#6b7280"
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={1000}
              editable={!loading}
            />
          </View>
          
          <View style={styles.inputActions}>
            <View style={styles.leftActions}>
              <TouchableOpacity style={styles.actionButton} onPress={handleAttachment}>
                <Ionicons name="attach" size={22} color="#9ca3af" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionButton} onPress={() => setShowQuickActions(true)}>
                <Ionicons name="options" size={22} color="#9ca3af" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.rightActions}>
              <TouchableOpacity style={styles.actionButton} onPress={handleVoiceInput}>
                <Ionicons name="mic" size={22} color="#9ca3af" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sendButton, (!inputText.trim() || loading) && styles.sendButtonDisabled]}
                onPress={() => sendMessage(inputText)}
                disabled={!inputText.trim() || loading}
              >
                <Ionicons name="arrow-up" size={20} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Settings Modal */}
        <Modal
          visible={showSettings}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowSettings(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Chat Settings</Text>
                <TouchableOpacity onPress={() => setShowSettings(false)}>
                  <Ionicons name="close" size={24} color="#ffffff" />
                </TouchableOpacity>
              </View>
              
              <Text style={styles.settingLabel}>AI Model</Text>
              <View style={styles.modelSelector}>
                <TouchableOpacity
                  style={[styles.modelOption, preferredAIModel === 'openai' && styles.modelOptionActive]}
                  onPress={() => setPreferredAIModel('openai')}
                >
                  <Ionicons name="sparkles" size={20} color={preferredAIModel === 'openai' ? '#ffffff' : '#6b7280'} />
                  <View>
                    <Text style={[styles.modelName, preferredAIModel === 'openai' && styles.modelNameActive]}>GPT-5.2</Text>
                    <Text style={styles.modelDesc}>OpenAI's latest model</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modelOption, preferredAIModel === 'claude' && styles.modelOptionActive]}
                  onPress={() => setPreferredAIModel('claude')}
                >
                  <Ionicons name="sparkles" size={20} color={preferredAIModel === 'claude' ? '#ffffff' : '#6b7280'} />
                  <View>
                    <Text style={[styles.modelName, preferredAIModel === 'claude' && styles.modelNameActive]}>Claude</Text>
                    <Text style={styles.modelDesc}>Anthropic's Claude Sonnet</Text>
                  </View>
                </TouchableOpacity>
              </View>
              
              <TouchableOpacity style={styles.clearChatButton} onPress={() => { clearChat(); setShowSettings(false); }}>
                <Ionicons name="trash-outline" size={20} color="#ef4444" />
                <Text style={styles.clearChatText}>Clear Chat History</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Quick Actions Modal */}
        <Modal
          visible={showQuickActions}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowQuickActions(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Quick Actions</Text>
                <TouchableOpacity onPress={() => setShowQuickActions(false)}>
                  <Ionicons name="close" size={24} color="#ffffff" />
                </TouchableOpacity>
              </View>
              
              {quickActions.map((action) => (
                <TouchableOpacity
                  key={action.id}
                  style={styles.quickActionItem}
                  onPress={() => handleQuickAction(action.id)}
                >
                  <View style={styles.quickActionIcon}>
                    <Ionicons name={action.icon as any} size={22} color="#6366f1" />
                  </View>
                  <Text style={styles.quickActionLabel}>{action.label}</Text>
                  <Ionicons name="chevron-forward" size={20} color="#6b7280" />
                </TouchableOpacity>
              ))}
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
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1e1e2e',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  agentAvatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(99, 102, 241, 0.15)',
    justifyContent: 'center', alignItems: 'center',
  },
  title: { fontSize: 18, fontWeight: '700', color: '#ffffff' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  onlineIndicator: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#22c55e' },
  statusText: { fontSize: 12, color: '#9ca3af' },
  headerActions: { flexDirection: 'row', gap: 8 },
  headerButton: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#1e1e2e',
    justifyContent: 'center', alignItems: 'center',
  },
  messagesContainer: { flex: 1 },
  messagesContent: { padding: 16, paddingBottom: 10 },
  emptyState: { alignItems: 'center', paddingVertical: 20 },
  logoContainer: {
    width: 80, height: 80, borderRadius: 24, backgroundColor: 'rgba(99, 102, 241, 0.15)',
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  emptyTitle: { fontSize: 22, fontWeight: '700', color: '#ffffff', marginBottom: 8 },
  emptyText: { fontSize: 14, color: '#9ca3af', textAlign: 'center', paddingHorizontal: 20, lineHeight: 20, marginBottom: 24 },
  quickActionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 10, marginBottom: 24 },
  quickActionCard: {
    width: '47%', backgroundColor: '#1e1e2e', borderRadius: 16, padding: 16, alignItems: 'center', gap: 10,
  },
  quickActionText: { fontSize: 13, color: '#ffffff', fontWeight: '600', textAlign: 'center' },
  suggestionsContainer: { width: '100%', paddingHorizontal: 10 },
  suggestionsTitle: { fontSize: 12, color: '#6b7280', fontWeight: '600', marginBottom: 12 },
  suggestionButton: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e1e2e',
    padding: 14, borderRadius: 12, marginBottom: 8, gap: 12,
  },
  suggestionIcon: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  suggestionText: { flex: 1, fontSize: 14, color: '#d1d5db' },
  messageContainer: { marginBottom: 16, padding: 14, borderRadius: 16, maxWidth: '90%' },
  userMessage: { backgroundColor: '#6366f1', alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  assistantMessage: { backgroundColor: '#1e1e2e', alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  messageHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  messageAvatar: { width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  userAvatar: { backgroundColor: '#4f46e5' },
  assistantAvatar: { backgroundColor: '#22c55e' },
  messageRole: { fontSize: 11, color: 'rgba(255, 255, 255, 0.7)', fontWeight: '600' },
  messageText: { fontSize: 14, color: '#ffffff', lineHeight: 22 },
  messageTime: { fontSize: 10, color: 'rgba(255, 255, 255, 0.5)', marginTop: 8, alignSelf: 'flex-end' },
  typingIndicator: { flexDirection: 'row', gap: 4, paddingVertical: 8 },
  typingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#6366f1' },
  typingDot1: { opacity: 0.4 },
  typingDot2: { opacity: 0.7 },
  typingDot3: { opacity: 1 },
  inputWrapper: { padding: 12, backgroundColor: '#0d0d1a', borderTopWidth: 1, borderTopColor: '#1e1e2e' },
  inputContainer: {
    backgroundColor: '#1e1e2e', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10,
    borderWidth: 1, borderColor: '#2e2e4e', marginBottom: 10,
  },
  input: { fontSize: 15, color: '#ffffff', maxHeight: 100, minHeight: 20 },
  inputActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  leftActions: { flexDirection: 'row', gap: 4 },
  rightActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  actionButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#1e1e2e',
    justifyContent: 'center', alignItems: 'center',
  },
  sendButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#6366f1',
    justifyContent: 'center', alignItems: 'center',
  },
  sendButtonDisabled: { backgroundColor: '#3f3f5e' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.8)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#1e1e2e', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#ffffff' },
  settingLabel: { fontSize: 14, color: '#9ca3af', marginBottom: 12 },
  modelSelector: { gap: 12, marginBottom: 24 },
  modelOption: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16,
    backgroundColor: '#0d0d1a', borderRadius: 14, borderWidth: 2, borderColor: '#2e2e4e',
  },
  modelOptionActive: { borderColor: '#6366f1', backgroundColor: 'rgba(99, 102, 241, 0.1)' },
  modelName: { fontSize: 15, fontWeight: '600', color: '#9ca3af' },
  modelNameActive: { color: '#ffffff' },
  modelDesc: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  clearChatButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    padding: 16, backgroundColor: 'rgba(239, 68, 68, 0.1)', borderRadius: 14,
  },
  clearChatText: { fontSize: 15, fontWeight: '600', color: '#ef4444' },
  quickActionItem: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16,
    backgroundColor: '#0d0d1a', borderRadius: 14, marginBottom: 10,
  },
  quickActionIcon: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(99, 102, 241, 0.15)',
    justifyContent: 'center', alignItems: 'center',
  },
  quickActionLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: '#ffffff' },
});
