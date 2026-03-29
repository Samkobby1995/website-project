export interface MarketInstrument {
  symbol: string;
  name: string;
  price: number;
  change: number;
  change_percent: number;
  high: number;
  low: number;
  volume: string;
  market_type: 'forex' | 'crypto' | 'indices' | 'stock';
}

export interface EconomicEvent {
  id: string;
  title: string;
  country: string;
  date: string;
  time: string;
  impact: 'high' | 'medium' | 'low';
  forecast?: string;
  previous?: string;
  actual?: string;
}

export interface Strategy {
  id: string;
  name: string;
  instrument_type: string;
  symbol: string;
  timeframe: string;
  risk_level: string;
  win_rate: number;
  entry_rules: string[];
  exit_rules: string[];
  indicators: string[];
  risk_management: {
    stop_loss_method: string;
    take_profit_ratio: string;
    max_risk_per_trade: string;
    position_sizing: string;
  };
  description: string;
  ai_model_used: string;
  created_at: string;
}

export interface EABot {
  id: string;
  name: string;
  platform: 'MT4' | 'MT5';
  symbol: string;
  timeframe: string;
  code: string;
  strategy_id?: string;
  created_at: string;
}

export interface StrategyRequest {
  instrument_type: string;
  symbol: string;
  timeframe: string;
  risk_level: string;
  additional_notes?: string;
  ai_model: 'openai' | 'claude';
}

export interface EABotRequest {
  strategy_id?: string;
  platform: 'MT4' | 'MT5';
  symbol: string;
  timeframe: string;
  lot_size: number;
  stop_loss_pips: number;
  take_profit_pips: number;
  max_trades: number;
  strategy_description?: string;
  ai_model: 'openai' | 'claude';
}
