import axios from 'axios';
import { MarketInstrument, EconomicEvent, Strategy, EABot, StrategyRequest, EABotRequest } from '../types';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const api = axios.create({
  baseURL: `${API_BASE}/api`,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Market Data
export const getMarketData = async (marketType?: string): Promise<{ data: MarketInstrument[]; timestamp: string; source?: string }> => {
  const params = marketType && marketType !== 'all' ? { market_type: marketType } : {};
  const response = await api.get('/market-data', { params });
  return response.data;
};

export const getSymbolData = async (symbol: string): Promise<MarketInstrument> => {
  const response = await api.get(`/market-data/${symbol}`);
  return response.data;
};

// Economic Calendar
export const getEconomicCalendar = async (country?: string, impact?: string): Promise<{ events: EconomicEvent[] }> => {
  const params: any = {};
  if (country) params.country = country;
  if (impact) params.impact = impact;
  const response = await api.get('/economic-calendar', { params });
  return response.data;
};

// Strategies
export const generateStrategy = async (request: StrategyRequest): Promise<Strategy> => {
  const response = await api.post('/generate-strategy', request);
  return response.data;
};

export const getStrategies = async (): Promise<{ strategies: Strategy[] }> => {
  const response = await api.get('/strategies');
  return response.data;
};

export const getStrategy = async (strategyId: string): Promise<Strategy> => {
  const response = await api.get(`/strategies/${strategyId}`);
  return response.data;
};

export const deleteStrategy = async (strategyId: string): Promise<void> => {
  await api.delete(`/strategies/${strategyId}`);
};

// EA Bots
export const generateEABot = async (request: EABotRequest): Promise<EABot> => {
  const response = await api.post('/generate-ea', request);
  return response.data;
};

export const getEABots = async (): Promise<{ ea_bots: EABot[] }> => {
  const response = await api.get('/ea-bots');
  return response.data;
};

export const getEABot = async (eaId: string): Promise<EABot> => {
  const response = await api.get(`/ea-bots/${eaId}`);
  return response.data;
};

export const deleteEABot = async (eaId: string): Promise<void> => {
  await api.delete(`/ea-bots/${eaId}`);
};

// AI Chat
export const chatWithAI = async (message: string, context?: string, aiModel: 'openai' | 'claude' = 'openai'): Promise<{ response: string; ai_model: string }> => {
  const response = await api.post('/chat', { message, context, ai_model: aiModel });
  return response.data;
};

export default api;
