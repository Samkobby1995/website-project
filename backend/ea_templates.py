"""
EA Code Template System for MT4/MT5
Generates compilable MQL4/MQL5 Expert Advisor code with PRACTICAL trading logic.
These EAs are designed to ACTUALLY take trades with realistic entry conditions.
"""

from typing import Optional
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
    risk_level: str = "moderate",
) -> str:
    """Generate a complete, compilable EA from structured template"""

    magic_number = random.randint(100000, 999999)
    safe_name = strategy_name.replace('"', "'")[:40]
    safe_desc = strategy_description.replace('"', "'")[:200]

    # Risk parameters based on risk level
    risk_params = {
        "conservative": {"risk_pct": 1.0, "max_dd": 5, "trail_start": 30},
        "moderate": {"risk_pct": 2.0, "max_dd": 10, "trail_start": 20},
        "aggressive": {"risk_pct": 3.0, "max_dd": 15, "trail_start": 15},
    }
    rp = risk_params.get(risk_level, risk_params["moderate"])

    if platform.upper() == "MT5":
        return _generate_mt5_template(
            safe_name, safe_desc, symbol, timeframe,
            lot_size, stop_loss_pips, take_profit_pips, max_trades,
            magic_number, rp
        )
    else:
        return _generate_mt4_template(
            safe_name, safe_desc, symbol, timeframe,
            lot_size, stop_loss_pips, take_profit_pips, max_trades,
            magic_number, rp
        )


