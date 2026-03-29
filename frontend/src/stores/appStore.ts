import { create } from 'zustand';
import { MarketInstrument, Strategy, EABot } from '../types';

interface AppState {
  // Market Data
  marketData: MarketInstrument[];
  selectedMarketType: string;
  setMarketData: (data: MarketInstrument[]) => void;
  setSelectedMarketType: (type: string) => void;

  // Strategies
  strategies: Strategy[];
  selectedStrategy: Strategy | null;
  setStrategies: (strategies: Strategy[]) => void;
  setSelectedStrategy: (strategy: Strategy | null) => void;
  addStrategy: (strategy: Strategy) => void;
  removeStrategy: (id: string) => void;

  // EA Bots
  eaBots: EABot[];
  selectedEABot: EABot | null;
  setEABots: (bots: EABot[]) => void;
  setSelectedEABot: (bot: EABot | null) => void;
  addEABot: (bot: EABot) => void;
  removeEABot: (id: string) => void;

  // Loading States
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;

  // AI Model preference
  preferredAIModel: 'openai' | 'claude';
  setPreferredAIModel: (model: 'openai' | 'claude') => void;
}

export const useAppStore = create<AppState>((set) => ({
  // Market Data
  marketData: [],
  selectedMarketType: 'all',
  setMarketData: (data) => set({ marketData: data }),
  setSelectedMarketType: (type) => set({ selectedMarketType: type }),

  // Strategies
  strategies: [],
  selectedStrategy: null,
  setStrategies: (strategies) => set({ strategies }),
  setSelectedStrategy: (strategy) => set({ selectedStrategy: strategy }),
  addStrategy: (strategy) => set((state) => ({ strategies: [strategy, ...state.strategies] })),
  removeStrategy: (id) => set((state) => ({ strategies: state.strategies.filter((s) => s.id !== id) })),

  // EA Bots
  eaBots: [],
  selectedEABot: null,
  setEABots: (bots) => set({ eaBots: bots }),
  setSelectedEABot: (bot) => set({ selectedEABot: bot }),
  addEABot: (bot) => set((state) => ({ eaBots: [bot, ...state.eaBots] })),
  removeEABot: (id) => set((state) => ({ eaBots: state.eaBots.filter((b) => b.id !== id) })),

  // Loading States
  isLoading: false,
  setIsLoading: (loading) => set({ isLoading: loading }),

  // AI Model preference
  preferredAIModel: 'openai',
  setPreferredAIModel: (model) => set({ preferredAIModel: model }),
}));
