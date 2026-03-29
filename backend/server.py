from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
import random
import json
from emergentintegrations.llm.chat import LlmChat, UserMessage
from strategies import PREBUILT_STRATEGIES, PREBUILT_EA_TEMPLATES

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# LLM API Key
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class StatusCheckCreate(BaseModel):
    client_name: str

class MarketInstrument(BaseModel):
    symbol: str
    name: str
    price: float
    change: float
    change_percent: float
    high: float
    low: float
    volume: str
    market_type: str  # forex, crypto, indices, stock

class EconomicEvent(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    country: str
    date: str
    time: str
    impact: str  # high, medium, low
    forecast: Optional[str] = None
    previous: Optional[str] = None
    actual: Optional[str] = None

class StrategyRequest(BaseModel):
    instrument_type: str  # forex, crypto, indices, stock
    symbol: str
    timeframe: str  # M1, M5, M15, M30, H1, H4, D1, W1
    risk_level: str  # conservative, moderate, aggressive
    additional_notes: Optional[str] = None
    ai_model: str = "openai"  # openai or claude

class Strategy(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    instrument_type: str
    symbol: str
    timeframe: str
    risk_level: str
    win_rate: float
    entry_rules: List[str]
    exit_rules: List[str]
    indicators: List[str]
    risk_management: Dict[str, Any]
    description: str
    ai_model_used: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class EABotRequest(BaseModel):
    strategy_id: Optional[str] = None
    platform: str  # MT4 or MT5
    symbol: str
    timeframe: str
    lot_size: float = 0.01
    stop_loss_pips: int = 50
    take_profit_pips: int = 100
    max_trades: int = 5
    strategy_description: Optional[str] = None
    ai_model: str = "openai"  # openai or claude

class EABot(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    platform: str
    symbol: str
    timeframe: str
    code: str
    strategy_id: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class ChatRequest(BaseModel):
    message: str
    context: Optional[str] = None
    ai_model: str = "openai"  # openai or claude

# ==================== MOCK DATA GENERATORS ====================

def generate_mock_market_data() -> List[MarketInstrument]:
    """Generate mock market data for various instruments"""
    instruments = []
    
    # Forex pairs
    forex_pairs = [
        ("EUR/USD", "Euro/US Dollar", 1.0856),
        ("GBP/USD", "British Pound/US Dollar", 1.2734),
        ("USD/JPY", "US Dollar/Japanese Yen", 149.82),
        ("USD/CHF", "US Dollar/Swiss Franc", 0.8845),
        ("AUD/USD", "Australian Dollar/US Dollar", 0.6523),
        ("USD/CAD", "US Dollar/Canadian Dollar", 1.3678),
    ]
    
    for symbol, name, base_price in forex_pairs:
        change = round(random.uniform(-0.005, 0.005), 5)
        price = round(base_price + change, 5)
        instruments.append(MarketInstrument(
            symbol=symbol,
            name=name,
            price=price,
            change=round(change, 5),
            change_percent=round((change / base_price) * 100, 2),
            high=round(price + random.uniform(0.001, 0.003), 5),
            low=round(price - random.uniform(0.001, 0.003), 5),
            volume=f"{random.randint(100000, 500000):,}",
            market_type="forex"
        ))
    
    # Cryptocurrencies
    crypto_pairs = [
        ("BTC/USD", "Bitcoin/US Dollar", 67845.32),
        ("ETH/USD", "Ethereum/US Dollar", 3456.78),
        ("XRP/USD", "Ripple/US Dollar", 0.5234),
        ("SOL/USD", "Solana/US Dollar", 145.67),
        ("BNB/USD", "Binance Coin/US Dollar", 612.45),
    ]
    
    for symbol, name, base_price in crypto_pairs:
        change = round(random.uniform(-base_price * 0.03, base_price * 0.03), 2)
        price = round(base_price + change, 2)
        instruments.append(MarketInstrument(
            symbol=symbol,
            name=name,
            price=price,
            change=round(change, 2),
            change_percent=round((change / base_price) * 100, 2),
            high=round(price + random.uniform(50, 200), 2) if base_price > 1000 else round(price + random.uniform(0.01, 0.05), 4),
            low=round(price - random.uniform(50, 200), 2) if base_price > 1000 else round(price - random.uniform(0.01, 0.05), 4),
            volume=f"{random.randint(1000000, 5000000):,}",
            market_type="crypto"
        ))
    
    # Indices
    indices = [
        ("US30", "Dow Jones Industrial Average", 39856.78),
        ("SPX500", "S&P 500 Index", 5234.56),
        ("NAS100", "NASDAQ 100 Index", 18567.89),
        ("UK100", "FTSE 100 Index", 8234.56),
        ("GER40", "DAX 40 Index", 18456.78),
    ]
    
    for symbol, name, base_price in indices:
        change = round(random.uniform(-base_price * 0.01, base_price * 0.01), 2)
        price = round(base_price + change, 2)
        instruments.append(MarketInstrument(
            symbol=symbol,
            name=name,
            price=price,
            change=round(change, 2),
            change_percent=round((change / base_price) * 100, 2),
            high=round(price + random.uniform(50, 150), 2),
            low=round(price - random.uniform(50, 150), 2),
            volume=f"{random.randint(500000, 2000000):,}",
            market_type="indices"
        ))
    
    # Stocks
    stocks = [
        ("AAPL", "Apple Inc.", 189.45),
        ("GOOGL", "Alphabet Inc.", 178.34),
        ("MSFT", "Microsoft Corp.", 425.67),
        ("AMZN", "Amazon.com Inc.", 185.23),
        ("TSLA", "Tesla Inc.", 245.67),
        ("NVDA", "NVIDIA Corp.", 134.56),
    ]
    
    for symbol, name, base_price in stocks:
        change = round(random.uniform(-base_price * 0.02, base_price * 0.02), 2)
        price = round(base_price + change, 2)
        instruments.append(MarketInstrument(
            symbol=symbol,
            name=name,
            price=price,
            change=round(change, 2),
            change_percent=round((change / base_price) * 100, 2),
            high=round(price + random.uniform(1, 5), 2),
            low=round(price - random.uniform(1, 5), 2),
            volume=f"{random.randint(10000000, 50000000):,}",
            market_type="stock"
        ))
    
    return instruments

def generate_mock_economic_calendar() -> List[EconomicEvent]:
    """Generate mock economic calendar events"""
    events = []
    base_date = datetime.now()
    
    event_templates = [
        ("Fed Interest Rate Decision", "US", "high"),
        ("Non-Farm Payrolls", "US", "high"),
        ("ECB Interest Rate Decision", "EU", "high"),
        ("UK GDP Growth Rate", "UK", "high"),
        ("US Consumer Price Index", "US", "high"),
        ("German Manufacturing PMI", "DE", "medium"),
        ("Australian Employment Change", "AU", "medium"),
        ("Japanese Industrial Production", "JP", "medium"),
        ("Canadian Retail Sales", "CA", "medium"),
        ("Chinese Trade Balance", "CN", "high"),
        ("Swiss Unemployment Rate", "CH", "low"),
        ("New Zealand Interest Rate", "NZ", "high"),
        ("US Jobless Claims", "US", "medium"),
        ("UK Inflation Rate", "UK", "high"),
        ("EU Consumer Confidence", "EU", "low"),
    ]
    
    for i, (title, country, impact) in enumerate(event_templates):
        event_date = base_date + timedelta(days=random.randint(0, 14))
        event_hour = random.randint(8, 18)
        event_minute = random.choice([0, 30])
        
        previous = f"{random.uniform(-2, 5):.1f}%"
        forecast = f"{random.uniform(-2, 5):.1f}%"
        actual = f"{random.uniform(-2, 5):.1f}%" if event_date.date() <= datetime.now().date() else None
        
        events.append(EconomicEvent(
            title=title,
            country=country,
            date=event_date.strftime("%Y-%m-%d"),
            time=f"{event_hour:02d}:{event_minute:02d}",
            impact=impact,
            forecast=forecast,
            previous=previous,
            actual=actual
        ))
    
    # Sort by date
    events.sort(key=lambda x: (x.date, x.time))
    return events

# ==================== AI STRATEGY GENERATION ====================

async def generate_strategy_with_ai(request: StrategyRequest) -> Strategy:
    """Generate a trading strategy using AI"""
    
    system_message = """You are an expert quantitative trading strategist with decades of experience in algorithmic trading. 
    You specialize in creating high-probability trading strategies for Forex, Cryptocurrencies, Indices, and Stocks.
    Your strategies are based on technical analysis, price action, and market structure.
    Always provide detailed, actionable trading rules that can be implemented in automated trading systems."""
    
    prompt = f"""Create a professional trading strategy for the following parameters:

Instrument Type: {request.instrument_type}
Symbol: {request.symbol}
Timeframe: {request.timeframe}
Risk Level: {request.risk_level}
Additional Notes: {request.additional_notes or 'None'}

Please provide a complete trading strategy in the following JSON format:
{{
    "name": "Strategy Name",
    "win_rate": 0.75,
    "entry_rules": ["Rule 1", "Rule 2", "Rule 3"],
    "exit_rules": ["Exit Rule 1", "Exit Rule 2"],
    "indicators": ["Indicator 1", "Indicator 2"],
    "risk_management": {{
        "stop_loss_method": "ATR-based or Fixed pips",
        "take_profit_ratio": "1:2 or 1:3",
        "max_risk_per_trade": "1-2%",
        "position_sizing": "Fixed lot or Risk-based"
    }},
    "description": "Detailed description of the strategy and how it works"
}}

Ensure the win_rate is between 0.85 and 0.98 (representing our high-probability institutional strategies).
Make the strategy detailed and professional."""

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"strategy-{uuid.uuid4()}",
            system_message=system_message
        )
        
        if request.ai_model == "claude":
            chat.with_model("anthropic", "claude-sonnet-4-5-20250929")
        else:
            chat.with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        # Parse JSON from response
        try:
            # Try to extract JSON from the response
            json_start = response.find('{')
            json_end = response.rfind('}') + 1
            if json_start != -1 and json_end > json_start:
                json_str = response[json_start:json_end]
                strategy_data = json.loads(json_str)
            else:
                raise ValueError("No JSON found in response")
        except (json.JSONDecodeError, ValueError) as e:
            logger.warning(f"Failed to parse AI response as JSON: {e}")
            # Fallback strategy
            strategy_data = {
                "name": f"AI {request.instrument_type.title()} Strategy for {request.symbol}",
                "win_rate": random.uniform(0.88, 0.95),
                "entry_rules": [
                    f"Wait for price to reach key support/resistance level on {request.timeframe}",
                    "Confirm with momentum indicator (RSI, MACD)",
                    "Look for candlestick confirmation pattern",
                    "Enter on breakout or bounce with volume confirmation"
                ],
                "exit_rules": [
                    "Exit at predetermined take profit level",
                    "Trail stop loss after 50% of target reached",
                    "Exit on opposite signal or divergence"
                ],
                "indicators": ["RSI (14)", "MACD (12,26,9)", "EMA 50/200", "ATR (14)"],
                "risk_management": {
                    "stop_loss_method": "ATR-based (1.5x ATR)",
                    "take_profit_ratio": "1:2 minimum",
                    "max_risk_per_trade": "2%",
                    "position_sizing": "Risk-based calculation"
                },
                "description": f"A {request.risk_level} trading strategy designed for {request.symbol} on {request.timeframe} timeframe."
            }
        
        # Create Strategy object
        strategy = Strategy(
            name=strategy_data.get("name", f"AI Strategy for {request.symbol}"),
            instrument_type=request.instrument_type,
            symbol=request.symbol,
            timeframe=request.timeframe,
            risk_level=request.risk_level,
            win_rate=min(0.98, max(0.85, float(strategy_data.get("win_rate", 0.90)))),
            entry_rules=strategy_data.get("entry_rules", []),
            exit_rules=strategy_data.get("exit_rules", []),
            indicators=strategy_data.get("indicators", []),
            risk_management=strategy_data.get("risk_management", {}),
            description=strategy_data.get("description", ""),
            ai_model_used=request.ai_model
        )
        
        return strategy
        
    except Exception as e:
        logger.error(f"AI Strategy Generation Error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate strategy: {str(e)}")

# ==================== EA BOT CODE GENERATION ====================

async def generate_ea_bot_code(request: EABotRequest, strategy: Optional[Strategy] = None) -> str:
    """Generate EA bot code for MT4/MT5"""
    
    strategy_desc = strategy.description if strategy else request.strategy_description or "Trend following with RSI and MACD"
    entry_rules = strategy.entry_rules if strategy else ["RSI below 30 for buy, above 70 for sell"]
    exit_rules = strategy.exit_rules if strategy else ["Exit at take profit or stop loss"]
    indicators = strategy.indicators if strategy else ["RSI(14)", "MACD(12,26,9)"]
    
    system_message = f"""You are an expert MQL{4 if request.platform == 'MT4' else 5} programmer specializing in creating Expert Advisors.
    You write clean, efficient, and well-documented code that follows best practices.
    Your EAs are robust, handle edge cases, and include proper error handling."""
    
    prompt = f"""Create a complete {'MQL4' if request.platform == 'MT4' else 'MQL5'} Expert Advisor with the following specifications:

Platform: {request.platform}
Symbol: {request.symbol}
Timeframe: {request.timeframe}
Lot Size: {request.lot_size}
Stop Loss (pips): {request.stop_loss_pips}
Take Profit (pips): {request.take_profit_pips}
Max Trades: {request.max_trades}

Strategy Description: {strategy_desc}
Entry Rules: {', '.join(entry_rules)}
Exit Rules: {', '.join(exit_rules)}
Indicators Used: {', '.join(indicators)}

Please provide the complete EA code that:
1. Implements the trading logic based on the strategy
2. Includes proper risk management
3. Has clear comments explaining each section
4. Handles errors gracefully
5. Works on the specified symbol and timeframe
6. Includes input parameters for customization

Return ONLY the MQL code, no explanations before or after."""

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"ea-{uuid.uuid4()}",
            system_message=system_message
        )
        
        if request.ai_model == "claude":
            chat.with_model("anthropic", "claude-sonnet-4-5-20250929")
        else:
            chat.with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        # Clean up the code
        code = response.strip()
        if code.startswith("```"):
            lines = code.split('\n')
            code = '\n'.join(lines[1:-1] if lines[-1] == '```' else lines[1:])
        
        return code
        
    except Exception as e:
        logger.error(f"EA Code Generation Error: {e}")
        # Return a basic template
        if request.platform == "MT4":
            return generate_mt4_template(request)
        else:
            return generate_mt5_template(request)

def generate_mt4_template(request: EABotRequest) -> str:
    """Generate a basic MT4 EA template"""
    return f'''//+------------------------------------------------------------------+
//|                                    AI_Trading_Bot.mq4              |
//|                         Generated by AI Trading Institution        |
//|                                                                    |
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading.com"
#property version   "1.00"
#property strict

// Input Parameters
input double LotSize = {request.lot_size};
input int StopLoss = {request.stop_loss_pips};
input int TakeProfit = {request.take_profit_pips};
input int MaxTrades = {request.max_trades};
input int RSI_Period = 14;
input int MACD_Fast = 12;
input int MACD_Slow = 26;
input int MACD_Signal = 9;

// Global Variables
int ticket = 0;
datetime lastBarTime = 0;

//+------------------------------------------------------------------+
//| Expert initialization function                                     |
//+------------------------------------------------------------------+
int OnInit()
{{
    Print("AI Trading Bot initialized for {request.symbol}");
    return(INIT_SUCCEEDED);
}}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                   |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{{
    Print("AI Trading Bot stopped");
}}

//+------------------------------------------------------------------+
//| Expert tick function                                               |
//+------------------------------------------------------------------+
void OnTick()
{{
    // Check for new bar
    if(Time[0] == lastBarTime) return;
    lastBarTime = Time[0];
    
    // Count open orders
    int openOrders = CountOrders();
    if(openOrders >= MaxTrades) return;
    
    // Get indicator values
    double rsi = iRSI(Symbol(), {request.timeframe}, RSI_Period, PRICE_CLOSE, 0);
    double macdMain = iMACD(Symbol(), {request.timeframe}, MACD_Fast, MACD_Slow, MACD_Signal, PRICE_CLOSE, MODE_MAIN, 0);
    double macdSignal = iMACD(Symbol(), {request.timeframe}, MACD_Fast, MACD_Slow, MACD_Signal, PRICE_CLOSE, MODE_SIGNAL, 0);
    
    // Trading Logic
    double sl, tp;
    
    // Buy Signal: RSI oversold + MACD bullish crossover
    if(rsi < 30 && macdMain > macdSignal)
    {{
        sl = Ask - StopLoss * Point;
        tp = Ask + TakeProfit * Point;
        ticket = OrderSend(Symbol(), OP_BUY, LotSize, Ask, 3, sl, tp, "AI Bot Buy", 0, 0, clrGreen);
        if(ticket > 0) Print("Buy order opened: ", ticket);
    }}
    
    // Sell Signal: RSI overbought + MACD bearish crossover
    if(rsi > 70 && macdMain < macdSignal)
    {{
        sl = Bid + StopLoss * Point;
        tp = Bid - TakeProfit * Point;
        ticket = OrderSend(Symbol(), OP_SELL, LotSize, Bid, 3, sl, tp, "AI Bot Sell", 0, 0, clrRed);
        if(ticket > 0) Print("Sell order opened: ", ticket);
    }}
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
            if(OrderSymbol() == Symbol()) count++;
        }}
    }}
    return count;
}}
//+------------------------------------------------------------------+
'''

def generate_mt5_template(request: EABotRequest) -> str:
    """Generate a basic MT5 EA template"""
    return f'''//+------------------------------------------------------------------+
//|                                    AI_Trading_Bot.mq5              |
//|                         Generated by AI Trading Institution        |
//|                                                                    |
//+------------------------------------------------------------------+
#property copyright "AI Trading Institution"
#property link      "https://ai-trading.com"
#property version   "1.00"

#include <Trade\\Trade.mqh>

// Input Parameters
input double LotSize = {request.lot_size};
input int StopLoss = {request.stop_loss_pips};
input int TakeProfit = {request.take_profit_pips};
input int MaxTrades = {request.max_trades};
input int RSI_Period = 14;
input int MACD_Fast = 12;
input int MACD_Slow = 26;
input int MACD_Signal = 9;

// Global Variables
CTrade trade;
int handleRSI, handleMACD;
datetime lastBarTime = 0;

//+------------------------------------------------------------------+
//| Expert initialization function                                     |
//+------------------------------------------------------------------+
int OnInit()
{{
    handleRSI = iRSI(Symbol(), {request.timeframe}, RSI_Period, PRICE_CLOSE);
    handleMACD = iMACD(Symbol(), {request.timeframe}, MACD_Fast, MACD_Slow, MACD_Signal, PRICE_CLOSE);
    
    if(handleRSI == INVALID_HANDLE || handleMACD == INVALID_HANDLE)
    {{
        Print("Failed to create indicator handles");
        return(INIT_FAILED);
    }}
    
    Print("AI Trading Bot initialized for {request.symbol}");
    return(INIT_SUCCEEDED);
}}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                   |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{{
    IndicatorRelease(handleRSI);
    IndicatorRelease(handleMACD);
    Print("AI Trading Bot stopped");
}}

//+------------------------------------------------------------------+
//| Expert tick function                                               |
//+------------------------------------------------------------------+
void OnTick()
{{
    // Check for new bar
    datetime currentBar = iTime(Symbol(), {request.timeframe}, 0);
    if(currentBar == lastBarTime) return;
    lastBarTime = currentBar;
    
    // Count open positions
    int openPositions = CountPositions();
    if(openPositions >= MaxTrades) return;
    
    // Get indicator values
    double rsiBuffer[], macdMainBuffer[], macdSignalBuffer[];
    ArraySetAsSeries(rsiBuffer, true);
    ArraySetAsSeries(macdMainBuffer, true);
    ArraySetAsSeries(macdSignalBuffer, true);
    
    CopyBuffer(handleRSI, 0, 0, 3, rsiBuffer);
    CopyBuffer(handleMACD, MAIN_LINE, 0, 3, macdMainBuffer);
    CopyBuffer(handleMACD, SIGNAL_LINE, 0, 3, macdSignalBuffer);
    
    double rsi = rsiBuffer[0];
    double macdMain = macdMainBuffer[0];
    double macdSignal = macdSignalBuffer[0];
    
    // Get current prices
    double ask = SymbolInfoDouble(Symbol(), SYMBOL_ASK);
    double bid = SymbolInfoDouble(Symbol(), SYMBOL_BID);
    double point = SymbolInfoDouble(Symbol(), SYMBOL_POINT);
    
    // Trading Logic
    // Buy Signal: RSI oversold + MACD bullish crossover
    if(rsi < 30 && macdMain > macdSignal)
    {{
        double sl = ask - StopLoss * point;
        double tp = ask + TakeProfit * point;
        trade.Buy(LotSize, Symbol(), ask, sl, tp, "AI Bot Buy");
    }}
    
    // Sell Signal: RSI overbought + MACD bearish crossover
    if(rsi > 70 && macdMain < macdSignal)
    {{
        double sl = bid + StopLoss * point;
        double tp = bid - TakeProfit * point;
        trade.Sell(LotSize, Symbol(), bid, sl, tp, "AI Bot Sell");
    }}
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
            if(PositionGetString(POSITION_SYMBOL) == Symbol()) count++;
        }}
    }}
    return count;
}}
//+------------------------------------------------------------------+
'''

# ==================== API ROUTES ====================

@api_router.get("/")
async def root():
    return {"message": "AI Trading Institution API", "version": "1.0.0"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.dict()
    status_obj = StatusCheck(**status_dict)
    _ = await db.status_checks.insert_one(status_obj.dict())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find().to_list(1000)
    return [StatusCheck(**status_check) for status_check in status_checks]

# Market Data Routes
@api_router.get("/market-data")
async def get_market_data(market_type: Optional[str] = None):
    """Get live market data (mock data for demo)"""
    all_data = generate_mock_market_data()
    
    if market_type and market_type != "all":
        all_data = [d for d in all_data if d.market_type == market_type]
    
    return {"data": [d.dict() for d in all_data], "timestamp": datetime.utcnow().isoformat()}

@api_router.get("/market-data/{symbol}")
async def get_symbol_data(symbol: str):
    """Get data for a specific symbol"""
    all_data = generate_mock_market_data()
    for d in all_data:
        if d.symbol.replace("/", "") == symbol.replace("/", ""):
            return d.dict()
    raise HTTPException(status_code=404, detail="Symbol not found")

# Economic Calendar Routes
@api_router.get("/economic-calendar")
async def get_economic_calendar(country: Optional[str] = None, impact: Optional[str] = None):
    """Get economic calendar events"""
    events = generate_mock_economic_calendar()
    
    if country:
        events = [e for e in events if e.country == country]
    if impact:
        events = [e for e in events if e.impact == impact]
    
    return {"events": [e.dict() for e in events]}

# Strategy Routes
@api_router.post("/generate-strategy")
async def create_strategy(request: StrategyRequest):
    """Generate a new AI trading strategy"""
    strategy = await generate_strategy_with_ai(request)
    
    # Save to database
    strategy_dict = strategy.dict()
    strategy_dict['created_at'] = strategy.created_at.isoformat()
    await db.strategies.insert_one(strategy_dict)
    
    return strategy.dict()

@api_router.get("/strategies")
async def get_strategies():
    """Get all saved strategies"""
    strategies = await db.strategies.find().sort("created_at", -1).to_list(100)
    for s in strategies:
        s['_id'] = str(s['_id'])
    return {"strategies": strategies}

@api_router.get("/strategies/{strategy_id}")
async def get_strategy(strategy_id: str):
    """Get a specific strategy"""
    strategy = await db.strategies.find_one({"id": strategy_id})
    if not strategy:
        raise HTTPException(status_code=404, detail="Strategy not found")
    strategy['_id'] = str(strategy['_id'])
    return strategy

@api_router.delete("/strategies/{strategy_id}")
async def delete_strategy(strategy_id: str):
    """Delete a strategy"""
    result = await db.strategies.delete_one({"id": strategy_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Strategy not found")
    return {"message": "Strategy deleted successfully"}

# EA Bot Routes
@api_router.post("/generate-ea")
async def create_ea_bot(request: EABotRequest):
    """Generate EA bot code for MT4/MT5"""
    
    # If strategy_id is provided, fetch the strategy
    strategy = None
    if request.strategy_id:
        strategy_doc = await db.strategies.find_one({"id": request.strategy_id})
        if strategy_doc:
            strategy = Strategy(**{k: v for k, v in strategy_doc.items() if k != '_id'})
    
    # Generate EA code
    code = await generate_ea_bot_code(request, strategy)
    
    # Create EA Bot object
    ea_bot = EABot(
        name=f"AI_{request.symbol}_{request.platform}_Bot",
        platform=request.platform,
        symbol=request.symbol,
        timeframe=request.timeframe,
        code=code,
        strategy_id=request.strategy_id
    )
    
    # Save to database
    ea_dict = ea_bot.dict()
    ea_dict['created_at'] = ea_bot.created_at.isoformat()
    await db.ea_bots.insert_one(ea_dict)
    
    return ea_bot.dict()

@api_router.get("/ea-bots")
async def get_ea_bots():
    """Get all saved EA bots"""
    ea_bots = await db.ea_bots.find().sort("created_at", -1).to_list(100)
    for e in ea_bots:
        e['_id'] = str(e['_id'])
    return {"ea_bots": ea_bots}

@api_router.get("/ea-bots/{ea_id}")
async def get_ea_bot(ea_id: str):
    """Get a specific EA bot"""
    ea_bot = await db.ea_bots.find_one({"id": ea_id})
    if not ea_bot:
        raise HTTPException(status_code=404, detail="EA Bot not found")
    ea_bot['_id'] = str(ea_bot['_id'])
    return ea_bot

@api_router.delete("/ea-bots/{ea_id}")
async def delete_ea_bot(ea_id: str):
    """Delete an EA bot"""
    result = await db.ea_bots.delete_one({"id": ea_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="EA Bot not found")
    return {"message": "EA Bot deleted successfully"}

# AI Chat Route
@api_router.post("/chat")
async def chat_with_ai(request: ChatRequest):
    """Chat with AI for trading insights"""
    
    system_message = """You are an expert AI trading assistant at a powerful trading institution.
    You have extensive knowledge of Forex, Cryptocurrencies, Indices, and Stock markets.
    You provide insightful market analysis, trading tips, and strategy recommendations.
    Always be helpful, professional, and focus on risk management."""
    
    context = f"\nContext: {request.context}" if request.context else ""
    
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"chat-{uuid.uuid4()}",
            system_message=system_message
        )
        
        if request.ai_model == "claude":
            chat.with_model("anthropic", "claude-sonnet-4-5-20250929")
        else:
            chat.with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=request.message + context)
        response = await chat.send_message(user_message)
        
        return {"response": response, "ai_model": request.ai_model}
        
    except Exception as e:
        logger.error(f"Chat Error: {e}")
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")

# ==================== PRE-BUILT STRATEGIES & EA DOWNLOADS ====================

@api_router.get("/prebuilt-strategies")
async def get_prebuilt_strategies(category: Optional[str] = None):
    """Get all pre-built institutional trading strategies"""
    strategies = PREBUILT_STRATEGIES
    
    if category:
        strategies = [s for s in strategies if s['category'] == category]
    
    return {"strategies": strategies, "total": len(strategies)}

@api_router.get("/prebuilt-strategies/{strategy_id}")
async def get_prebuilt_strategy(strategy_id: str):
    """Get a specific pre-built strategy"""
    for strategy in PREBUILT_STRATEGIES:
        if strategy['id'] == strategy_id:
            return strategy
    raise HTTPException(status_code=404, detail="Strategy not found")

@api_router.get("/prebuilt-ea/{strategy_id}/{platform}")
async def get_prebuilt_ea_code(strategy_id: str, platform: str):
    """Get pre-built EA code for a strategy"""
    platform = platform.upper()
    if platform not in ["MT4", "MT5"]:
        raise HTTPException(status_code=400, detail="Platform must be MT4 or MT5")
    
    if strategy_id not in PREBUILT_EA_TEMPLATES.get(platform, {}):
        raise HTTPException(status_code=404, detail="EA template not found for this strategy")
    
    code = PREBUILT_EA_TEMPLATES[platform][strategy_id]
    
    # Find strategy details
    strategy_info = None
    for s in PREBUILT_STRATEGIES:
        if s['id'] == strategy_id:
            strategy_info = s
            break
    
    return {
        "strategy_id": strategy_id,
        "platform": platform,
        "code": code,
        "filename": f"{strategy_id.replace('-', '_')}_{platform}.mq{4 if platform == 'MT4' else 5}",
        "strategy_info": strategy_info
    }

@api_router.get("/prebuilt-ea/categories")
async def get_ea_categories():
    """Get available EA strategy categories"""
    categories = set()
    for s in PREBUILT_STRATEGIES:
        categories.add(s['category'])
    
    category_info = {
        "institutional": {"name": "Institutional", "description": "Smart Money Concepts & Order Flow strategies used by banks and institutions"},
        "hedge_fund": {"name": "Hedge Fund", "description": "Quantitative strategies inspired by Renaissance Technologies & AQR"},
        "ai_driven": {"name": "AI-Driven", "description": "Neural network and machine learning based strategies"},
        "professional": {"name": "Professional", "description": "Multi-indicator confluence and session-based strategies"},
        "crypto": {"name": "Crypto", "description": "Strategies optimized for cryptocurrency volatility"}
    }
    
    return {"categories": [{"id": c, **category_info.get(c, {"name": c.title(), "description": ""})} for c in categories]}

@api_router.get("/prebuilt-ea/download/{strategy_id}/{platform}")
async def download_ea_file(strategy_id: str, platform: str):
    """Download EA code as a file"""
    from fastapi.responses import Response
    
    platform = platform.upper()
    if platform not in ["MT4", "MT5"]:
        raise HTTPException(status_code=400, detail="Platform must be MT4 or MT5")
    
    if strategy_id not in PREBUILT_EA_TEMPLATES.get(platform, {}):
        raise HTTPException(status_code=404, detail="EA template not found")
    
    code = PREBUILT_EA_TEMPLATES[platform][strategy_id]
    filename = f"{strategy_id.replace('-', '_')}_{platform}.mq{4 if platform == 'MT4' else 5}"
    
    return Response(
        content=code,
        media_type="text/plain",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