def _generate_mt5_template(
    name, desc, symbol, timeframe,
    lot_size, sl_pips, tp_pips, max_trades,
    magic, rp
):
    tf_map = {
        'M1': 'PERIOD_M1', 'M5': 'PERIOD_M5', 'M15': 'PERIOD_M15',
        'M30': 'PERIOD_M30', 'H1': 'PERIOD_H1', 'H4': 'PERIOD_H4',
        'D1': 'PERIOD_D1', 'W1': 'PERIOD_W1'
    }
    tf_enum = tf_map.get(timeframe, 'PERIOD_H1')

    return f'''//+------------------------------------------------------------------+
//|                         {name}
//|                    AI Trading Institution
//|                         Platform: MetaTrader 5
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading-institution.com"
#property version   "4.00"
#property description "{desc}"
#property strict

#include <Trade\\Trade.mqh>

// ==================== INPUT PARAMETERS ====================
input group "=== Risk Management ==="
input double InpLotSize       = {lot_size};             // Lot Size
input double InpRiskPercent   = {rp['risk_pct']};       // Risk % per trade
input int    InpStopLoss      = {sl_pips};              // Stop Loss (pips)
input int    InpTakeProfit    = {tp_pips};              // Take Profit (pips)
input int    InpMaxTrades     = {max_trades};            // Max simultaneous trades
input bool   InpUseAutoLot    = false;                   // Use auto lot sizing
input int    InpTrailStart    = {rp['trail_start']};    // Trailing stop activation (pips)
input int    InpTrailStep     = 10;                      // Trailing stop step (pips)

input group "=== Strategy Settings ==="
input int    InpMagicNumber   = {magic};                 // Magic Number (unique ID)
input int    InpSlippage      = 10;                      // Max slippage (points)
input ENUM_TIMEFRAMES InpTimeframe = {tf_enum};          // Timeframe

input group "=== Indicator Settings ==="
input int    InpEMA_Fast      = 10;                      // Fast EMA Period
input int    InpEMA_Slow      = 30;                      // Slow EMA Period
input int    InpRSI_Period    = 14;                      // RSI Period
input int    InpRSI_BuyLevel  = 40;                      // RSI Buy below this level
input int    InpRSI_SellLevel = 60;                      // RSI Sell above this level

// ==================== GLOBAL VARIABLES ====================
CTrade         trade;
int            handleEmaFast, handleEmaSlow, handleRSI;
datetime       lastBarTime;
double         pipValue;
int            pipDigits;

//+------------------------------------------------------------------+
//| Expert initialization function                                     |
//+------------------------------------------------------------------+
int OnInit()
{{
   // Detect pip value for this symbol
   int digits = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);
   if(digits == 3 || digits == 5)
   {{
      pipValue  = SymbolInfoDouble(_Symbol, SYMBOL_POINT) * 10;
      pipDigits = digits - 1;
   }}
   else
   {{
      pipValue  = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
      pipDigits = digits;
   }}

   // Setup trade object
   trade.SetExpertMagicNumber(InpMagicNumber);
   trade.SetDeviationInPoints(InpSlippage);

   // Auto-detect filling mode
   long fillType = SymbolInfoInteger(_Symbol, SYMBOL_FILLING_MODE);
   if((fillType & SYMBOL_FILLING_IOC) == SYMBOL_FILLING_IOC)
      trade.SetTypeFilling(ORDER_FILLING_IOC);
   else if((fillType & SYMBOL_FILLING_FOK) == SYMBOL_FILLING_FOK)
      trade.SetTypeFilling(ORDER_FILLING_FOK);
   else
      trade.SetTypeFilling(ORDER_FILLING_RETURN);

   // Create indicator handles
   handleEmaFast = iMA(_Symbol, InpTimeframe, InpEMA_Fast, 0, MODE_EMA, PRICE_CLOSE);
   handleEmaSlow = iMA(_Symbol, InpTimeframe, InpEMA_Slow, 0, MODE_EMA, PRICE_CLOSE);
   handleRSI     = iRSI(_Symbol, InpTimeframe, InpRSI_Period, PRICE_CLOSE);

   if(handleEmaFast == INVALID_HANDLE || handleEmaSlow == INVALID_HANDLE || handleRSI == INVALID_HANDLE)
   {{
      Print("ERROR: Failed to create indicator handles!");
      return INIT_FAILED;
   }}

   lastBarTime = 0;
   Print("=== ", "{name}", " v4.0 Started ===");
   Print("Symbol: ", _Symbol, " | TF: ", EnumToString(InpTimeframe));
   Print("SL: ", InpStopLoss, " pips | TP: ", InpTakeProfit, " pips");
   Print("Pip value: ", pipValue, " | Digits: ", digits);
   return INIT_SUCCEEDED;
}}

//+------------------------------------------------------------------+
//| Expert deinitialization                                            |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{{
   if(handleEmaFast != INVALID_HANDLE) IndicatorRelease(handleEmaFast);
   if(handleEmaSlow != INVALID_HANDLE) IndicatorRelease(handleEmaSlow);
   if(handleRSI     != INVALID_HANDLE) IndicatorRelease(handleRSI);
   Print("{name} stopped. Reason: ", reason);
}}

//+------------------------------------------------------------------+
//| Calculate lot size                                                 |
//+------------------------------------------------------------------+
double CalcLots()
{{
   if(!InpUseAutoLot)
      return InpLotSize;

   double balance    = AccountInfoDouble(ACCOUNT_BALANCE);
   double riskMoney  = balance * InpRiskPercent / 100.0;
   double tickVal    = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
   double tickSize   = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   double lotStep    = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   double minLot     = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maxLot     = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);

   if(tickVal <= 0 || InpStopLoss <= 0)
      return InpLotSize;

   double slPoints   = InpStopLoss * pipValue / SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   double lots       = riskMoney / (slPoints * tickVal / tickSize);
   lots = MathFloor(lots / lotStep) * lotStep;
   lots = MathMax(minLot, MathMin(maxLot, lots));
   return NormalizeDouble(lots, 2);
}}

//+------------------------------------------------------------------+
//| Count positions for this EA                                        |
//+------------------------------------------------------------------+
int CountMyPositions()
{{
   int count = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {{
      ulong ticket = PositionGetTicket(i);
      if(ticket > 0 && PositionSelectByTicket(ticket))
      {{
         if(PositionGetInteger(POSITION_MAGIC) == InpMagicNumber &&
            PositionGetString(POSITION_SYMBOL) == _Symbol)
            count++;
      }}
   }}
   return count;
}}

//+------------------------------------------------------------------+
//| Trailing stop management                                           |
//+------------------------------------------------------------------+
void ManageTrailing()
{{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {{
      ulong ticket = PositionGetTicket(i);
      if(ticket <= 0 || !PositionSelectByTicket(ticket)) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;

      double openPx = PositionGetDouble(POSITION_PRICE_OPEN);
      double curSL  = PositionGetDouble(POSITION_SL);
      double curTP  = PositionGetDouble(POSITION_TP);
      long   type   = PositionGetInteger(POSITION_TYPE);

      if(type == POSITION_TYPE_BUY)
      {{
         double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
         double profitPips = (bid - openPx) / pipValue;
         if(profitPips >= InpTrailStart)
         {{
            double newSL = NormalizeDouble(bid - InpTrailStep * pipValue, pipDigits);
            if(newSL > curSL + pipValue)
               trade.PositionModify(ticket, newSL, curTP);
         }}
      }}
      else if(type == POSITION_TYPE_SELL)
      {{
         double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
         double profitPips = (openPx - ask) / pipValue;
         if(profitPips >= InpTrailStart)
         {{
            double newSL = NormalizeDouble(ask + InpTrailStep * pipValue, pipDigits);
            if(newSL < curSL - pipValue || curSL == 0)
               trade.PositionModify(ticket, newSL, curTP);
         }}
      }}
   }}
}}

//+------------------------------------------------------------------+
//| Expert tick function                                               |
//+------------------------------------------------------------------+
void OnTick()
{{
   // Manage trailing stops on every tick
   ManageTrailing();

   // Only check signals on new bar
   datetime curBarTime = iTime(_Symbol, InpTimeframe, 0);
   if(curBarTime == lastBarTime) return;
   lastBarTime = curBarTime;

   // Check max positions
   if(CountMyPositions() >= InpMaxTrades) return;

   // Read indicators (bar index 1 = last closed bar, 2 = bar before)
   double emaFast[3], emaSlow[3], rsi[3];
   ArraySetAsSeries(emaFast, true);
   ArraySetAsSeries(emaSlow, true);
   ArraySetAsSeries(rsi, true);

   if(CopyBuffer(handleEmaFast, 0, 0, 3, emaFast) < 3) return;
   if(CopyBuffer(handleEmaSlow, 0, 0, 3, emaSlow) < 3) return;
   if(CopyBuffer(handleRSI,     0, 0, 3, rsi)     < 3) return;

   // Use bar 1 (last closed bar) for signals
   bool emaGoldenCross = (emaFast[1] > emaSlow[1] && emaFast[2] <= emaSlow[2]);
   bool emaDeathCross  = (emaFast[1] < emaSlow[1] && emaFast[2] >= emaSlow[2]);
   bool emaBullish     = (emaFast[1] > emaSlow[1]);
   bool emaBearish     = (emaFast[1] < emaSlow[1]);
   bool rsiBuy         = (rsi[1] < InpRSI_BuyLevel);
   bool rsiSell        = (rsi[1] > InpRSI_SellLevel);

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double lots = CalcLots();

   // ==================== BUY SIGNAL ====================
   // EMA crossover OR (EMA bullish + RSI confirmation)
   if(emaGoldenCross || (emaBullish && rsiBuy))
   {{
      double sl = NormalizeDouble(ask - InpStopLoss * pipValue, pipDigits);
      double tp = NormalizeDouble(ask + InpTakeProfit * pipValue, pipDigits);

      if(!trade.Buy(lots, _Symbol, ask, sl, tp, "{name} Buy"))
         Print("BUY FAILED: ", trade.ResultRetcodeDescription(), " | Code: ", trade.ResultRetcode());
      else
         Print("BUY opened @ ", ask, " SL=", sl, " TP=", tp, " Lots=", lots);
   }}

   // ==================== SELL SIGNAL ====================
   // EMA crossover OR (EMA bearish + RSI confirmation)
   if(emaDeathCross || (emaBearish && rsiSell))
   {{
      double sl = NormalizeDouble(bid + InpStopLoss * pipValue, pipDigits);
      double tp = NormalizeDouble(bid - InpTakeProfit * pipValue, pipDigits);

      if(!trade.Sell(lots, _Symbol, bid, sl, tp, "{name} Sell"))
         Print("SELL FAILED: ", trade.ResultRetcodeDescription(), " | Code: ", trade.ResultRetcode());
      else
         Print("SELL opened @ ", bid, " SL=", sl, " TP=", tp, " Lots=", lots);
   }}
}}
//+------------------------------------------------------------------+
'''


