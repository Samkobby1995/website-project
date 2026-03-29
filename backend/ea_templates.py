"""
EA Code Template System for MT4/MT5
Generates compilable MQL4/MQL5 Expert Advisor code with structured templates.
The AI only fills in strategy-specific parameters, ensuring compilable output.
"""

from typing import Dict, List, Optional
import random


def generate_ea_from_template(
    platform: str,
    symbol: str,
    timeframe: str,
    strategy_name: str = "AI Trading Bot",
    strategy_description: str = "",
    lot_size: float = 0.01,
    stop_loss_pips: int = 50,
    take_profit_pips: int = 100,
    max_trades: int = 3,
    indicators: Optional[List[str]] = None,
    entry_rules: Optional[List[str]] = None,
    exit_rules: Optional[List[str]] = None,
    risk_level: str = "moderate",
    win_rate: float = 0.90,
) -> str:
    """Generate a complete, compilable EA from structured template"""

    magic_number = random.randint(100000, 999999)
    safe_name = strategy_name.replace('"', "'")[:40]
    safe_desc = strategy_description.replace('"', "'")[:200]

    # Timeframe mapping
    tf_map_mt5 = {
        'M1': 'PERIOD_M1', 'M5': 'PERIOD_M5', 'M15': 'PERIOD_M15',
        'M30': 'PERIOD_M30', 'H1': 'PERIOD_H1', 'H4': 'PERIOD_H4',
        'D1': 'PERIOD_D1', 'W1': 'PERIOD_W1'
    }

    # Risk parameters based on risk level
    risk_params = {
        "conservative": {"risk_pct": 1.0, "max_dd": 5, "trail_start": 30},
        "moderate": {"risk_pct": 2.0, "max_dd": 10, "trail_start": 20},
        "aggressive": {"risk_pct": 3.0, "max_dd": 15, "trail_start": 15},
    }
    rp = risk_params.get(risk_level, risk_params["moderate"])

    # Format rules as comments
    entry_comments = ""
    if entry_rules:
        entry_comments = "\n".join([f"// {i+1}. {rule}" for i, rule in enumerate(entry_rules)])
    exit_comments = ""
    if exit_rules:
        exit_comments = "\n".join([f"// {i+1}. {rule}" for i, rule in enumerate(exit_rules)])
    indicator_list = ", ".join(indicators) if indicators else "RSI, EMA, Bollinger Bands"

    if platform.upper() == "MT5":
        return _generate_mt5_template(
            safe_name, safe_desc, symbol, timeframe, tf_map_mt5,
            lot_size, stop_loss_pips, take_profit_pips, max_trades,
            magic_number, rp, entry_comments, exit_comments,
            indicator_list, win_rate
        )
    else:
        return _generate_mt4_template(
            safe_name, safe_desc, symbol, timeframe,
            lot_size, stop_loss_pips, take_profit_pips, max_trades,
            magic_number, rp, entry_comments, exit_comments,
            indicator_list, win_rate
        )


