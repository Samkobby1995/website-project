import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface User {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
  subscription_tier: 'free' | 'pro' | 'elite';
  subscription_expires?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: () => void;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  updateSubscription: (tier: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    try {
      // Check for session token in AsyncStorage (mobile) or cookie (web)
      const sessionToken = await AsyncStorage.getItem('session_token');
      
      if (!sessionToken) {
        setUser(null);
        setLoading(false);
        return;
      }

      const response = await fetch(`${API_BASE}/api/auth/me`, {
        headers: {
          'Authorization': `Bearer ${sessionToken}`,
        },
        credentials: 'include',
      });

      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
      } else {
        await AsyncStorage.removeItem('session_token');
        setUser(null);
      }
    } catch (error) {
      console.error('Auth check error:', error);
      setUser(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Handle OAuth callback (when returning from Google auth)
  useEffect(() => {
    if (Platform.OS === 'web') {
      const hash = window.location.hash;
      if (hash.includes('session_id=')) {
        const sessionId = hash.split('session_id=')[1]?.split('&')[0];
        if (sessionId) {
          processSessionId(sessionId);
        }
      }
    }
  }, []);

  const processSessionId = async (sessionId: string) => {
    try {
      const response = await fetch(`${API_BASE}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId }),
      });

      if (response.ok) {
        const data = await response.json();
        await AsyncStorage.setItem('session_token', data.session_token);
        setUser(data.user);
        // Clear the hash from URL
        if (Platform.OS === 'web') {
          window.history.replaceState(null, '', window.location.pathname);
        }
      }
    } catch (error) {
      console.error('Session processing error:', error);
    }
  };

  const login = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    if (Platform.OS === 'web') {
      const redirectUrl = window.location.origin + '/';
      window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    } else {
      // For mobile, we'll use a simpler demo login
      // In production, you'd use expo-auth-session with Google OAuth
      demoLogin();
    }
  };

  const demoLogin = async () => {
    // Demo login for mobile testing
    const demoUser: User = {
      user_id: 'demo_user_' + Date.now(),
      email: 'demo@tradingai.app',
      name: 'Demo Trader',
      subscription_tier: 'free',
    };
    
    try {
      const response = await fetch(`${API_BASE}/api/auth/demo-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(demoUser),
      });

      if (response.ok) {
        const data = await response.json();
        await AsyncStorage.setItem('session_token', data.session_token);
        setUser(data.user);
      }
    } catch (error) {
      // Fallback for offline demo
      await AsyncStorage.setItem('session_token', 'demo_token_' + Date.now());
      setUser(demoUser);
    }
  };

  const logout = async () => {
    try {
      const sessionToken = await AsyncStorage.getItem('session_token');
      if (sessionToken) {
        await fetch(`${API_BASE}/api/auth/logout`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${sessionToken}`,
          },
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
    }
    await AsyncStorage.removeItem('session_token');
    setUser(null);
  };

  const updateSubscription = async (tier: string) => {
    if (!user) return;
    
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
        const data = await response.json();
        setUser(prev => prev ? { ...prev, subscription_tier: tier as any } : null);
      }
    } catch (error) {
      console.error('Subscription update error:', error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        login,
        logout,
        checkAuth,
        updateSubscription,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