def _generate_mt4_template(
    name, desc, symbol, timeframe,
    lot_size, sl_pips, tp_pips, max_trades,
    magic, rp
):
    return f'''//+------------------------------------------------------------------+
//|                         {name}
//|                    AI Trading Institution
//|                         Platform: MetaTrader 4
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading-institution.com"
#property version   "4.00"
#property strict
#property description "{desc}"

// ==================== INPUT PARAMETERS ====================
extern double LotSize       = {lot_size};
extern double RiskPercent   = {rp['risk_pct']};
extern int    StopLossPips  = {sl_pips};
extern int    TakeProfitPips= {tp_pips};
extern int    MaxTrades     = {max_trades};
extern bool   UseAutoLot    = false;
extern int    TrailStart    = {rp['trail_start']};
extern int    TrailStep     = 10;
extern int    MagicNumber   = {magic};
extern int    Slippage      = 10;

extern int    EMA_Fast      = 10;
extern int    EMA_Slow      = 30;
extern int    RSI_Period    = 14;
extern int    RSI_BuyLevel  = 40;
extern int    RSI_SellLevel = 60;

// ==================== GLOBAL VARIABLES ====================
datetime lastBarTime;
double   pipVal;

//+------------------------------------------------------------------+
//| Expert initialization function                                     |
//+------------------------------------------------------------------+
int OnInit()
{{
   if(Digits == 3 || Digits == 5)
      pipVal = Point * 10;
   else
      pipVal = Point;

   lastBarTime = 0;
   Print("=== {name} v4.0 Started ===");
   Print("Symbol: ", Symbol(), " | SL: ", StopLossPips, " | TP: ", TakeProfitPips);
   Print("Pip value: ", pipVal, " | Digits: ", Digits);
   return INIT_SUCCEEDED;
}}

//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{{
   Print("{name} stopped. Reason: ", reason);
}}

//+------------------------------------------------------------------+
//| Calculate lot size                                                 |
//+------------------------------------------------------------------+
double CalcLots()
{{
   if(!UseAutoLot) return LotSize;

   double bal      = AccountBalance();
   double risk     = bal * RiskPercent / 100.0;
   double tickVal  = MarketInfo(Symbol(), MODE_TICKVALUE);
   double lotStep  = MarketInfo(Symbol(), MODE_LOTSTEP);
   double minLot   = MarketInfo(Symbol(), MODE_MINLOT);
   double maxLot   = MarketInfo(Symbol(), MODE_MAXLOT);

   if(tickVal <= 0 || StopLossPips <= 0) return LotSize;

   double lots = risk / (StopLossPips * tickVal);
   lots = MathFloor(lots / lotStep) * lotStep;
   lots = MathMax(minLot, MathMin(maxLot, lots));
   return NormalizeDouble(lots, 2);
}}

//+------------------------------------------------------------------+
//| Count open orders for this EA                                      |
//+------------------------------------------------------------------+
int CountMyOrders()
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
//| Trailing stop management                                           |
//+------------------------------------------------------------------+
void ManageTrailing()
{{
   for(int i = OrdersTotal() - 1; i >= 0; i--)
   {{
      if(!OrderSelect(i, SELECT_BY_POS, MODE_TRADES)) continue;
      if(OrderMagicNumber() != MagicNumber || OrderSymbol() != Symbol()) continue;

      double openPx = OrderOpenPrice();
      double curSL  = OrderStopLoss();
      double curTP  = OrderTakeProfit();

      if(OrderType() == OP_BUY)
      {{
         double profitPips = (Bid - openPx) / pipVal;
         if(profitPips >= TrailStart)
         {{
            double newSL = NormalizeDouble(Bid - TrailStep * pipVal, Digits);
            if(newSL > curSL + pipVal)
               OrderModify(OrderTicket(), openPx, newSL, curTP, 0, clrGreen);
         }}
      }}
      else if(OrderType() == OP_SELL)
      {{
         double profitPips = (openPx - Ask) / pipVal;
         if(profitPips >= TrailStart)
         {{
            double newSL = NormalizeDouble(Ask + TrailStep * pipVal, Digits);
            if(newSL < curSL - pipVal || curSL == 0)
               OrderModify(OrderTicket(), openPx, newSL, curTP, 0, clrRed);
         }}
      }}
   }}
}}

//+------------------------------------------------------------------+
//| Expert tick function                                               |
//+------------------------------------------------------------------+
void OnTick()
{{
   // Manage trailing stops every tick
   ManageTrailing();

   // Only check signals on new bar
   if(Time[0] == lastBarTime) return;
   lastBarTime = Time[0];

   // Check max orders
   if(CountMyOrders() >= MaxTrades) return;

   // Read indicators on last closed bar (shift 1) and bar before (shift 2)
   double emaFast1 = iMA(Symbol(), 0, EMA_Fast, 0, MODE_EMA, PRICE_CLOSE, 1);
   double emaSlow1 = iMA(Symbol(), 0, EMA_Slow, 0, MODE_EMA, PRICE_CLOSE, 1);
   double emaFast2 = iMA(Symbol(), 0, EMA_Fast, 0, MODE_EMA, PRICE_CLOSE, 2);
   double emaSlow2 = iMA(Symbol(), 0, EMA_Slow, 0, MODE_EMA, PRICE_CLOSE, 2);
   double rsiVal   = iRSI(Symbol(), 0, RSI_Period, PRICE_CLOSE, 1);

   bool emaGoldenCross = (emaFast1 > emaSlow1 && emaFast2 <= emaSlow2);
   bool emaDeathCross  = (emaFast1 < emaSlow1 && emaFast2 >= emaSlow2);
   bool emaBullish     = (emaFast1 > emaSlow1);
   bool emaBearish     = (emaFast1 < emaSlow1);
   bool rsiBuy         = (rsiVal < RSI_BuyLevel);
   bool rsiSell        = (rsiVal > RSI_SellLevel);

   double lots = CalcLots();

   // ==================== BUY SIGNAL ====================
   if(emaGoldenCross || (emaBullish && rsiBuy))
   {{
      double sl = NormalizeDouble(Ask - StopLossPips * pipVal, Digits);
      double tp = NormalizeDouble(Ask + TakeProfitPips * pipVal, Digits);
      int ticket = OrderSend(Symbol(), OP_BUY, lots, Ask, Slippage, sl, tp,
                            "{name} Buy", MagicNumber, 0, clrGreen);
      if(ticket > 0)
         Print("BUY opened #", ticket, " @ ", Ask, " SL=", sl, " TP=", tp);
      else
         Print("BUY FAILED: Error ", GetLastError());
   }}

   // ==================== SELL SIGNAL ====================
   if(emaDeathCross || (emaBearish && rsiSell))
   {{
      double sl = NormalizeDouble(Bid + StopLossPips * pipVal, Digits);
      double tp = NormalizeDouble(Bid - TakeProfitPips * pipVal, Digits);
      int ticket = OrderSend(Symbol(), OP_SELL, lots, Bid, Slippage, sl, tp,
                            "{name} Sell", MagicNumber, 0, clrRed);
      if(ticket > 0)
         Print("SELL opened #", ticket, " @ ", Bid, " SL=", sl, " TP=", tp);
      else
         Print("SELL FAILED: Error ", GetLastError());
   }}
}}
//+------------------------------------------------------------------+
'''