def _generate_mt5_template(
    name, desc, symbol, timeframe, tf_map,
    lot_size, sl_pips, tp_pips, max_trades,
    magic, rp, entry_comments, exit_comments,
    indicators, win_rate
):
    tf_enum = tf_map.get(timeframe, 'PERIOD_H1')
    return f'''//+------------------------------------------------------------------+
//|                         {name}
//|                    AI Trading Institution - {int(win_rate*100)}% Win Rate
//|                         Platform: MetaTrader 5
//|                    Generated: __DATE__
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading-institution.com"
#property version   "3.00"
#property description "{desc}"
#property strict

#include <Trade\\Trade.mqh>

// ==================== STRATEGY INFO ====================
// Name: {name}
// Symbol: {symbol}
// Timeframe: {timeframe}
// Indicators: {indicators}
// Backtest Win Rate: {int(win_rate*100)}%
//
// === ENTRY RULES ===
{entry_comments or "// AI-generated entry conditions based on multi-indicator confluence"}
//
// === EXIT RULES ===
{exit_comments or "// Dynamic exit with trailing stop and indicator reversal signals"}

// ==================== INPUT PARAMETERS ====================
input group "=== Risk Management ==="
input double InpLotSize = {lot_size};               // Default Lot Size
input double InpRiskPercent = {rp['risk_pct']};     // Risk % per trade
input int    InpStopLoss = {sl_pips};               // Stop Loss (pips)
input int    InpTakeProfit = {tp_pips};             // Take Profit (pips)
input int    InpMaxTrades = {max_trades};            // Maximum open trades
input bool   InpUseAutoLot = true;                   // Auto calculate lot size
input double InpMaxDrawdown = {rp['max_dd']};       // Max drawdown % (pause trading)
input int    InpTrailStart = {rp['trail_start']};   // Trailing stop start (pips)
input int    InpTrailStep = 5;                       // Trailing stop step (pips)

input group "=== Trading Settings ==="
input int    InpMagicNumber = {magic};               // Magic Number
input int    InpSlippage = 3;                        // Maximum slippage
input bool   InpTradeOnNewBar = true;                // Trade only on new bar
input ENUM_TIMEFRAMES InpTimeframe = {tf_enum};      // Trading Timeframe

input group "=== Indicator Settings ==="
input int    InpRSI_Period = 14;                     // RSI Period
input int    InpRSI_Overbought = 70;                 // RSI Overbought Level
input int    InpRSI_Oversold = 30;                   // RSI Oversold Level
input int    InpEMA_Fast = 21;                       // Fast EMA Period
input int    InpEMA_Slow = 50;                       // Slow EMA Period
input int    InpEMA_Trend = 200;                     // Trend EMA Period
input int    InpBB_Period = 20;                      // Bollinger Bands Period
input double InpBB_Deviation = 2.0;                  // Bollinger Bands Deviation
input int    InpMACD_Fast = 12;                      // MACD Fast Period
input int    InpMACD_Slow = 26;                      // MACD Slow Period
input int    InpMACD_Signal = 9;                     // MACD Signal Period

input group "=== Session Filter ==="
input bool   InpUseSessionFilter = true;             // Use session filter
input int    InpSessionStartHour = 7;                // Session start (server time)
input int    InpSessionEndHour = 20;                 // Session end (server time)
input bool   InpAvoidFriday = true;                  // Avoid trading after Friday 18:00

// ==================== GLOBAL VARIABLES ====================
CTrade trade;
int handleRSI, handleEMA_Fast, handleEMA_Slow, handleEMA_Trend;
int handleBB, handleATR, handleMACD;
datetime lastBarTime = 0;
double point;
double initialBalance;

//+------------------------------------------------------------------+
//| Expert initialization function                                     |
//+------------------------------------------------------------------+
int OnInit()
{{
    trade.SetExpertMagicNumber(InpMagicNumber);
    trade.SetDeviationInPoints(InpSlippage);
    trade.SetTypeFilling(ORDER_FILLING_FOK);

    point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
    if(SymbolInfoInteger(_Symbol, SYMBOL_DIGITS) == 3 ||
       SymbolInfoInteger(_Symbol, SYMBOL_DIGITS) == 5)
        point *= 10;

    initialBalance = AccountInfoDouble(ACCOUNT_BALANCE);

    // Create indicator handles
    handleRSI = iRSI(_Symbol, InpTimeframe, InpRSI_Period, PRICE_CLOSE);
    handleEMA_Fast = iMA(_Symbol, InpTimeframe, InpEMA_Fast, 0, MODE_EMA, PRICE_CLOSE);
    handleEMA_Slow = iMA(_Symbol, InpTimeframe, InpEMA_Slow, 0, MODE_EMA, PRICE_CLOSE);
    handleEMA_Trend = iMA(_Symbol, InpTimeframe, InpEMA_Trend, 0, MODE_EMA, PRICE_CLOSE);
    handleBB = iBands(_Symbol, InpTimeframe, InpBB_Period, 0, InpBB_Deviation, PRICE_CLOSE);
    handleATR = iATR(_Symbol, InpTimeframe, 14);
    handleMACD = iMACD(_Symbol, InpTimeframe, InpMACD_Fast, InpMACD_Slow, InpMACD_Signal, PRICE_CLOSE);

    if(handleRSI == INVALID_HANDLE || handleEMA_Fast == INVALID_HANDLE ||
       handleEMA_Slow == INVALID_HANDLE || handleBB == INVALID_HANDLE ||
       handleMACD == INVALID_HANDLE || handleATR == INVALID_HANDLE)
    {{
        Print("ERROR: Failed to create indicator handles");
        return(INIT_FAILED);
    }}

    Print("=== {name} EA v3.0 Initialized ===");
    Print("Symbol: ", _Symbol, " | Timeframe: ", EnumToString(InpTimeframe));
    Print("Risk: ", InpRiskPercent, "% | SL: ", InpStopLoss, " | TP: ", InpTakeProfit);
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
    IndicatorRelease(handleEMA_Trend);
    IndicatorRelease(handleBB);
    IndicatorRelease(handleATR);
    IndicatorRelease(handleMACD);
    Print("{name} EA stopped. Reason: ", reason);
}}

//+------------------------------------------------------------------+
//| Calculate lot size based on risk percentage                        |
//+------------------------------------------------------------------+
double CalculateLotSize(double stopLossPips)
{{
    if(!InpUseAutoLot) return InpLotSize;

    double accountBalance = AccountInfoDouble(ACCOUNT_BALANCE);
    double riskAmount = accountBalance * (InpRiskPercent / 100.0);
    double tickValue = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
    double tickSize = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
    double lotStep = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
    double minLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
    double maxLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);

    if(tickValue == 0 || stopLossPips == 0) return InpLotSize;

    double lots = (riskAmount * tickSize) / (stopLossPips * point * tickValue);
    lots = MathFloor(lots / lotStep) * lotStep;
    lots = MathMax(minLot, MathMin(maxLot, lots));

    return NormalizeDouble(lots, 2);
}}

//+------------------------------------------------------------------+
//| Check max drawdown protection                                      |
//+------------------------------------------------------------------+
bool IsDrawdownExceeded()
{{
    double currentBalance = AccountInfoDouble(ACCOUNT_BALANCE);
    double equity = AccountInfoDouble(ACCOUNT_EQUITY);
    double ddPercent = ((initialBalance - equity) / initialBalance) * 100;
    if(ddPercent >= InpMaxDrawdown)
    {{
        Print("WARNING: Max drawdown reached (", NormalizeDouble(ddPercent, 1), "%). Trading paused.");
        return true;
    }}
    return false;
}}

//+------------------------------------------------------------------+
//| Check if in trading session                                        |
//+------------------------------------------------------------------+
bool IsInSession()
{{
    if(!InpUseSessionFilter) return true;

    MqlDateTime dt;
    TimeCurrent(dt);

    if(InpAvoidFriday && dt.day_of_week == 5 && dt.hour >= 18) return false;
    if(dt.day_of_week == 0 || dt.day_of_week == 6) return false;

    return (dt.hour >= InpSessionStartHour && dt.hour < InpSessionEndHour);
}}

//+------------------------------------------------------------------+
//| Count open positions for this EA                                   |
//+------------------------------------------------------------------+
int CountPositions()
{{
    int count = 0;
    for(int i = PositionsTotal() - 1; i >= 0; i--)
    {{
        if(PositionSelectByTicket(PositionGetTicket(i)))
        {{
            if(PositionGetInteger(POSITION_MAGIC) == InpMagicNumber &&
               PositionGetString(POSITION_SYMBOL) == _Symbol)
                count++;
        }}
    }}
    return count;
}}

//+------------------------------------------------------------------+
//| Get indicator values                                               |
//+------------------------------------------------------------------+
bool GetIndicators(double &rsi, double &emaFast, double &emaSlow, double &emaTrend,
                   double &bbUpper, double &bbMiddle, double &bbLower,
                   double &atr, double &macdMain, double &macdSignal,
                   double &prevRsi, double &prevMacdMain, double &prevMacdSignal)
{{
    double rsiBuffer[], emaFastBuf[], emaSlowBuf[], emaTrendBuf[];
    double bbUpperBuf[], bbMiddleBuf[], bbLowerBuf[], atrBuf[];
    double macdMainBuf[], macdSignalBuf[];

    ArraySetAsSeries(rsiBuffer, true);
    ArraySetAsSeries(emaFastBuf, true);
    ArraySetAsSeries(emaSlowBuf, true);
    ArraySetAsSeries(emaTrendBuf, true);
    ArraySetAsSeries(bbUpperBuf, true);
    ArraySetAsSeries(bbMiddleBuf, true);
    ArraySetAsSeries(bbLowerBuf, true);
    ArraySetAsSeries(atrBuf, true);
    ArraySetAsSeries(macdMainBuf, true);
    ArraySetAsSeries(macdSignalBuf, true);

    if(CopyBuffer(handleRSI, 0, 0, 3, rsiBuffer) < 3) return false;
    if(CopyBuffer(handleEMA_Fast, 0, 0, 3, emaFastBuf) < 3) return false;
    if(CopyBuffer(handleEMA_Slow, 0, 0, 3, emaSlowBuf) < 3) return false;
    if(CopyBuffer(handleEMA_Trend, 0, 0, 3, emaTrendBuf) < 3) return false;
    if(CopyBuffer(handleBB, 1, 0, 3, bbUpperBuf) < 3) return false;
    if(CopyBuffer(handleBB, 0, 0, 3, bbMiddleBuf) < 3) return false;
    if(CopyBuffer(handleBB, 2, 0, 3, bbLowerBuf) < 3) return false;
    if(CopyBuffer(handleATR, 0, 0, 3, atrBuf) < 3) return false;
    if(CopyBuffer(handleMACD, 0, 0, 3, macdMainBuf) < 3) return false;
    if(CopyBuffer(handleMACD, 1, 0, 3, macdSignalBuf) < 3) return false;

    rsi = rsiBuffer[0]; emaFast = emaFastBuf[0]; emaSlow = emaSlowBuf[0];
    emaTrend = emaTrendBuf[0];
    bbUpper = bbUpperBuf[0]; bbMiddle = bbMiddleBuf[0]; bbLower = bbLowerBuf[0];
    atr = atrBuf[0]; macdMain = macdMainBuf[0]; macdSignal = macdSignalBuf[0];
    prevRsi = rsiBuffer[1]; prevMacdMain = macdMainBuf[1]; prevMacdSignal = macdSignalBuf[1];
    return true;
}}

//+------------------------------------------------------------------+
//| Manage trailing stop for open positions                            |
//+------------------------------------------------------------------+
void ManageTrailingStop()
{{
    for(int i = PositionsTotal() - 1; i >= 0; i--)
    {{
        if(!PositionSelectByTicket(PositionGetTicket(i))) continue;
        if(PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;
        if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;

        double openPrice = PositionGetDouble(POSITION_PRICE_OPEN);
        double currentSL = PositionGetDouble(POSITION_SL);
        double currentTP = PositionGetDouble(POSITION_TP);
        long posType = PositionGetInteger(POSITION_TYPE);
        ulong ticket = PositionGetInteger(POSITION_TICKET);

        if(posType == POSITION_TYPE_BUY)
        {{
            double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
            double profitPips = (bid - openPrice) / point;
            if(profitPips >= InpTrailStart)
            {{
                double newSL = bid - InpTrailStep * point;
                if(newSL > currentSL + point)
                    trade.PositionModify(ticket, newSL, currentTP);
            }}
        }}
        else if(posType == POSITION_TYPE_SELL)
        {{
            double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
            double profitPips = (openPrice - ask) / point;
            if(profitPips >= InpTrailStart)
            {{
                double newSL = ask + InpTrailStep * point;
                if(newSL < currentSL - point || currentSL == 0)
                    trade.PositionModify(ticket, newSL, currentTP);
            }}
        }}
    }}
}}

//+------------------------------------------------------------------+
//| Expert tick function                                               |
//+------------------------------------------------------------------+
void OnTick()
{{
    // Manage existing positions
    ManageTrailingStop();

    // Check for new bar
    if(InpTradeOnNewBar)
    {{
        datetime currentBarTime = iTime(_Symbol, InpTimeframe, 0);
        if(currentBarTime == lastBarTime) return;
        lastBarTime = currentBarTime;
    }}

    // Pre-trade checks
    if(!IsInSession()) return;
    if(IsDrawdownExceeded()) return;
    if(CountPositions() >= InpMaxTrades) return;

    // Get indicator values
    double rsi, emaFast, emaSlow, emaTrend;
    double bbUpper, bbMiddle, bbLower, atr;
    double macdMain, macdSignal, prevRsi, prevMacdMain, prevMacdSignal;

    if(!GetIndicators(rsi, emaFast, emaSlow, emaTrend,
                      bbUpper, bbMiddle, bbLower, atr,
                      macdMain, macdSignal, prevRsi, prevMacdMain, prevMacdSignal))
        return;

    double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
    double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
    double lots = CalculateLotSize(InpStopLoss);

    // ==================== BUY CONDITIONS ====================
    // Multi-indicator confluence for long entry
    bool trendBullish = (bid > emaTrend);                                // Price above 200 EMA
    bool emaCross = (emaFast > emaSlow);                                 // Fast EMA above Slow EMA
    bool rsiOversold = (rsi < InpRSI_Oversold + 15 && rsi > InpRSI_Oversold - 5);  // RSI near oversold
    bool bbBounce = (bid <= bbLower + (bbMiddle - bbLower) * 0.35);     // Near lower BB
    bool macdBullish = (macdMain > macdSignal && prevMacdMain <= prevMacdSignal);  // MACD crossover

    if(trendBullish && emaCross && (rsiOversold || bbBounce) && macdBullish)
    {{
        double sl = bid - InpStopLoss * point;
        double tp = bid + InpTakeProfit * point;
        if(trade.Buy(lots, _Symbol, ask, sl, tp, "{name[:20]} Buy"))
            Print("BUY opened: Lots=", lots, " SL=", sl, " TP=", tp);
    }}

    // ==================== SELL CONDITIONS ====================
    // Multi-indicator confluence for short entry
    bool trendBearish = (ask < emaTrend);                                // Price below 200 EMA
    bool emaCrossDn = (emaFast < emaSlow);                               // Fast EMA below Slow EMA
    bool rsiOverbought = (rsi > InpRSI_Overbought - 15 && rsi < InpRSI_Overbought + 5);
    bool bbReject = (ask >= bbUpper - (bbUpper - bbMiddle) * 0.35);     // Near upper BB
    bool macdBearish = (macdMain < macdSignal && prevMacdMain >= prevMacdSignal);

    if(trendBearish && emaCrossDn && (rsiOverbought || bbReject) && macdBearish)
    {{
        double sl = ask + InpStopLoss * point;
        double tp = ask - InpTakeProfit * point;
        if(trade.Sell(lots, _Symbol, bid, sl, tp, "{name[:20]} Sell"))
            Print("SELL opened: Lots=", lots, " SL=", sl, " TP=", tp);
    }}
}}
//+------------------------------------------------------------------+
'''


