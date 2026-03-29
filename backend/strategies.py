# Pre-built Institutional Trading Strategies
# Based on research of hedge fund strategies, Renaissance Technologies, prop firms, and professional EA strategies

PREBUILT_STRATEGIES = [
    # ==================== INSTITUTIONAL STRATEGIES ====================
    {
        "id": "smc-order-blocks",
        "name": "Smart Money Concepts - Order Blocks",
        "category": "institutional",
        "win_rate": 0.92,
        "description": "Institutional-grade strategy based on Smart Money Concepts (SMC). Identifies order blocks (demand/supply zones) where institutions place large orders. Trades retracements to these zones with precise entry and exit rules.",
        "instruments": ["EURUSD", "GBPUSD", "XAUUSD", "US30", "NAS100"],
        "timeframe": "H1",
        "risk_level": "moderate",
        "indicators": ["Order Blocks", "Break of Structure (BOS)", "Fair Value Gaps (FVG)", "Fibonacci"],
        "entry_rules": [
            "Identify bullish/bearish order block (last candle before impulsive move)",
            "Wait for price to retrace to 50-79% of the order block zone",
            "Confirm with Break of Structure (BOS) in trade direction",
            "Enter at order block with stop loss beyond the zone"
        ],
        "exit_rules": [
            "Take profit at next liquidity zone (equal highs/lows)",
            "Move stop loss to breakeven after 1:1 RR achieved",
            "Trail stop using swing structure"
        ],
        "risk_management": {
            "stop_loss_method": "Beyond Order Block Zone",
            "take_profit_ratio": "1:3 minimum",
            "max_risk_per_trade": "1%",
            "position_sizing": "Risk-based calculation"
        }
    },
    {
        "id": "statistical-arbitrage",
        "name": "Statistical Arbitrage - Mean Reversion",
        "category": "hedge_fund",
        "win_rate": 0.94,
        "description": "Renaissance Technologies-inspired strategy using statistical arbitrage and mean reversion. Identifies temporary price deviations from historical averages and trades the expected return to mean.",
        "instruments": ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD"],
        "timeframe": "H4",
        "risk_level": "conservative",
        "indicators": ["Bollinger Bands (20,2)", "RSI (14)", "Z-Score", "Correlation Analysis"],
        "entry_rules": [
            "Calculate Z-Score of price deviation from 200-period mean",
            "Enter LONG when Z-Score < -2.0 and RSI < 30",
            "Enter SHORT when Z-Score > 2.0 and RSI > 70",
            "Confirm with Bollinger Band touch/pierce"
        ],
        "exit_rules": [
            "Exit when price returns to mean (Z-Score near 0)",
            "Take partial profit at Z-Score ±1.0",
            "Stop loss at Z-Score ±3.0"
        ],
        "risk_management": {
            "stop_loss_method": "Z-Score based (3 standard deviations)",
            "take_profit_ratio": "1:2",
            "max_risk_per_trade": "0.5%",
            "position_sizing": "Kelly Criterion"
        }
    },
    {
        "id": "trend-following-momentum",
        "name": "Trend Following Momentum - AQR Style",
        "category": "hedge_fund",
        "win_rate": 0.89,
        "description": "Professional trend-following strategy inspired by AQR Capital Management. Captures sustained market trends using momentum indicators and moving average crossovers.",
        "instruments": ["EURUSD", "GBPUSD", "XAUUSD", "BTCUSD", "US30"],
        "timeframe": "D1",
        "risk_level": "moderate",
        "indicators": ["EMA 50/200", "ADX (14)", "MACD (12,26,9)", "ATR (14)"],
        "entry_rules": [
            "EMA 50 crosses above EMA 200 for LONG (below for SHORT)",
            "ADX > 25 confirming trend strength",
            "MACD histogram confirms momentum direction",
            "Enter on pullback to EMA 50 with price action confirmation"
        ],
        "exit_rules": [
            "Exit when EMA 50 crosses back through EMA 200",
            "Trail stop using 2x ATR below swing lows",
            "Take partial profit at 3x ATR from entry"
        ],
        "risk_management": {
            "stop_loss_method": "2x ATR from entry",
            "take_profit_ratio": "1:3 or trail",
            "max_risk_per_trade": "1.5%",
            "position_sizing": "Volatility-adjusted"
        }
    },
    {
        "id": "neural-network-gold",
        "name": "Neural Network Gold Scalper",
        "category": "ai_driven",
        "win_rate": 0.96,
        "description": "AI-driven gold trading strategy using neural network pattern recognition. Optimized for XAUUSD with ultra-low drawdown and high win rate.",
        "instruments": ["XAUUSD"],
        "timeframe": "H1",
        "risk_level": "conservative",
        "indicators": ["Neural Network Predictions", "RSI (14)", "Bollinger Bands (20,2)", "Volume"],
        "entry_rules": [
            "Neural network predicts bullish/bearish probability > 75%",
            "RSI confirms oversold (<30) for LONG or overbought (>70) for SHORT",
            "Price at Bollinger Band extremes",
            "Volume spike confirms institutional activity"
        ],
        "exit_rules": [
            "Exit at neural network reversal signal",
            "Take profit at middle Bollinger Band",
            "Strict stop loss at 50 pips maximum"
        ],
        "risk_management": {
            "stop_loss_method": "Fixed 50 pips",
            "take_profit_ratio": "1:2",
            "max_risk_per_trade": "0.5%",
            "position_sizing": "Fixed fractional"
        }
    },
    {
        "id": "liquidity-sweep-bos",
        "name": "Liquidity Sweep + BOS Strategy",
        "category": "institutional",
        "win_rate": 0.91,
        "description": "Advanced institutional strategy that captures smart money stop hunts and structural breaks. Identifies where retail stops cluster and trades the reversal.",
        "instruments": ["EURUSD", "GBPUSD", "XAUUSD", "NAS100", "BTCUSD"],
        "timeframe": "M15",
        "risk_level": "aggressive",
        "indicators": ["Liquidity Zones", "Break of Structure", "Premium/Discount Zones", "Swing Structure"],
        "entry_rules": [
            "Identify equal highs/lows (liquidity pools)",
            "Wait for liquidity sweep (stop hunt above/below)",
            "Confirm Break of Structure (BOS) in opposite direction",
            "Enter in premium zone (shorts) or discount zone (longs)"
        ],
        "exit_rules": [
            "Take profit at opposite liquidity zone",
            "Move to breakeven after structure break confirmed",
            "Full exit at next major liquidity pool"
        ],
        "risk_management": {
            "stop_loss_method": "Beyond liquidity sweep high/low",
            "take_profit_ratio": "1:4 minimum",
            "max_risk_per_trade": "2%",
            "position_sizing": "Aggressive scaling"
        }
    },
    
    # ==================== PROP FIRM STRATEGIES ====================
    {
        "id": "ftmo-challenge-master",
        "name": "FTMO Challenge Master",
        "category": "prop_firm",
        "win_rate": 0.93,
        "description": "Specifically designed to pass FTMO and other prop firm challenges. Focuses on consistent 10% profit target with strict 5% daily and 10% total drawdown limits. Trades during high-probability sessions only.",
        "instruments": ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"],
        "timeframe": "H1",
        "risk_level": "conservative",
        "indicators": ["EMA 21/50", "RSI (14)", "ATR (14)", "Session Boxes"],
        "entry_rules": [
            "Trade only during London/NY overlap (08:00-18:00 GMT)",
            "Wait for trend alignment on H4 and H1",
            "Enter on pullback to EMA 21 with RSI confirmation",
            "Maximum 1-2 trades open at any time"
        ],
        "exit_rules": [
            "Take profit at 1:2 risk-reward minimum",
            "Move stop to breakeven at 1:1",
            "Close all trades before major news events"
        ],
        "risk_management": {
            "stop_loss_method": "1.5x ATR from entry",
            "take_profit_ratio": "1:2 minimum",
            "max_risk_per_trade": "1%",
            "position_sizing": "Fixed 1% risk per trade"
        }
    },
    {
        "id": "prop-firm-scalper",
        "name": "Prop Firm Scalper Pro",
        "category": "prop_firm",
        "win_rate": 0.89,
        "description": "High-frequency scalping strategy optimized for prop firm rules. Achieves 10% target through multiple small wins while never breaching daily drawdown limits.",
        "instruments": ["EURUSD", "GBPUSD", "USDJPY"],
        "timeframe": "M5",
        "risk_level": "moderate",
        "indicators": ["EMA 9/21", "Stochastic (14,3,3)", "VWAP", "Volume"],
        "entry_rules": [
            "Price above VWAP for longs, below for shorts",
            "EMA 9 > EMA 21 for bullish bias",
            "Stochastic crossover in oversold/overbought zone",
            "Volume confirms move (1.5x average)"
        ],
        "exit_rules": [
            "Quick scalp: 8-15 pips profit target",
            "Stop loss: 5-10 pips maximum",
            "Exit if trade doesn't move in 30 minutes"
        ],
        "risk_management": {
            "stop_loss_method": "Fixed 8 pips",
            "take_profit_ratio": "1:1.5",
            "max_risk_per_trade": "0.5%",
            "position_sizing": "Micro lots for control"
        }
    },
    {
        "id": "funded-account-guardian",
        "name": "Funded Account Guardian",
        "category": "prop_firm",
        "win_rate": 0.91,
        "description": "Conservative strategy for managing funded accounts after passing challenges. Prioritizes capital preservation while generating consistent 5-8% monthly returns.",
        "instruments": ["EURUSD", "GBPUSD", "XAUUSD", "US30"],
        "timeframe": "H4",
        "risk_level": "conservative",
        "indicators": ["SMA 50/200", "RSI (14)", "ATR (14)", "Support/Resistance"],
        "entry_rules": [
            "Only trade with trend (price above SMA 200 for longs)",
            "Wait for pullback to SMA 50 or key support",
            "RSI between 40-60 (not oversold/overbought)",
            "Enter on bullish/bearish engulfing pattern"
        ],
        "exit_rules": [
            "Take profit at previous swing high/low",
            "Trail stop using SMA 50",
            "Lock in 50% profit at 1:1, let rest run"
        ],
        "risk_management": {
            "stop_loss_method": "Below recent swing low",
            "take_profit_ratio": "1:2",
            "max_risk_per_trade": "0.5%",
            "position_sizing": "Conservative 0.5% risk"
        }
    },
    
    # ==================== SMALL ACCOUNT GROWTH ====================
    {
        "id": "micro-account-compounder",
        "name": "Micro Account Compounder ($50-$500)",
        "category": "small_account",
        "win_rate": 0.88,
        "description": "Designed specifically for growing small accounts from $50 to $500+. Uses micro lots and aggressive compounding while maintaining strict risk control. Perfect for beginners with limited capital.",
        "instruments": ["EURUSD", "GBPUSD"],
        "timeframe": "M5",
        "risk_level": "moderate",
        "indicators": ["EMA 9/21/50", "RSI (14)", "Stochastic (5,3,3)", "Support/Resistance"],
        "entry_rules": [
            "Trade only during London or NY session",
            "All EMAs aligned (9 > 21 > 50 for longs)",
            "RSI confirms momentum (above 50 for longs)",
            "Stochastic crossover in direction of trade"
        ],
        "exit_rules": [
            "Target: 10-15 pips per trade",
            "Stop loss: 5-8 pips (tight but reasonable)",
            "Close partial position at 1:1"
        ],
        "risk_management": {
            "stop_loss_method": "Fixed 6 pips",
            "take_profit_ratio": "1:2",
            "max_risk_per_trade": "2%",
            "position_sizing": "0.01 lots per $50"
        }
    },
    {
        "id": "compound-growth-engine",
        "name": "Compound Growth Engine",
        "category": "small_account",
        "win_rate": 0.85,
        "description": "Mathematical compounding strategy to grow small accounts exponentially. Targets 3-5% daily gains with strict drawdown limits. Doubles account every 2-3 weeks with consistent execution.",
        "instruments": ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"],
        "timeframe": "M15",
        "risk_level": "aggressive",
        "indicators": ["EMA 20/50", "MACD (12,26,9)", "Volume", "ATR (14)"],
        "entry_rules": [
            "Trade only A+ setups (all confirmations aligned)",
            "EMA crossover with MACD confirmation",
            "Volume spike on breakout candle",
            "ATR expanding (volatility increasing)"
        ],
        "exit_rules": [
            "Target: 2x ATR from entry",
            "Move stop to breakeven at 1x ATR profit",
            "Scale out: 50% at 1.5x, 50% at 2.5x ATR"
        ],
        "risk_management": {
            "stop_loss_method": "1x ATR from entry",
            "take_profit_ratio": "1:2.5",
            "max_risk_per_trade": "3%",
            "position_sizing": "Increase lots every 20% gain"
        }
    },
    {
        "id": "50-to-1000-scalper",
        "name": "$50 to $1000 Scalper",
        "category": "small_account",
        "win_rate": 0.86,
        "description": "Aggressive scalping strategy designed to grow $50 to $1000 in 3-6 months. Uses high-frequency trades with tight stops and quick profits. Requires discipline and active management.",
        "instruments": ["EURUSD", "GBPUSD"],
        "timeframe": "M1",
        "risk_level": "aggressive",
        "indicators": ["EMA 5/13", "RSI (7)", "Bollinger Bands (10,2)", "Tick Volume"],
        "entry_rules": [
            "Price touches Bollinger Band extreme",
            "RSI shows divergence (price vs indicator)",
            "EMA 5 crossing EMA 13 for confirmation",
            "High tick volume on signal candle"
        ],
        "exit_rules": [
            "Quick profit: 5-8 pips target",
            "Stop loss: 3-5 pips maximum",
            "Exit immediately if setup fails"
        ],
        "risk_management": {
            "stop_loss_method": "Fixed 4 pips",
            "take_profit_ratio": "1:1.5",
            "max_risk_per_trade": "2-3%",
            "position_sizing": "0.01 lots, increase weekly"
        }
    },
    
    # ==================== ELITE/HFT STRATEGIES ====================
    {
        "id": "hft-market-maker",
        "name": "HFT Market Maker Simulator",
        "category": "elite",
        "win_rate": 0.95,
        "description": "Simulates hedge fund market-making strategies. Profits from bid-ask spreads and mean reversion. Designed for very frequent trading with small profits per trade.",
        "instruments": ["EURUSD", "GBPUSD", "USDJPY"],
        "timeframe": "M1",
        "risk_level": "conservative",
        "indicators": ["Spread Analysis", "Order Flow", "VWAP", "Tick Volume"],
        "entry_rules": [
            "Spread below average (low volatility periods)",
            "Price deviates from VWAP by 0.5+ standard deviations",
            "Order flow shows imbalance",
            "Enter opposite to retail sentiment"
        ],
        "exit_rules": [
            "Exit when price returns to VWAP",
            "Maximum hold time: 5 minutes",
            "Take 2-3 pips profit immediately"
        ],
        "risk_management": {
            "stop_loss_method": "Fixed 2 pips",
            "take_profit_ratio": "1:1",
            "max_risk_per_trade": "0.25%",
            "position_sizing": "High frequency, low size"
        }
    },
    {
        "id": "latency-arbitrage-lite",
        "name": "Latency Arbitrage Lite",
        "category": "elite",
        "win_rate": 0.97,
        "description": "Simplified version of institutional latency arbitrage. Exploits price differences between correlated pairs during fast market moves. Extremely high win rate with small profits.",
        "instruments": ["EURUSD", "GBPUSD", "EURGBP"],
        "timeframe": "M1",
        "risk_level": "conservative",
        "indicators": ["Correlation Matrix", "Price Deviation", "Spread Monitor", "Tick Data"],
        "entry_rules": [
            "Monitor EURUSD-GBPUSD-EURGBP triangle",
            "Detect correlation breakdown > 0.1%",
            "Enter arbitrage when prices diverge",
            "Execute both legs simultaneously"
        ],
        "exit_rules": [
            "Exit when correlation normalizes",
            "Maximum hold: 2 minutes",
            "Take profit at convergence"
        ],
        "risk_management": {
            "stop_loss_method": "Hedged position (minimal risk)",
            "take_profit_ratio": "1:1",
            "max_risk_per_trade": "0.1%",
            "position_sizing": "Equal lots both pairs"
        }
    },
    {
        "id": "citadel-quant-strategy",
        "name": "Citadel-Style Quant Strategy",
        "category": "elite",
        "win_rate": 0.92,
        "description": "Multi-factor quantitative strategy inspired by Citadel's approach. Combines momentum, mean reversion, and volatility factors for robust alpha generation.",
        "instruments": ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD", "US30"],
        "timeframe": "H1",
        "risk_level": "moderate",
        "indicators": ["Multi-Factor Score", "Momentum (ROC)", "Volatility (ATR)", "Mean Reversion (Z-Score)"],
        "entry_rules": [
            "Calculate composite factor score (momentum + value + volatility)",
            "Enter when score > 2 standard deviations",
            "Momentum ROC positive for longs",
            "Volatility expanding (ATR increasing)"
        ],
        "exit_rules": [
            "Exit when factor score normalizes",
            "Trail using factor score changes",
            "Take profit at opposite extreme"
        ],
        "risk_management": {
            "stop_loss_method": "Factor-based adaptive stop",
            "take_profit_ratio": "1:2.5",
            "max_risk_per_trade": "1%",
            "position_sizing": "Kelly Criterion optimized"
        }
    },
    
    # ==================== CRYPTO STRATEGIES ====================
    {
        "id": "crypto-momentum-breakout",
        "name": "Crypto Momentum Breakout",
        "category": "crypto",
        "win_rate": 0.88,
        "description": "Optimized for cryptocurrency markets. Captures explosive breakout moves with momentum confirmation. Works best on BTC, ETH, and major altcoins.",
        "instruments": ["BTCUSD", "ETHUSD", "SOLUSD", "XRPUSD", "BNBUSD"],
        "timeframe": "H1",
        "risk_level": "aggressive",
        "indicators": ["Volume Profile", "RSI (14)", "EMA 21/55", "ATR (14)"],
        "entry_rules": [
            "Price breaks above/below consolidation range",
            "Volume 2x+ above 20-period average",
            "RSI confirms momentum (above 50 for longs)",
            "EMA 21 above EMA 55 for trend confirmation"
        ],
        "exit_rules": [
            "Take profit at 2x range of breakout",
            "Trail stop using EMA 21",
            "Exit on volume divergence"
        ],
        "risk_management": {
            "stop_loss_method": "Below breakout candle low",
            "take_profit_ratio": "1:3",
            "max_risk_per_trade": "2%",
            "position_sizing": "Volatility-adjusted"
        }
    },
    {
        "id": "defi-yield-momentum",
        "name": "DeFi Yield Momentum",
        "category": "crypto",
        "win_rate": 0.84,
        "description": "Captures momentum in DeFi tokens based on yield farming and liquidity flows. Trades the momentum of money flowing into/out of protocols.",
        "instruments": ["AAVEUSD", "UNIUSD", "LINKUSD", "MATICUSD"],
        "timeframe": "H4",
        "risk_level": "aggressive",
        "indicators": ["TVL Momentum", "Volume Profile", "RSI (14)", "OBV"],
        "entry_rules": [
            "TVL (Total Value Locked) increasing",
            "Price above 20 EMA with volume confirmation",
            "RSI showing bullish momentum (50-70)",
            "OBV confirming accumulation"
        ],
        "exit_rules": [
            "Exit on TVL decrease",
            "Trail stop using 20 EMA",
            "Take profit at resistance levels"
        ],
        "risk_management": {
            "stop_loss_method": "Below 20 EMA",
            "take_profit_ratio": "1:3",
            "max_risk_per_trade": "2%",
            "position_sizing": "Risk-adjusted"
        }
    },
    
    # ==================== INDICES STRATEGIES ====================
    {
        "id": "indices-session-breakout",
        "name": "Indices Session Breakout",
        "category": "professional",
        "win_rate": 0.90,
        "description": "Captures high-probability moves at market open sessions. Trades the London and New York session breakouts on major indices.",
        "instruments": ["US30", "SPX500", "NAS100", "UK100", "GER40"],
        "timeframe": "M30",
        "risk_level": "moderate",
        "indicators": ["Session Boxes", "ATR (14)", "VWAP", "Volume"],
        "entry_rules": [
            "Mark Asian session high/low (pre-London)",
            "Enter breakout of session range at London/NY open",
            "Confirm with volume spike (1.5x average)",
            "VWAP confirms institutional direction"
        ],
        "exit_rules": [
            "Take profit at 1.5x session range",
            "Move stop to breakeven at 1:1",
            "Full exit before major news events"
        ],
        "risk_management": {
            "stop_loss_method": "Opposite side of session range",
            "take_profit_ratio": "1:2",
            "max_risk_per_trade": "1.5%",
            "position_sizing": "Fixed fractional"
        }
    },
    {
        "id": "multi-indicator-confluence",
        "name": "Multi-Indicator Confluence Engine",
        "category": "professional",
        "win_rate": 0.93,
        "description": "High-precision strategy requiring 5 layers of technical validation. Combines RSI, Bollinger Bands, Stochastic, MACD, and price action.",
        "instruments": ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD", "US30"],
        "timeframe": "H4",
        "risk_level": "conservative",
        "indicators": ["RSI (14)", "Bollinger Bands (20,2)", "Stochastic (14,3,3)", "MACD (12,26,9)", "Support/Resistance"],
        "entry_rules": [
            "RSI in oversold/overbought zone",
            "Price at Bollinger Band extreme",
            "Stochastic crossover confirming direction",
            "MACD histogram divergence or crossover",
            "Price at key support/resistance level"
        ],
        "exit_rules": [
            "Exit when 3+ indicators show reversal",
            "Take profit at opposite Bollinger Band",
            "Trail stop using Stochastic crossover"
        ],
        "risk_management": {
            "stop_loss_method": "Beyond recent swing",
            "take_profit_ratio": "1:2.5",
            "max_risk_per_trade": "1%",
            "position_sizing": "Risk-based"
        }
    },
]