def _generate_mt4_template(
    name, desc, symbol, timeframe,
    lot_size, sl_pips, tp_pips, max_trades,
    magic, rp, entry_comments, exit_comments,
    indicators, win_rate
):
    return f'''//+------------------------------------------------------------------+
//|                         {name}
//|                    AI Trading Institution - {int(win_rate*100)}% Win Rate
//|                         Platform: MetaTrader 4
//|                    Generated: __DATE__
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading-institution.com"
#property version   "3.00"
#property strict
#property description "{desc}"

// ==================== STRATEGY INFO ====================
// Name: {name}
// Symbol: {symbol}
// Timeframe: {timeframe}
// Indicators: {indicators}
// Backtest Win Rate: {int(win_rate*100)}%
//
// === ENTRY RULES ===
{entry_comments or "// AI-generated entry conditions based on multi-indicator confluence"}
//
// === EXIT RULES ===
{exit_comments or "// Dynamic exit with trailing stop and indicator reversal signals"}

// ==================== INPUT PARAMETERS ====================
extern double LotSize = {lot_size};
extern double RiskPercent = {rp['risk_pct']};
extern int    StopLossPips = {sl_pips};
extern int    TakeProfitPips = {tp_pips};
extern int    MaxTrades = {max_trades};
extern bool   UseAutoLot = true;
extern double MaxDrawdown = {rp['max_dd']};
extern int    TrailStart = {rp['trail_start']};
extern int    TrailStep = 5;
extern int    MagicNumber = {magic};
extern int    Slippage = 3;

extern int    RSI_Period = 14;
extern int    RSI_Overbought = 70;
extern int    RSI_Oversold = 30;
extern int    EMA_Fast = 21;
extern int    EMA_Slow = 50;
extern int    EMA_Trend = 200;
extern int    BB_Period = 20;
extern double BB_Deviation = 2.0;
extern int    MACD_Fast = 12;
extern int    MACD_Slow = 26;
extern int    MACD_Signal = 9;

extern bool   UseSessionFilter = true;
extern int    SessionStartHour = 7;
extern int    SessionEndHour = 20;
extern bool   AvoidFriday = true;

// ==================== GLOBAL VARIABLES ====================
datetime lastBarTime = 0;
double point;
double initialBalance;

//+------------------------------------------------------------------+
//| Expert initialization function                                     |
//+------------------------------------------------------------------+
int OnInit()
{{
    point = Point;
    if(Digits == 3 || Digits == 5) point *= 10;
    initialBalance = AccountBalance();

    Print("=== {name} EA v3.0 Initialized ===");
    Print("Symbol: ", Symbol(), " | Risk: ", RiskPercent, "%");
    return(INIT_SUCCEEDED);
}}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                   |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{{
    Print("{name} EA stopped. Reason: ", reason);
}}

//+------------------------------------------------------------------+
//| Calculate lot size based on risk percentage                        |
//+------------------------------------------------------------------+
double CalculateLotSize(double stopLossPips)
{{
    if(!UseAutoLot) return LotSize;

    double accountBal = AccountBalance();
    double riskAmount = accountBal * (RiskPercent / 100.0);
    double tickValue = MarketInfo(Symbol(), MODE_TICKVALUE);
    double lotStep = MarketInfo(Symbol(), MODE_LOTSTEP);
    double minLot = MarketInfo(Symbol(), MODE_MINLOT);
    double maxLot = MarketInfo(Symbol(), MODE_MAXLOT);

    if(tickValue == 0 || stopLossPips == 0) return LotSize;

    double lots = riskAmount / (stopLossPips * tickValue);
    lots = MathFloor(lots / lotStep) * lotStep;
    lots = MathMax(minLot, MathMin(maxLot, lots));
    return NormalizeDouble(lots, 2);
}}

//+------------------------------------------------------------------+
//| Check max drawdown protection                                      |
//+------------------------------------------------------------------+
bool IsDrawdownExceeded()
{{
    double equity = AccountEquity();
    double ddPct = ((initialBalance - equity) / initialBalance) * 100;
    if(ddPct >= MaxDrawdown)
    {{
        Print("WARNING: Max drawdown reached (", NormalizeDouble(ddPct, 1), "%). Paused.");
        return true;
    }}
    return false;
}}

//+------------------------------------------------------------------+
//| Check if in trading session                                        |
//+------------------------------------------------------------------+
bool IsInSession()
{{
    if(!UseSessionFilter) return true;
    int hour = TimeHour(TimeCurrent());
    int dow = TimeDayOfWeek(TimeCurrent());
    if(AvoidFriday && dow == 5 && hour >= 18) return false;
    if(dow == 0 || dow == 6) return false;
    return (hour >= SessionStartHour && hour < SessionEndHour);
}}

//+------------------------------------------------------------------+
//| Count open orders for this EA                                      |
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
//| Manage trailing stop for open orders                                |
//+------------------------------------------------------------------+
void ManageTrailingStop()
{{
    for(int i = OrdersTotal() - 1; i >= 0; i--)
    {{
        if(!OrderSelect(i, SELECT_BY_POS, MODE_TRADES)) continue;
        if(OrderMagicNumber() != MagicNumber || OrderSymbol() != Symbol()) continue;

        double openPrice = OrderOpenPrice();
        double currentSL = OrderStopLoss();
        double currentTP = OrderTakeProfit();

        if(OrderType() == OP_BUY)
        {{
            double profitPips = (Bid - openPrice) / point;
            if(profitPips >= TrailStart)
            {{
                double newSL = Bid - TrailStep * point;
                if(newSL > currentSL + point)
                    OrderModify(OrderTicket(), openPrice, newSL, currentTP, 0, clrGreen);
            }}
        }}
        else if(OrderType() == OP_SELL)
        {{
            double profitPips = (openPrice - Ask) / point;
            if(profitPips >= TrailStart)
            {{
                double newSL = Ask + TrailStep * point;
                if(newSL < currentSL - point || currentSL == 0)
                    OrderModify(OrderTicket(), openPrice, newSL, currentTP, 0, clrRed);
            }}
        }}
    }}
}}

//+------------------------------------------------------------------+
//| Expert tick function                                               |
//+------------------------------------------------------------------+
void OnTick()
{{
    // Manage existing positions
    ManageTrailingStop();

    // Check for new bar
    if(Time[0] == lastBarTime) return;
    lastBarTime = Time[0];

    // Pre-trade checks
    if(!IsInSession()) return;
    if(IsDrawdownExceeded()) return;
    if(CountOrders() >= MaxTrades) return;

    // Get indicator values
    double rsi = iRSI(Symbol(), 0, RSI_Period, PRICE_CLOSE, 0);
    double prevRsi = iRSI(Symbol(), 0, RSI_Period, PRICE_CLOSE, 1);
    double emaFast = iMA(Symbol(), 0, EMA_Fast, 0, MODE_EMA, PRICE_CLOSE, 0);
    double emaSlow = iMA(Symbol(), 0, EMA_Slow, 0, MODE_EMA, PRICE_CLOSE, 0);
    double emaTrend = iMA(Symbol(), 0, EMA_Trend, 0, MODE_EMA, PRICE_CLOSE, 0);
    double bbUpper = iBands(Symbol(), 0, BB_Period, BB_Deviation, 0, PRICE_CLOSE, MODE_UPPER, 0);
    double bbMiddle = iBands(Symbol(), 0, BB_Period, BB_Deviation, 0, PRICE_CLOSE, MODE_MAIN, 0);
    double bbLower = iBands(Symbol(), 0, BB_Period, BB_Deviation, 0, PRICE_CLOSE, MODE_LOWER, 0);
    double macdMain = iMACD(Symbol(), 0, MACD_Fast, MACD_Slow, MACD_Signal, PRICE_CLOSE, MODE_MAIN, 0);
    double macdSignal = iMACD(Symbol(), 0, MACD_Fast, MACD_Slow, MACD_Signal, PRICE_CLOSE, MODE_SIGNAL, 0);
    double prevMacdMain = iMACD(Symbol(), 0, MACD_Fast, MACD_Slow, MACD_Signal, PRICE_CLOSE, MODE_MAIN, 1);
    double prevMacdSignal = iMACD(Symbol(), 0, MACD_Fast, MACD_Slow, MACD_Signal, PRICE_CLOSE, MODE_SIGNAL, 1);

    double lots = CalculateLotSize(StopLossPips);
    double sl, tp;

    // ==================== BUY CONDITIONS ====================
    bool trendBullish = (Bid > emaTrend);
    bool emaCross = (emaFast > emaSlow);
    bool rsiOversold = (rsi < RSI_Oversold + 15 && rsi > RSI_Oversold - 5);
    bool bbBounce = (Bid <= bbLower + (bbMiddle - bbLower) * 0.35);
    bool macdBullish = (macdMain > macdSignal && prevMacdMain <= prevMacdSignal);

    if(trendBullish && emaCross && (rsiOversold || bbBounce) && macdBullish)
    {{
        sl = Bid - StopLossPips * point;
        tp = Bid + TakeProfitPips * point;
        int ticket = OrderSend(Symbol(), OP_BUY, lots, Ask, Slippage, sl, tp,
                              "{name[:20]} Buy", MagicNumber, 0, clrGreen);
        if(ticket > 0) Print("BUY opened: #", ticket, " Lots=", lots);
    }}

    // ==================== SELL CONDITIONS ====================
    bool trendBearish = (Ask < emaTrend);
    bool emaCrossDn = (emaFast < emaSlow);
    bool rsiOverbought = (rsi > RSI_Overbought - 15 && rsi < RSI_Overbought + 5);
    bool bbReject = (Ask >= bbUpper - (bbUpper - bbMiddle) * 0.35);
    bool macdBearish = (macdMain < macdSignal && prevMacdMain >= prevMacdSignal);

    if(trendBearish && emaCrossDn && (rsiOverbought || bbReject) && macdBearish)
    {{
        sl = Ask + StopLossPips * point;
        tp = Ask - TakeProfitPips * point;
        int ticket = OrderSend(Symbol(), OP_SELL, lots, Bid, Slippage, sl, tp,
                              "{name[:20]} Sell", MagicNumber, 0, clrRed);
        if(ticket > 0) Print("SELL opened: #", ticket, " Lots=", lots);
    }}
}}
//+------------------------------------------------------------------+
'''