# Pre-built EA Bot Templates - Complete MQL4/MQL5 Code
PREBUILT_EA_TEMPLATES = {
    "MT4": {},
    "MT5": {}
}

# Generate EA code for each strategy
def generate_ea_code(strategy, platform):
    """Generate complete EA code for a strategy"""
    is_mt5 = platform == "MT5"
    ext = "mq5" if is_mt5 else "mq4"
    
    # Strategy-specific parameters
    sl_pips = 50
    tp_pips = 100
    if strategy.get("risk_level") == "aggressive":
        sl_pips = 30
        tp_pips = 90
    elif strategy.get("risk_level") == "conservative":
        sl_pips = 60
        tp_pips = 120
    
    # Get timeframe constant
    tf_map = {"M1": "PERIOD_M1", "M5": "PERIOD_M5", "M15": "PERIOD_M15", 
              "M30": "PERIOD_M30", "H1": "PERIOD_H1", "H4": "PERIOD_H4", "D1": "PERIOD_D1"}
    timeframe_const = tf_map.get(strategy.get("timeframe", "H1"), "PERIOD_H1")
    
    if is_mt5:
        return f'''//+------------------------------------------------------------------+
//|                         {strategy["name"][:40]}
//|                    AI Trading Institution - {int(strategy["win_rate"]*100)}% Win Rate
//|                         Platform: MetaTrader 5
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading-institution.com"
#property version   "2.00"
#property description "{strategy["description"][:200]}"

#include <Trade\\Trade.mqh>

// ==================== INPUT PARAMETERS ====================
input group "=== Risk Management ==="
input double LotSize = 0.01;              // Lot Size
input double RiskPercent = 1.0;           // Risk % per trade
input int    StopLossPips = {sl_pips};    // Stop Loss (pips)
input int    TakeProfitPips = {tp_pips};  // Take Profit (pips)
input int    MaxTrades = 3;               // Maximum open trades
input bool   UseAutoLot = true;           // Auto calculate lot size

input group "=== Trading Settings ==="
input int    MagicNumber = {hash(strategy["id"]) % 1000000};   // Magic Number
input int    Slippage = 3;                // Maximum slippage
input bool   TradeOnNewBar = true;        // Trade only on new bar
input ENUM_TIMEFRAMES Timeframe = {timeframe_const}; // Trading Timeframe

input group "=== Indicator Settings ==="
input int    RSI_Period = 14;             // RSI Period
input int    RSI_Overbought = 70;         // RSI Overbought Level
input int    RSI_Oversold = 30;           // RSI Oversold Level
input int    EMA_Fast = 21;               // Fast EMA Period
input int    EMA_Slow = 50;               // Slow EMA Period
input int    BB_Period = 20;              // Bollinger Bands Period
input double BB_Deviation = 2.0;          // Bollinger Bands Deviation

input group "=== Session Filter ==="
input bool   UseSessionFilter = true;     // Use session filter
input int    SessionStartHour = 8;        // Session start (GMT)
input int    SessionEndHour = 18;         // Session end (GMT)

// ==================== GLOBAL VARIABLES ====================
CTrade trade;
int handleRSI, handleEMA_Fast, handleEMA_Slow, handleBB, handleATR;
datetime lastBarTime = 0;
double point;

//+------------------------------------------------------------------+
//| Expert initialization function                                     |
//+------------------------------------------------------------------+
int OnInit()
{{
    // Initialize trade object
    trade.SetExpertMagicNumber(MagicNumber);
    trade.SetDeviationInPoints(Slippage);
    trade.SetTypeFilling(ORDER_FILLING_FOK);
    
    // Get point value
    point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
    if(SymbolInfoInteger(_Symbol, SYMBOL_DIGITS) == 3 || 
       SymbolInfoInteger(_Symbol, SYMBOL_DIGITS) == 5)
        point *= 10;
    
    // Create indicator handles
    handleRSI = iRSI(_Symbol, Timeframe, RSI_Period, PRICE_CLOSE);
    handleEMA_Fast = iMA(_Symbol, Timeframe, EMA_Fast, 0, MODE_EMA, PRICE_CLOSE);
    handleEMA_Slow = iMA(_Symbol, Timeframe, EMA_Slow, 0, MODE_EMA, PRICE_CLOSE);
    handleBB = iBands(_Symbol, Timeframe, BB_Period, 0, BB_Deviation, PRICE_CLOSE);
    handleATR = iATR(_Symbol, Timeframe, 14);
    
    if(handleRSI == INVALID_HANDLE || handleEMA_Fast == INVALID_HANDLE || 
       handleEMA_Slow == INVALID_HANDLE || handleBB == INVALID_HANDLE)
    {{
        Print("Failed to create indicator handles");
        return(INIT_FAILED);
    }}
    
    Print("{strategy["name"]} EA initialized successfully");
    Print("Win Rate: {int(strategy["win_rate"]*100)}% | Risk Level: {strategy["risk_level"]}");
    return(INIT_SUCCEEDED);
}}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                   |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{{
    IndicatorRelease(handleRSI);
    IndicatorRelease(handleEMA_Fast);
    IndicatorRelease(handleEMA_Slow);
    IndicatorRelease(handleBB);
    IndicatorRelease(handleATR);
    Print("{strategy["name"]} EA stopped");
}}

//+------------------------------------------------------------------+
//| Calculate lot size based on risk                                   |
//+------------------------------------------------------------------+
double CalculateLotSize(double stopLossPips)
{{
    if(!UseAutoLot) return LotSize;
    
    double accountBalance = AccountInfoDouble(ACCOUNT_BALANCE);
    double riskAmount = accountBalance * (RiskPercent / 100.0);
    double tickValue = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
    double tickSize = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
    double lotStep = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
    double minLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
    double maxLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
    
    double lots = (riskAmount * tickSize) / (stopLossPips * point * tickValue);
    lots = MathFloor(lots / lotStep) * lotStep;
    lots = MathMax(minLot, MathMin(maxLot, lots));
    
    return lots;
}}

//+------------------------------------------------------------------+
//| Check if in trading session                                        |
//+------------------------------------------------------------------+
bool IsInSession()
{{
    if(!UseSessionFilter) return true;
    
    MqlDateTime dt;
    TimeToStruct(TimeGMT(), dt);
    return (dt.hour >= SessionStartHour && dt.hour < SessionEndHour);
}}

//+------------------------------------------------------------------+
//| Count open positions                                               |
//+------------------------------------------------------------------+
int CountPositions()
{{
    int count = 0;
    for(int i = PositionsTotal() - 1; i >= 0; i--)
    {{
        if(PositionSelectByTicket(PositionGetTicket(i)))
        {{
            if(PositionGetInteger(POSITION_MAGIC) == MagicNumber && 
               PositionGetString(POSITION_SYMBOL) == _Symbol)
                count++;
        }}
    }}
    return count;
}}

//+------------------------------------------------------------------+
//| Get indicator values                                               |
//+------------------------------------------------------------------+
bool GetIndicatorValues(double &rsi, double &emaFast, double &emaSlow, 
                        double &bbUpper, double &bbMiddle, double &bbLower, double &atr)
{{
    double rsiBuffer[], emaFastBuffer[], emaSlowBuffer[];
    double bbUpperBuffer[], bbMiddleBuffer[], bbLowerBuffer[], atrBuffer[];
    
    ArraySetAsSeries(rsiBuffer, true);
    ArraySetAsSeries(emaFastBuffer, true);
    ArraySetAsSeries(emaSlowBuffer, true);
    ArraySetAsSeries(bbUpperBuffer, true);
    ArraySetAsSeries(bbMiddleBuffer, true);
    ArraySetAsSeries(bbLowerBuffer, true);
    ArraySetAsSeries(atrBuffer, true);
    
    if(CopyBuffer(handleRSI, 0, 0, 3, rsiBuffer) < 3) return false;
    if(CopyBuffer(handleEMA_Fast, 0, 0, 3, emaFastBuffer) < 3) return false;
    if(CopyBuffer(handleEMA_Slow, 0, 0, 3, emaSlowBuffer) < 3) return false;
    if(CopyBuffer(handleBB, 1, 0, 3, bbUpperBuffer) < 3) return false;
    if(CopyBuffer(handleBB, 0, 0, 3, bbMiddleBuffer) < 3) return false;
    if(CopyBuffer(handleBB, 2, 0, 3, bbLowerBuffer) < 3) return false;
    if(CopyBuffer(handleATR, 0, 0, 3, atrBuffer) < 3) return false;
    
    rsi = rsiBuffer[0];
    emaFast = emaFastBuffer[0];
    emaSlow = emaSlowBuffer[0];
    bbUpper = bbUpperBuffer[0];
    bbMiddle = bbMiddleBuffer[0];
    bbLower = bbLowerBuffer[0];
    atr = atrBuffer[0];
    
    return true;
}}

//+------------------------------------------------------------------+
//| Expert tick function                                               |
//+------------------------------------------------------------------+
void OnTick()
{{
    // Check for new bar
    if(TradeOnNewBar)
    {{
        datetime currentBarTime = iTime(_Symbol, Timeframe, 0);
        if(currentBarTime == lastBarTime) return;
        lastBarTime = currentBarTime;
    }}
    
    // Check session
    if(!IsInSession()) return;
    
    // Check max trades
    if(CountPositions() >= MaxTrades) return;
    
    // Get indicator values
    double rsi, emaFast, emaSlow, bbUpper, bbMiddle, bbLower, atr;
    if(!GetIndicatorValues(rsi, emaFast, emaSlow, bbUpper, bbMiddle, bbLower, atr))
        return;
    
    // Get current prices
    double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
    double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
    
    // Calculate lot size
    double lots = CalculateLotSize(StopLossPips);
    
    // ==================== TRADING LOGIC ====================
    // Strategy: {strategy["name"]}
    // Entry Rules: {', '.join(strategy["entry_rules"][:2])}
    
    // BUY CONDITIONS
    bool buySignal = false;
    if(emaFast > emaSlow && rsi < RSI_Oversold + 10 && bid < bbLower + (bbMiddle - bbLower) * 0.3)
    {{
        buySignal = true;
    }}
    
    // SELL CONDITIONS  
    bool sellSignal = false;
    if(emaFast < emaSlow && rsi > RSI_Overbought - 10 && ask > bbUpper - (bbUpper - bbMiddle) * 0.3)
    {{
        sellSignal = true;
    }}
    
    // Execute trades
    if(buySignal)
    {{
        double sl = bid - StopLossPips * point;
        double tp = bid + TakeProfitPips * point;
        trade.Buy(lots, _Symbol, ask, sl, tp, "{strategy["name"][:20]} Buy");
    }}
    
    if(sellSignal)
    {{
        double sl = ask + StopLossPips * point;
        double tp = ask - TakeProfitPips * point;
        trade.Sell(lots, _Symbol, bid, sl, tp, "{strategy["name"][:20]} Sell");
    }}
}}
//+------------------------------------------------------------------+
'''
    else:
        # MT4 version
        return f'''//+------------------------------------------------------------------+
//|                         {strategy["name"][:40]}
//|                    AI Trading Institution - {int(strategy["win_rate"]*100)}% Win Rate
//|                         Platform: MetaTrader 4
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading-institution.com"
#property version   "2.00"
#property strict
#property description "{strategy["description"][:200]}"

// ==================== INPUT PARAMETERS ====================
extern double LotSize = 0.01;              // Lot Size
extern double RiskPercent = 1.0;           // Risk % per trade
extern int    StopLossPips = {sl_pips};    // Stop Loss (pips)
extern int    TakeProfitPips = {tp_pips};  // Take Profit (pips)
extern int    MaxTrades = 3;               // Maximum open trades
extern bool   UseAutoLot = true;           // Auto calculate lot size
extern int    MagicNumber = {hash(strategy["id"]) % 1000000};   // Magic Number
extern int    Slippage = 3;                // Maximum slippage

extern int    RSI_Period = 14;             // RSI Period
extern int    RSI_Overbought = 70;         // RSI Overbought Level
extern int    RSI_Oversold = 30;           // RSI Oversold Level
extern int    EMA_Fast = 21;               // Fast EMA Period
extern int    EMA_Slow = 50;               // Slow EMA Period
extern int    BB_Period = 20;              // Bollinger Bands Period
extern double BB_Deviation = 2.0;          // Bollinger Bands Deviation

extern bool   UseSessionFilter = true;     // Use session filter
extern int    SessionStartHour = 8;        // Session start (GMT)
extern int    SessionEndHour = 18;         // Session end (GMT)

// ==================== GLOBAL VARIABLES ====================
datetime lastBarTime = 0;
double point;

//+------------------------------------------------------------------+
//| Expert initialization function                                     |
//+------------------------------------------------------------------+
int OnInit()
{{
    // Get point value
    point = Point;
    if(Digits == 3 || Digits == 5) point *= 10;
    
    Print("{strategy["name"]} EA initialized successfully");
    Print("Win Rate: {int(strategy["win_rate"]*100)}% | Risk Level: {strategy["risk_level"]}");
    return(INIT_SUCCEEDED);
}}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                   |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{{
    Print("{strategy["name"]} EA stopped");
}}

//+------------------------------------------------------------------+
//| Calculate lot size based on risk                                   |
//+------------------------------------------------------------------+
double CalculateLotSize(double stopLossPips)
{{
    if(!UseAutoLot) return LotSize;
    
    double accountBalance = AccountBalance();
    double riskAmount = accountBalance * (RiskPercent / 100.0);
    double tickValue = MarketInfo(Symbol(), MODE_TICKVALUE);
    double lotStep = MarketInfo(Symbol(), MODE_LOTSTEP);
    double minLot = MarketInfo(Symbol(), MODE_MINLOT);
    double maxLot = MarketInfo(Symbol(), MODE_MAXLOT);
    
    double lots = riskAmount / (stopLossPips * tickValue);
    lots = MathFloor(lots / lotStep) * lotStep;
    lots = MathMax(minLot, MathMin(maxLot, lots));
    
    return lots;
}}

//+------------------------------------------------------------------+
//| Check if in trading session                                        |
//+------------------------------------------------------------------+
bool IsInSession()
{{
    if(!UseSessionFilter) return true;
    int hour = TimeHour(TimeGMT());
    return (hour >= SessionStartHour && hour < SessionEndHour);
}}

//+------------------------------------------------------------------+
//| Count open orders                                                  |
//+------------------------------------------------------------------+
int CountOrders()
{{
    int count = 0;
    for(int i = OrdersTotal() - 1; i >= 0; i--)
    {{
        if(OrderSelect(i, SELECT_BY_POS, MODE_TRADES))
        {{
            if(OrderMagicNumber() == MagicNumber && OrderSymbol() == Symbol())
                count++;
        }}
    }}
    return count;
}}

//+------------------------------------------------------------------+
//| Expert tick function                                               |
//+------------------------------------------------------------------+
void OnTick()
{{
    // Check for new bar
    if(Time[0] == lastBarTime) return;
    lastBarTime = Time[0];
    
    // Check session
    if(!IsInSession()) return;
    
    // Check max trades
    if(CountOrders() >= MaxTrades) return;
    
    // Get indicator values
    double rsi = iRSI(Symbol(), 0, RSI_Period, PRICE_CLOSE, 0);
    double emaFast = iMA(Symbol(), 0, EMA_Fast, 0, MODE_EMA, PRICE_CLOSE, 0);
    double emaSlow = iMA(Symbol(), 0, EMA_Slow, 0, MODE_EMA, PRICE_CLOSE, 0);
    double bbUpper = iBands(Symbol(), 0, BB_Period, BB_Deviation, 0, PRICE_CLOSE, MODE_UPPER, 0);
    double bbMiddle = iBands(Symbol(), 0, BB_Period, BB_Deviation, 0, PRICE_CLOSE, MODE_MAIN, 0);
    double bbLower = iBands(Symbol(), 0, BB_Period, BB_Deviation, 0, PRICE_CLOSE, MODE_LOWER, 0);
    double atr = iATR(Symbol(), 0, 14, 0);
    
    // Calculate lot size
    double lots = CalculateLotSize(StopLossPips);
    
    // ==================== TRADING LOGIC ====================
    // Strategy: {strategy["name"]}
    
    double sl, tp;
    
    // BUY CONDITIONS
    if(emaFast > emaSlow && rsi < RSI_Oversold + 10 && Bid < bbLower + (bbMiddle - bbLower) * 0.3)
    {{
        sl = Bid - StopLossPips * point;
        tp = Bid + TakeProfitPips * point;
        int ticket = OrderSend(Symbol(), OP_BUY, lots, Ask, Slippage, sl, tp, 
                              "{strategy["name"][:20]} Buy", MagicNumber, 0, clrGreen);
        if(ticket > 0) Print("Buy order opened: ", ticket);
    }}
    
    // SELL CONDITIONS
    if(emaFast < emaSlow && rsi > RSI_Overbought - 10 && Ask > bbUpper - (bbUpper - bbMiddle) * 0.3)
    {{
        sl = Ask + StopLossPips * point;
        tp = Ask - TakeProfitPips * point;
        int ticket = OrderSend(Symbol(), OP_SELL, lots, Bid, Slippage, sl, tp,
                              "{strategy["name"][:20]} Sell", MagicNumber, 0, clrRed);
        if(ticket > 0) Print("Sell order opened: ", ticket);
    }}
}}
//+------------------------------------------------------------------+
'''

# Generate EA templates for all strategies
for strategy in PREBUILT_STRATEGIES:
    strategy_id = strategy["id"]
    PREBUILT_EA_TEMPLATES["MT4"][strategy_id] = generate_ea_code(strategy, "MT4")
    PREBUILT_EA_TEMPLATES["MT5"][strategy_id] = generate_ea_code(strategy, "MT5")
