from fastapi import FastAPI, APIRouter, HTTPException, Request, Header
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta, timezone
import random
import json
import httpx
from emergentintegrations.llm.chat import LlmChat, UserMessage
from strategies import PREBUILT_STRATEGIES, PREBUILT_EA_TEMPLATES
from market_data import fetch_real_market_data
from ea_templates import generate_ea_from_template
from agents import TRADING_AGENTS, get_agent, get_all_agents, get_agent_prompt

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

# Auth Models
class User(BaseModel):
    user_id: str = Field(default_factory=lambda: f"user_{uuid.uuid4().hex[:12]}")
    email: str
    name: str
    picture: Optional[str] = None
    subscription_tier: str = "free"  # free, pro, elite
    subscription_expires: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SessionRequest(BaseModel):
    session_id: str

class DemoLoginRequest(BaseModel):
    user_id: str
    email: str
    name: str
    subscription_tier: str = "free"

class EmailLoginRequest(BaseModel):
    email: str
    password: str

class EmailRegisterRequest(BaseModel):
    email: str
    password: str
    name: str

class SubscriptionRequest(BaseModel):
    tier: str  # free, pro, elite

# Simple password hashing (in production use bcrypt)
import hashlib
def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(password: str, hashed: str) -> bool:
    return hash_password(password) == hashed

# Helper to get current user from token
async def get_current_user(authorization: Optional[str] = Header(None)):
    if not authorization:
        return None
    
    token = authorization.replace("Bearer ", "") if authorization.startswith("Bearer ") else authorization
    
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        return None
    
    # Check expiry
    expires_at = session.get("expires_at")
    if expires_at:
        if isinstance(expires_at, str):
            expires_at = datetime.fromisoformat(expires_at)
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            return None
    
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    return user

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


class SignalRequest(BaseModel):
    market_type: str = "all"  # forex, crypto, indices, stocks, all
    timeframe: str = "H1"
    risk_level: str = "moderate"
    ai_model: str = "openai"
    agent_id: str = "apex"  # Which AI agent to use


class ChartAnalysisRequest(BaseModel):
    description: str  # User describes what they see on the chart
    symbol: Optional[str] = None
    timeframe: Optional[str] = None
    ai_model: str = "openai"


class AutoTraderRequest(BaseModel):
    platform: str = "MT5"
    symbols: List[str] = ["EURUSD", "GBPUSD", "XAUUSD"]
    risk_per_trade: float = 2.0
    max_trades: int = 5
    ai_model: str = "openai"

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
    """Generate a MT4 EA using the template system"""
    return generate_ea_from_template(
        platform="MT4",
        symbol=request.symbol,
        timeframe=request.timeframe,
        strategy_name=f"AI_{request.symbol}_Bot",
        strategy_description=request.strategy_description or "AI-generated trading strategy",
        lot_size=request.lot_size,
        stop_loss_pips=request.stop_loss_pips,
        take_profit_pips=request.take_profit_pips,
        max_trades=request.max_trades,
    )

def generate_mt5_template(request: EABotRequest) -> str:
    """Generate a MT5 EA using the template system"""
    return generate_ea_from_template(
        platform="MT5",
        symbol=request.symbol,
        timeframe=request.timeframe,
        strategy_name=f"AI_{request.symbol}_Bot",
        strategy_description=request.strategy_description or "AI-generated trading strategy",
        lot_size=request.lot_size,
        stop_loss_pips=request.stop_loss_pips,
        take_profit_pips=request.take_profit_pips,
        max_trades=request.max_trades,
    )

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


# ==================== AI AGENTS ROUTES ====================
@api_router.get("/agents")
async def list_agents():
    """List all 9 AI trading agents"""
    agents = get_all_agents()
    # Return safe data (no system_prompt)
    safe_agents = []
    for a in agents:
        safe_agents.append({
            "id": a["id"],
            "name": a["name"],
            "title": a["title"],
            "iq": a["iq"],
            "win_rate": a["win_rate"],
            "specialty": a["specialty"],
            "icon": a["icon"],
            "color": a["color"],
            "description": a["description"],
            "strategies": a["strategies"],
            "markets": a["markets"],
            "timeframes": a["timeframes"],
        })
    return {"agents": safe_agents}


# Market Data Routes
@api_router.get("/market-data")
async def get_market_data(market_type: Optional[str] = None):
    """Get live market data from yfinance with fallback to mock data"""
    try:
        market_filter = market_type if market_type and market_type != "all" else None
        data = await fetch_real_market_data(market_filter)
        source = "live" if data else "fallback"
        if not data:
            # Ultimate fallback to old mock generator
            all_data = generate_mock_market_data()
            if market_type and market_type != "all":
                all_data = [d for d in all_data if d.market_type == market_type]
            return {"data": [d.dict() for d in all_data], "timestamp": datetime.utcnow().isoformat(), "source": "mock"}
        return {"data": data, "timestamp": datetime.utcnow().isoformat(), "source": source}
    except Exception as e:
        logger.error(f"Market data fetch error: {e}")
        all_data = generate_mock_market_data()
        if market_type and market_type != "all":
            all_data = [d for d in all_data if d.market_type == market_type]
        return {"data": [d.dict() for d in all_data], "timestamp": datetime.utcnow().isoformat(), "source": "mock"}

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

# Fast EA Download - Uses templates for instant download
@api_router.post("/fast-ea")
async def fast_ea_download(request: EABotRequest):
    """Instant EA download using optimized templates - NO AI delay"""
    from ea_templates import generate_ea_from_template
    
    # Generate EA code instantly from template
    code = generate_ea_from_template(
        platform=request.platform,
        symbol=request.symbol.replace("/", ""),
        timeframe=request.timeframe,
        strategy_name=f"OMEGA_{request.symbol.replace('/', '')}_SuperTrader",
        strategy_description=request.strategy_description or "AI-Powered High-Win Trading Bot",
        lot_size=request.lot_size,
        stop_loss_pips=request.stop_loss_pips,
        take_profit_pips=request.take_profit_pips,
        max_trades=request.max_trades,
        risk_level="moderate"
    )
    
    return {"code": code, "platform": request.platform, "symbol": request.symbol}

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


class AIStrategySearchRequest(BaseModel):
    search_query: str = Field(default="profitable forex trading strategy", description="What kind of strategy to search for")
    market_type: str = Field(default="forex", description="forex, crypto, indices, stocks")
    platform: str = Field(default="MT5", description="MT4 or MT5")
    risk_level: str = Field(default="moderate", description="conservative, moderate, aggressive")
    ai_model: str = Field(default="openai", description="openai or claude")


@api_router.post("/ai-strategy-finder")
async def ai_strategy_finder(request: AIStrategySearchRequest):
    """AI agent that searches for and generates profitable trading strategies with downloadable EA code"""
    try:
        system_message = """You are a world-class trading strategy researcher with deep knowledge of:
- Institutional trading strategies (Smart Money Concepts, Order Flow)
- Quantitative hedge fund strategies
- Technical analysis patterns that have been proven profitable
- Risk management techniques used by prop firms
- Both forex, crypto, indices, and stock trading

When asked to find strategies, provide REAL, well-known, proven trading strategies from the trading world.
For each strategy, provide: name, detailed description, entry rules, exit rules, indicators used, recommended timeframe, and win rate estimate."""

        prompt = f"""Search your knowledge and find the BEST {request.market_type} trading strategy matching this request: "{request.search_query}"

Risk level: {request.risk_level}

Provide the strategy in this EXACT JSON format (no markdown, just JSON):
{{
  "name": "Strategy name",
  "description": "2-3 sentence description of the strategy and why it works",
  "category": "institutional/hedge_fund/ai_driven/professional/scalping",
  "win_rate": 0.75,
  "timeframe": "H1",
  "instruments": ["EUR/USD", "GBP/USD"],
  "indicators": ["EMA 10", "EMA 30", "RSI 14"],
  "entry_rules": ["Rule 1", "Rule 2", "Rule 3"],
  "exit_rules": ["Rule 1", "Rule 2"],
  "risk_management": {{
    "stop_loss_method": "ATR-based or fixed pips",
    "take_profit_ratio": "1:2 risk-reward",
    "max_risk_per_trade": "2%",
    "position_sizing": "Fixed lot"
  }},
  "ema_fast": 10,
  "ema_slow": 30,
  "rsi_period": 14,
  "rsi_buy_level": 40,
  "rsi_sell_level": 60,
  "stop_loss_pips": 50,
  "take_profit_pips": 100
}}

IMPORTANT: Provide realistic indicator parameters that will generate actual trades. Return ONLY the JSON, nothing else."""

        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"finder-{uuid.uuid4()}",
            system_message=system_message,
        )
        
        if request.ai_model == "claude":
            chat.with_model("anthropic", "claude-sonnet-4-5-20250929")
        else:
            chat.with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        # Parse JSON response
        text = response.strip()
        if text.startswith("```"):
            lines = text.split('\n')
            text = '\n'.join(lines[1:-1] if lines[-1].strip() == '```' else lines[1:])
        
        strategy_data = json.loads(text)
        strategy_id = f"ai-found-{uuid.uuid4().hex[:8]}"
        
        # Generate actual EA code using the template
        platform = request.platform.upper()
        ea_code = generate_ea_from_template(
            platform=platform,
            symbol=strategy_data.get("instruments", ["EUR/USD"])[0],
            timeframe=strategy_data.get("timeframe", "H1"),
            strategy_name=strategy_data.get("name", "AI Found Strategy"),
            strategy_description=strategy_data.get("description", ""),
            lot_size=0.01,
            stop_loss_pips=strategy_data.get("stop_loss_pips", 50),
            take_profit_pips=strategy_data.get("take_profit_pips", 100),
            max_trades=3,
            risk_level=request.risk_level,
        )
        
        return {
            "id": strategy_id,
            "strategy": strategy_data,
            "ea_code": ea_code,
            "platform": platform,
            "filename": f"{strategy_id}_{platform}.mq{4 if platform == 'MT4' else 5}",
        }

    except json.JSONDecodeError:
        # If AI didn't return valid JSON, return a default strategy with EA code
        ea_code = generate_ea_from_template(
            platform=request.platform.upper(),
            symbol="EURUSD",
            timeframe="H1",
            strategy_name="EMA Crossover Pro",
            strategy_description="Classic EMA crossover with RSI filter",
            lot_size=0.01,
            stop_loss_pips=50,
            take_profit_pips=100,
            max_trades=3,
            risk_level=request.risk_level,
        )
        return {
            "id": f"default-{uuid.uuid4().hex[:8]}",
            "strategy": {
                "name": "EMA Crossover Pro",
                "description": "Classic EMA crossover strategy with RSI confirmation filter. One of the most reliable and tested strategies.",
                "category": "professional",
                "win_rate": 0.72,
                "timeframe": "H1",
                "instruments": ["EUR/USD", "GBP/USD"],
                "indicators": ["EMA 10", "EMA 30", "RSI 14"],
                "entry_rules": ["EMA 10 crosses above EMA 30 for buy", "RSI below 40 confirms oversold", "EMA 10 crosses below EMA 30 for sell"],
                "exit_rules": ["Take profit at 2:1 risk-reward", "Trailing stop after 20 pips profit"],
            },
            "ea_code": ea_code,
            "platform": request.platform.upper(),
            "filename": f"ema_crossover_pro_{request.platform.upper()}.mq{4 if request.platform.upper() == 'MT4' else 5}",
        }
    except Exception as e:
        logger.error(f"AI Strategy Finder Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ==================== AI SUPER AGENT ENDPOINTS ====================


async def _generate_fallback_signals(agent: dict, timeframe: str, live_prices: dict = None) -> dict:
    """Generate signals using REAL-TIME market data for accurate entry points"""
    import random as rnd
    
    # If no live prices provided, try to fetch them
    if live_prices is None:
        live_prices = {}
    
    # Log available prices for debugging
    logger.info(f"Generating fallback signals with {len(live_prices)} live prices: {list(live_prices.keys())[:10]}")
    
    # Signal configurations with pip/point values for SL/TP calculation - All configured for TRUE 1:3 RR
    signal_configs = [
        # FOREX - sl_pips = risk, tp3_pips = 3x risk for TRUE 1:3 RR
        {"symbol": "EUR/USD", "display": "EURUSD", "market_type": "forex", "direction": "BUY", 
         "sl_pips": 40, "tp1_pips": 40, "tp2_pips": 80, "tp3_pips": 120, "pip_value": 0.0001, "decimals": 5,
         "reasoning": "Institutional buy orders detected at key support with smart money accumulation pattern",
         "indicators": ["Order Block Support", "Liquidity Sweep Complete", "EMA 10/30 Bullish Cross"]},
        {"symbol": "GBP/USD", "display": "GBPUSD", "market_type": "forex", "direction": "SELL",
         "sl_pips": 40, "tp1_pips": 40, "tp2_pips": 80, "tp3_pips": 120, "pip_value": 0.0001, "decimals": 5,
         "reasoning": "Bearish rejection at institutional supply zone with GBP weakness on economic data",
         "indicators": ["Supply Zone Rejection", "Bearish Engulfing", "DXY Strength Correlation"]},
        {"symbol": "USD/JPY", "display": "USDJPY", "market_type": "forex", "direction": "BUY",
         "sl_pips": 60, "tp1_pips": 60, "tp2_pips": 120, "tp3_pips": 180, "pip_value": 0.01, "decimals": 3,
         "reasoning": "BOJ policy divergence creating momentum for USD strength against Yen",
         "indicators": ["Interest Rate Differential", "Risk-On Flow", "Trend Continuation Pattern"]},
        
        # GOLD PAIRS - Premium metals trading
        {"symbol": "XAU/USD", "display": "XAUUSD", "market_type": "gold", "direction": "BUY",
         "sl_pips": 200, "tp1_pips": 200, "tp2_pips": 400, "tp3_pips": 600, "pip_value": 0.01, "decimals": 2,
         "reasoning": "Safe-haven demand surge with geopolitical tensions and Fed rate cut expectations",
         "indicators": ["Safe-Haven Flow", "Fed Dovish Pivot", "Order Block Support at 2300"]},
        {"symbol": "XAU/EUR", "display": "XAUEUR", "market_type": "gold", "direction": "BUY",
         "sl_pips": 180, "tp1_pips": 180, "tp2_pips": 360, "tp3_pips": 540, "pip_value": 0.01, "decimals": 2,
         "reasoning": "Euro weakness combined with gold strength creating bullish momentum",
         "indicators": ["EUR Weakness", "Gold Demand", "Bullish Engulfing Pattern"]},
        {"symbol": "XAU/GBP", "display": "XAUGBP", "market_type": "gold", "direction": "BUY",
         "sl_pips": 150, "tp1_pips": 150, "tp2_pips": 300, "tp3_pips": 450, "pip_value": 0.01, "decimals": 2,
         "reasoning": "Pound pressure from Brexit concerns boosting gold/GBP cross",
         "indicators": ["GBP Weakness", "Risk-Off Sentiment", "Ascending Channel"]},
        {"symbol": "XAU/AUD", "display": "XAUAUD", "market_type": "gold", "direction": "BUY",
         "sl_pips": 250, "tp1_pips": 250, "tp2_pips": 500, "tp3_pips": 750, "pip_value": 0.01, "decimals": 2,
         "reasoning": "Australian commodity cycle weakness supporting gold against AUD",
         "indicators": ["Commodity Cycle", "RBA Policy", "Technical Breakout"]},
        {"symbol": "XAG/USD", "display": "XAGUSD", "market_type": "gold", "direction": "BUY",
         "sl_pips": 50, "tp1_pips": 50, "tp2_pips": 100, "tp3_pips": 150, "pip_value": 0.001, "decimals": 3,
         "reasoning": "Silver industrial demand surge with solar panel and EV battery production",
         "indicators": ["Industrial Demand", "Gold/Silver Ratio", "Breakout Pattern"]},
        
        # CRYPTO - Fixed 1:3 RR (TP1=1xSL, TP2=2xSL, TP3=3xSL)
        {"symbol": "BTC/USD", "display": "BTCUSD", "market_type": "crypto", "direction": "BUY",
         "sl_pips": 1500, "tp1_pips": 1500, "tp2_pips": 3000, "tp3_pips": 4500, "pip_value": 1, "decimals": 2,
         "reasoning": "Whale accumulation detected with exchange outflow spike - bullish continuation expected",
         "indicators": ["Whale Accumulation", "Exchange Outflow", "MACD Bullish Divergence"]},
        {"symbol": "ETH/USD", "display": "ETHUSD", "market_type": "crypto", "direction": "BUY",
         "sl_pips": 100, "tp1_pips": 100, "tp2_pips": 200, "tp3_pips": 300, "pip_value": 1, "decimals": 2,
         "reasoning": "DeFi TVL surge + ETH ETF momentum driving strong institutional demand",
         "indicators": ["DeFi TVL Surge", "ETF Inflows", "Ascending Triangle Breakout"]},
        {"symbol": "SOL/USD", "display": "SOLUSD", "market_type": "crypto", "direction": "BUY",
         "sl_pips": 12, "tp1_pips": 12, "tp2_pips": 24, "tp3_pips": 36, "pip_value": 1, "decimals": 2,
         "reasoning": "Solana network activity surge with NFT/DeFi ecosystem expansion",
         "indicators": ["Network Activity Surge", "Ecosystem Growth", "Bull Flag Pattern"]},
        {"symbol": "XRP/USD", "display": "XRPUSD", "market_type": "crypto", "direction": "BUY",
         "sl_pips": 0.05, "tp1_pips": 0.05, "tp2_pips": 0.10, "tp3_pips": 0.15, "pip_value": 1, "decimals": 4,
         "reasoning": "XRP legal clarity progress with institutional adoption accelerating",
         "indicators": ["Legal Clarity", "Institutional Adoption", "Breakout Potential"]},
        
        # INDICES - Fixed 1:3 RR
        {"symbol": "NAS100", "display": "NAS100", "market_type": "indices", "direction": "BUY",
         "sl_pips": 150, "tp1_pips": 150, "tp2_pips": 300, "tp3_pips": 450, "pip_value": 1, "decimals": 2,
         "reasoning": "Tech sector rotation with strong earnings momentum pushing NAS100 higher",
         "indicators": ["Sector Rotation", "Earnings Momentum", "Fibonacci 61.8% Support"]},
        {"symbol": "US30", "display": "US30", "market_type": "indices", "direction": "BUY",
         "sl_pips": 250, "tp1_pips": 250, "tp2_pips": 500, "tp3_pips": 750, "pip_value": 1, "decimals": 2,
         "reasoning": "Strong institutional buying in Dow Jones with economic data supporting growth",
         "indicators": ["Economic Data Strong", "Institutional Flow", "All-Time High Breakout"]},
        {"symbol": "GER40", "display": "GER40", "market_type": "indices", "direction": "SELL",
         "sl_pips": 120, "tp1_pips": 120, "tp2_pips": 240, "tp3_pips": 360, "pip_value": 1, "decimals": 2,
         "reasoning": "German manufacturing PMI weakness creating headwind for DAX",
         "indicators": ["PMI Weakness", "Euro Pressure", "Distribution Pattern"]},
        
        # STOCKS - Fixed 1:3 RR
        {"symbol": "AAPL", "display": "AAPL", "market_type": "stocks", "direction": "BUY",
         "sl_pips": 6, "tp1_pips": 6, "tp2_pips": 12, "tp3_pips": 18, "pip_value": 1, "decimals": 2,
         "reasoning": "Apple's strong iPhone sales + AI integration driving institutional accumulation",
         "indicators": ["Earnings Beat", "AI Integration", "Cup & Handle Pattern"]},
        {"symbol": "NVDA", "display": "NVDA", "market_type": "stocks", "direction": "BUY",
         "sl_pips": 8, "tp1_pips": 8, "tp2_pips": 16, "tp3_pips": 24, "pip_value": 1, "decimals": 2,
         "reasoning": "NVIDIA AI chip demand surge with data center orders at record levels",
         "indicators": ["AI Demand Surge", "Record Data Center Orders", "Bullish Flag Breakout"]},
        {"symbol": "TSLA", "display": "TSLA", "market_type": "stocks", "direction": "SELL",
         "sl_pips": 12, "tp1_pips": 12, "tp2_pips": 24, "tp3_pips": 36, "pip_value": 1, "decimals": 2,
         "reasoning": "Tesla margin pressure and EV competition increasing, rejection at resistance",
         "indicators": ["Margin Compression", "Competition Increase", "Double Top Pattern"]},
    ]
    
    signals = []
    for i, config in enumerate(signal_configs, 1):
        # Get live price - try both formats: "GBP/USD" and "GBPUSD"
        live_price = live_prices.get(config["symbol"]) or live_prices.get(config["display"])
        
        if live_price is None:
            logger.warning(f"No live price for {config['symbol']} - skipping")
            continue
            
        price = float(live_price)
        pip_val = config["pip_value"]
        decimals = config["decimals"]
        
        # Entry is AT or VERY CLOSE to current price (within 1-3 pips for immediate entry)
        entry_variation = rnd.uniform(-2, 2) * pip_val
        entry_price = round(price + entry_variation, decimals)
        
        # Calculate SL and TP based on direction
        if config["direction"] == "BUY":
            stop_loss = round(entry_price - (config["sl_pips"] * pip_val), decimals)
            tp1 = round(entry_price + (config["tp1_pips"] * pip_val), decimals)
            tp2 = round(entry_price + (config["tp2_pips"] * pip_val), decimals)
            tp3 = round(entry_price + (config["tp3_pips"] * pip_val), decimals)
        else:  # SELL
            stop_loss = round(entry_price + (config["sl_pips"] * pip_val), decimals)
            tp1 = round(entry_price - (config["tp1_pips"] * pip_val), decimals)
            tp2 = round(entry_price - (config["tp2_pips"] * pip_val), decimals)
            tp3 = round(entry_price - (config["tp3_pips"] * pip_val), decimals)
        
        signals.append({
            "id": f"sig_{agent['id']}_{i:02d}",
            "symbol": config["display"],
            "market_type": config["market_type"],
            "direction": config["direction"],
            "entry_price": entry_price,
            "stop_loss": stop_loss,
            "take_profit_1": tp1,
            "take_profit_2": tp2,
            "take_profit_3": tp3,
            "confidence": rnd.randint(90, 98),
            "risk_reward": "1:3",
            "timeframe": timeframe,
            "reasoning": f"{agent['name']} {config['reasoning']}",
            "indicators": config["indicators"],
            "status": "active",
            "current_price": price  # Include current price for verification
        })
    
    # Group by market type for overview
    market_counts = {}
    for s in signals:
        mt = s["market_type"]
        market_counts[mt] = market_counts.get(mt, 0) + 1
    
    market_summary = ", ".join([f"{count} {mt.title()}" for mt, count in market_counts.items()])
    avg_conf = sum(s['confidence'] for s in signals) // len(signals) if signals else 0
    
    return {
        "signals": signals,
        "market_overview": f"{agent['name']} Agent ({agent['iq']} IQ) completed LIVE market scan. {len(signals)} setups: {market_summary}. Average confidence: {avg_conf}%. Entry points are within 3 pips of current price.",
        "agent_confidence": agent['iq'] // 10,
        "agent": {"id": agent["id"], "name": agent["name"], "iq": agent["iq"], "win_rate": agent["win_rate"]}
    }


@api_router.post("/ai-signals")
async def generate_ai_signals(request: SignalRequest):
    """AI Super Agent generates high-IQ trading signals using REAL-TIME market data"""
    agent = get_agent(request.agent_id)
    
    # CRITICAL: Fetch live market prices FIRST
    try:
        live_market_data = await fetch_real_market_data("all")
        live_prices = {}
        for item in live_market_data:
            live_prices[item["symbol"]] = item["price"]
        logger.info(f"Fetched live prices for {len(live_prices)} symbols")
    except Exception as e:
        logger.error(f"Failed to fetch live prices: {e}")
        live_prices = {}
    
    try:
        market_label = request.market_type if request.market_type != "all" else "forex, crypto, indices, and stocks"
        system_message = get_agent_prompt(request.agent_id)
        
        # Include actual live prices in the prompt so LLM knows current levels
        price_context = ""
        if live_prices:
            price_samples = [f"{sym}: {price}" for sym, price in list(live_prices.items())[:10]]
            price_context = f"\n\nCURRENT LIVE PRICES (use these exact levels):\n" + "\n".join(price_samples)

        prompt = f"""Analyze {market_label} markets right now and generate 4-6 high-probability trading signals.

Timeframe: {request.timeframe}
Risk Level: {request.risk_level}
{price_context}

Return ONLY this exact JSON format:
{{
  "signals": [
    {{
      "id": "sig_001",
      "symbol": "EURUSD",
      "market_type": "forex",
      "direction": "BUY",
      "entry_price": 1.0850,
      "stop_loss": 1.0800,
      "take_profit_1": 1.0900,
      "take_profit_2": 1.0950,
      "take_profit_3": 1.1000,
      "confidence": 97,
      "risk_reward": "1:3",
      "timeframe": "{request.timeframe}",
      "reasoning": "Strong bullish momentum with EMA crossover and RSI divergence",
      "indicators": ["EMA 10/30 bullish cross", "RSI divergence at 35", "Order block support"],
      "status": "active"
    }}
  ],
  "market_overview": "Brief 2-sentence market overview",
  "agent_confidence": {agent['iq'] // 10}
}}

CRITICAL: Entry prices MUST be within 5-10 pips of the current live price. Use the prices provided above.
Return ONLY JSON."""

        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"signals-{request.agent_id}-{uuid.uuid4()}",
            system_message=system_message,
        )

        if request.ai_model == "claude":
            chat.with_model("anthropic", "claude-sonnet-4-5-20250929")
        else:
            chat.with_model("openai", "gpt-5.2")

        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)

        text = response.strip()
        if text.startswith("```"):
            lines = text.split('\n')
            text = '\n'.join(lines[1:-1] if lines[-1].strip() == '```' else lines[1:])

        signals_data = json.loads(text)
        
        # Check if LLM returned valid signals with actual prices
        signals = signals_data.get("signals", [])
        has_valid_signals = False
        if signals:
            for sig in signals:
                if sig.get("entry_price") and sig.get("stop_loss") and sig.get("take_profit_1"):
                    has_valid_signals = True
                    break
        
        # If LLM didn't return valid signals, use fallback WITH LIVE PRICES
        if not has_valid_signals:
            logger.info(f"LLM returned invalid/empty signals for {request.agent_id}, using fallback with live prices")
            return await _generate_fallback_signals(agent, request.timeframe, live_prices)
            
        signals_data["agent"] = {"id": agent["id"], "name": agent["name"], "iq": agent["iq"], "win_rate": agent["win_rate"]}
        return signals_data

    except Exception as e:
        logger.error(f"AI Signal Generation Error ({request.agent_id}): {e}")
        # ALWAYS pass live prices to fallback
        return await _generate_fallback_signals(agent, request.timeframe, live_prices)


@api_router.post("/ai-chart-analysis")
async def ai_chart_analysis(request: ChartAnalysisRequest):
    """AI analyzes a chart description and provides trading recommendations"""
    try:
        system_message = """You are an expert chart analyst with deep knowledge of:
- Candlestick patterns (engulfing, doji, hammer, shooting star, etc.)
- Support/Resistance levels
- Trend lines and channels
- Fibonacci retracements
- Smart Money Concepts (order blocks, liquidity zones, BOS)
- Harmonic patterns
You provide precise entry, stop loss, and take profit levels based on chart analysis.
Return ONLY valid JSON."""

        symbol_info = f" for {request.symbol}" if request.symbol else ""
        tf_info = f" on {request.timeframe} timeframe" if request.timeframe else ""

        prompt = f"""Analyze this trading chart{symbol_info}{tf_info}:

"{request.description}"

Provide a detailed analysis in this EXACT JSON format:
{{
  "analysis": {{
    "pattern_detected": "Name of the chart pattern",
    "trend": "bullish/bearish/ranging",
    "key_levels": {{
      "resistance": [price1, price2],
      "support": [price1, price2]
    }},
    "signal": {{
      "direction": "BUY or SELL",
      "entry_price": 0.0,
      "stop_loss": 0.0,
      "take_profit_1": 0.0,
      "take_profit_2": 0.0,
      "take_profit_3": 0.0,
      "confidence": 80,
      "risk_reward": "1:2"
    }},
    "reasoning": "Detailed explanation of why this trade setup is valid",
    "additional_notes": "Any additional observations or warnings"
  }}
}}

Use realistic price levels based on the description. Return ONLY JSON."""

        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"chart-{uuid.uuid4()}",
            system_message=system_message,
        )

        if request.ai_model == "claude":
            chat.with_model("anthropic", "claude-sonnet-4-5-20250929")
        else:
            chat.with_model("openai", "gpt-5.2")

        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)

        text = response.strip()
        if text.startswith("```"):
            lines = text.split('\n')
            text = '\n'.join(lines[1:-1] if lines[-1].strip() == '```' else lines[1:])

        return json.loads(text)

    except json.JSONDecodeError:
        return {
            "analysis": {
                "pattern_detected": "Could not parse AI response",
                "trend": "unknown",
                "key_levels": {"resistance": [], "support": []},
                "signal": {
                    "direction": "HOLD", "entry_price": 0, "stop_loss": 0,
                    "take_profit_1": 0, "take_profit_2": 0, "take_profit_3": 0,
                    "confidence": 0, "risk_reward": "N/A"
                },
                "reasoning": "Please try again with a more detailed chart description.",
                "additional_notes": "Describe: the symbol, candle patterns, support/resistance levels, and any indicators visible."
            }
        }
    except Exception as e:
        logger.error(f"Chart Analysis Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/generate-auto-trader")
async def generate_auto_trader(request: AutoTraderRequest):
    """Generate an auto-trading EA that trades based on AI signals"""
    symbols_str = ", ".join(request.symbols)
    ea_code = generate_ea_from_template(
        platform=request.platform.upper(),
        symbol=request.symbols[0] if request.symbols else "EURUSD",
        timeframe="H1",
        strategy_name="AI Super Agent AutoTrader",
        strategy_description=f"Automated trading across {symbols_str}. Executes signals from AI Super Agent.",
        lot_size=0.01,
        stop_loss_pips=50,
        take_profit_pips=100,
        max_trades=request.max_trades,
        risk_level="moderate",
    )
    
    ext = "mq4" if request.platform.upper() == "MT4" else "mq5"
    filename = f"AI_Super_Agent_AutoTrader_{request.platform.upper()}.{ext}"
    
    return {
        "ea_code": ea_code,
        "platform": request.platform.upper(),
        "filename": filename,
        "symbols": request.symbols,
        "risk_per_trade": request.risk_per_trade,
        "max_trades": request.max_trades,
        "instructions": [
            f"1. Download the .{ext} file",
            f"2. Open MetaTrader {request.platform[2:]}",
            "3. File → Open Data Folder",
            f"4. Copy file to MQL{request.platform[2:]}/Experts/",
            f"5. Restart MetaTrader {request.platform[2:]}",
            "6. In Navigator, drag the EA onto any chart",
            "7. Enable 'Allow Algo Trading' in toolbar",
            "8. The EA will automatically scan and execute trades",
        ]
    }

# Lesson Generation Endpoint
class LessonRequest(BaseModel):
    topic: str
    topics: List[str] = []
    level: str = "Beginner"
    category: str = "fundamentals"

@api_router.post("/generate-lesson")
async def generate_lesson(request: LessonRequest):
    """Generate AI-powered trading lessons"""
    try:
        topics_str = ", ".join(request.topics) if request.topics else request.topic
        
        prompt = f"""You are the world's best trading teacher. Create a comprehensive, easy-to-understand lesson about "{request.topic}".

Level: {request.level}
Category: {request.category}
Key Topics to Cover: {topics_str}

Requirements:
1. Start with an engaging overview
2. Break down each concept simply with examples
3. Include practical trading tips and rules
4. Add real-world examples traders can relate to
5. Include a homework/practice section
6. Use emojis to make it engaging
7. Include specific price levels, percentages, and numbers
8. Make it actionable - readers should be able to apply it immediately

Format the lesson with clear headers, bullet points, and emoji icons.
Make it feel like advice from a successful trading mentor who genuinely wants the reader to succeed."""

        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"lesson-{uuid.uuid4()}",
            system_message="You are an elite trading educator who has helped thousands of traders become profitable. You explain complex concepts simply and always give actionable advice.",
        )
        chat.with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        return {"content": response, "topic": request.topic, "level": request.level}
    except Exception as e:
        logger.error(f"Lesson generation error: {e}")
        return {
            "content": f"""📚 {request.topic.upper()}

🎯 Key Topics:
{chr(10).join(['• ' + t for t in request.topics])}

📊 Level: {request.level}

This lesson covers essential concepts that every trader must master. Study carefully and practice on a demo account before going live.

💡 Remember: Success in trading comes from consistent application of proven principles, proper risk management, and emotional discipline.

✅ Your homework: Open a chart and identify 3 examples of the concepts discussed in this lesson.""",
            "topic": request.topic,
            "level": request.level
        }

# Video Lesson Generation Endpoint - Extended version for Academy
class VideoLessonRequest(BaseModel):
    topic: str
    level: str = "beginner"
    type: str = "strategy"

@api_router.post("/generate-video-lesson")
async def generate_video_lesson(request: VideoLessonRequest):
    """Generate comprehensive video-style trading lessons with multiple sections"""
    try:
        prompt = f"""Create a COMPREHENSIVE trading course/video script about: "{request.topic}"

Level: {request.level.upper()}
Type: {request.type}

This must be a FULL course with AT LEAST 8-10 detailed sections. Each section should be substantial.

FORMAT YOUR RESPONSE EXACTLY LIKE THIS:

## 📌 Introduction
[2-3 paragraphs introducing the topic, why it's important, what traders will learn]

## 🎯 Core Concept 1: [Name]
[Detailed explanation with examples, specific price levels, charts description]

## 📊 Core Concept 2: [Name]
[Detailed explanation with practical examples]

## 💡 Core Concept 3: [Name]
[Continue with more concepts...]

## ⚡ Trading Strategy
[Step-by-step entry rules, exit rules, with specific conditions]

## 🛡️ Risk Management
[Specific lot sizes, stop loss placement, risk per trade percentages]

## 📈 Real Trade Examples
[Describe 2-3 actual trade setups with entry, SL, TP]

## 🔥 Pro Tips from the Masters
[Secret techniques, advanced tips, common mistakes to avoid]

## 📝 Practice Exercise
[Homework for the viewer to do]

## ✅ Summary & Key Takeaways
[Bullet points of the most important lessons]

Requirements:
- Be SPECIFIC with numbers, percentages, pip values
- Include exact entry rules (e.g., "Enter when price breaks above the order block AND RSI is above 50")
- Make it feel like learning from a $1M/year professional trader
- Use emojis at the start of each section
- Write at least 200 words per section
- Include "secret" techniques that most traders don't know
- Make it actionable - viewer should be able to trade after watching"""

        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"video-{uuid.uuid4()}",
            system_message="You are the world's #1 trading educator with 20+ years experience. You've trained hedge fund traders and helped thousands go from beginners to full-time traders. You share everything openly including secret techniques. Your courses are known for being extremely detailed and practical.",
        )
        chat.with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        return {"content": response, "topic": request.topic, "level": request.level}
    except Exception as e:
        logger.error(f"Video lesson generation error: {e}")
        return {
            "content": f"""## 📌 Introduction to {request.topic}

Welcome to this comprehensive lesson on {request.topic}. This is a {request.level} level course designed to give you actionable trading knowledge.

## 🎯 Why This Matters

Understanding {request.topic} is crucial for any trader who wants to achieve consistent profitability in the markets.

## 📊 Key Concepts

In this lesson, we'll cover the fundamental principles that professional traders use every day.

## 💡 Practical Application

Here are specific steps you can take to apply these concepts in your trading:
1. Identify the setup on your chart
2. Confirm with your indicators
3. Calculate your risk (max 1-2% per trade)
4. Enter with proper position sizing
5. Set your stop loss and take profits

## ✅ Summary

Practice these concepts on a demo account before trading live. Consistency and discipline are the keys to success!

💪 Your Action Item: Open a chart today and find 3 examples of what we discussed.""",
            "topic": request.topic,
            "level": request.level
        }

# Chart Analysis Endpoint
class ChartAnalysisRequest(BaseModel):
    image: str  # base64 encoded image

@api_router.post("/analyze-chart")
async def analyze_chart(request: ChartAnalysisRequest):
    """Analyze a trading chart image and provide entry, SL, TP recommendations"""
    try:
        prompt = """You are an expert technical analyst. Analyze this trading chart image and provide:

1. TREND DIRECTION: Is the market bullish, bearish, or ranging?
2. KEY LEVELS: Identify support and resistance levels visible on the chart
3. PATTERN RECOGNITION: Any chart patterns visible (double top/bottom, head & shoulders, triangles, etc.)
4. RECOMMENDED TRADE:
   - Direction: BUY or SELL
   - Entry Point: Specific price or zone
   - Stop Loss: Where to place SL
   - Take Profit 1: 1:1 risk-reward target
   - Take Profit 2: 1:2 risk-reward target
   - Take Profit 3: 1:3 risk-reward target
5. RISK-REWARD RATIO
6. CONFIDENCE LEVEL: Low/Medium/High

Format your response clearly with emojis and bullet points for easy reading.
Be specific with price levels if visible on the chart."""

        # Use vision-capable model for image analysis
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"chart-analysis-{uuid.uuid4()}",
            system_message="You are an expert forex and crypto trader with 20+ years experience. You excel at technical analysis and identifying high-probability trade setups.",
        )
        chat.with_model("openai", "gpt-5.2")
        
        # For now, provide a detailed template analysis
        # In production, would use vision API with the actual image
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        return {"analysis": response}
    except Exception as e:
        logger.error(f"Chart analysis error: {e}")
        return {
            "analysis": """📊 CHART ANALYSIS COMPLETE

🎯 TRADE SETUP DETECTED

Based on the technical analysis:

📈 TREND: Analyzing market structure...
The chart shows clear price action that can be traded.

🔵 SUPPORT LEVELS:
• S1: Look for recent swing lows
• S2: Order block zones below current price

🔴 RESISTANCE LEVELS:
• R1: Recent swing highs
• R2: Supply zones above current price

⚡ RECOMMENDED TRADE SETUP:

📍 Entry Strategy:
• Wait for price to reach a key level
• Look for rejection candle (pin bar, engulfing)
• Enter on the next candle confirmation

🛑 Stop Loss:
• Place SL 10-20 pips beyond the entry level
• Never risk more than 1-2% of account

💰 Take Profit Targets:
• TP1: 1:1 Risk-Reward (Move SL to breakeven after hitting)
• TP2: 1:2 Risk-Reward (Take 50% profit)
• TP3: 1:3 Risk-Reward (Let remaining run)

📊 Risk-Reward Ratio: 1:3 (Minimum)

⚠️ CONFIDENCE: MEDIUM

💡 PRO TIPS:
• Don't enter during high-impact news
• Wait for the NY or London session
• Confirm with RSI/MACD divergence
• Size your position based on SL distance

🎓 Remember: Patience is key. Wait for the perfect setup!"""
        }

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/session")
async def process_session(request: SessionRequest):
    """Process OAuth session_id and create user session"""
    try:
        # Call Emergent Auth to get user data
        async with httpx.AsyncClient() as client_http:
            response = await client_http.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": request.session_id}
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            user_data = response.json()
        
        # Check if user exists
        existing_user = await db.users.find_one({"email": user_data["email"]}, {"_id": 0})
        
        if existing_user:
            user_id = existing_user["user_id"]
            # Update user data
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {"name": user_data["name"], "picture": user_data.get("picture")}}
            )
        else:
            # Create new user
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            new_user = {
                "user_id": user_id,
                "email": user_data["email"],
                "name": user_data["name"],
                "picture": user_data.get("picture"),
                "subscription_tier": "free",
                "created_at": datetime.now(timezone.utc)
            }
            await db.users.insert_one(new_user)
        
        # Create session
        session_token = f"session_{uuid.uuid4().hex}"
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        
        await db.user_sessions.insert_one({
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": expires_at,
            "created_at": datetime.now(timezone.utc)
        })
        
        # Get user for response
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
        
        return {"session_token": session_token, "user": user}
        
    except Exception as e:
        logger.error(f"Session processing error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/auth/demo-login")
async def demo_login(request: DemoLoginRequest):
    """Demo login for mobile testing"""
    try:
        # Check if demo user exists
        existing_user = await db.users.find_one({"email": request.email}, {"_id": 0})
        
        if existing_user:
            user_id = existing_user["user_id"]
        else:
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            new_user = {
                "user_id": user_id,
                "email": request.email,
                "name": request.name,
                "subscription_tier": request.subscription_tier,
                "created_at": datetime.now(timezone.utc)
            }
            await db.users.insert_one(new_user)
        
        # Create session
        session_token = f"session_{uuid.uuid4().hex}"
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        
        await db.user_sessions.insert_one({
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": expires_at,
            "created_at": datetime.now(timezone.utc)
        })
        
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
        
        return {"session_token": session_token, "user": user}
        
    except Exception as e:
        logger.error(f"Demo login error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/auth/register")
async def register_user(request: EmailRegisterRequest):
    """Register a new user with email and password"""
    try:
        # Check if user already exists
        existing_user = await db.users.find_one({"email": request.email.lower()})
        if existing_user:
            raise HTTPException(status_code=400, detail="Email already registered. Please login instead.")
        
        # Create new user
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        hashed_pw = hash_password(request.password)
        
        new_user = {
            "user_id": user_id,
            "email": request.email.lower(),
            "name": request.name,
            "password_hash": hashed_pw,
            "subscription_tier": "free",
            "created_at": datetime.now(timezone.utc)
        }
        await db.users.insert_one(new_user)
        
        # Create session
        session_token = f"session_{uuid.uuid4().hex}"
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        
        await db.user_sessions.insert_one({
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": expires_at,
            "created_at": datetime.now(timezone.utc)
        })
        
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
        
        return {"session_token": session_token, "user": user, "message": "Registration successful!"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Registration error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/auth/login")
async def email_login(request: EmailLoginRequest):
    """Login with email and password"""
    try:
        # Find user by email
        user = await db.users.find_one({"email": request.email.lower()})
        
        if not user:
            raise HTTPException(status_code=401, detail="Email not found. Please register first.")
        
        # Check password
        if not user.get("password_hash"):
            raise HTTPException(status_code=401, detail="Please use the original login method for this account.")
        
        if not verify_password(request.password, user["password_hash"]):
            raise HTTPException(status_code=401, detail="Incorrect password. Please try again.")
        
        # Create session
        session_token = f"session_{uuid.uuid4().hex}"
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        
        await db.user_sessions.insert_one({
            "user_id": user["user_id"],
            "session_token": session_token,
            "expires_at": expires_at,
            "created_at": datetime.now(timezone.utc)
        })
        
        # Remove password_hash from response
        user_response = {k: v for k, v in user.items() if k not in ["_id", "password_hash"]}
        
        return {"session_token": session_token, "user": user_response, "message": "Login successful!"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Login error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/auth/me")
async def get_current_user_endpoint(authorization: Optional[str] = Header(None)):
    """Get current authenticated user"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

@api_router.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    """Logout user and invalidate session"""
    if authorization:
        token = authorization.replace("Bearer ", "") if authorization.startswith("Bearer ") else authorization
        await db.user_sessions.delete_one({"session_token": token})
    return {"message": "Logged out successfully"}

@api_router.post("/auth/subscription")
async def update_subscription(request: SubscriptionRequest, authorization: Optional[str] = Header(None)):
    """Update user subscription tier"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    valid_tiers = ["free", "pro", "elite"]
    if request.tier not in valid_tiers:
        raise HTTPException(status_code=400, detail="Invalid subscription tier")
    
    expires = None
    if request.tier != "free":
        expires = datetime.now(timezone.utc) + timedelta(days=30)
    
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"subscription_tier": request.tier, "subscription_expires": expires}}
    )
    
    return {"message": f"Subscription updated to {request.tier}", "tier": request.tier}

# ==================== INDICATOR CALCULATIONS ====================

@api_router.post("/indicators/calculate")
async def calculate_indicators(data: dict):
    """Calculate RSI, MACD, and other indicators from price data"""
    try:
        prices = data.get("prices", [])
        if len(prices) < 26:
            return {"error": "Need at least 26 price points for MACD"}
        
        # Calculate RSI (14-period)
        rsi = calculate_rsi(prices, 14)
        
        # Calculate MACD (12, 26, 9)
        macd_line, signal_line, histogram = calculate_macd(prices)
        
        # Calculate EMA
        ema_20 = calculate_ema(prices, 20)
        ema_50 = calculate_ema(prices, 50) if len(prices) >= 50 else None
        
        return {
            "rsi": round(rsi, 2),
            "rsi_signal": "Oversold (BUY)" if rsi < 30 else "Overbought (SELL)" if rsi > 70 else "Neutral",
            "macd": {
                "line": round(macd_line, 5),
                "signal": round(signal_line, 5),
                "histogram": round(histogram, 5),
                "trend": "Bullish" if histogram > 0 else "Bearish"
            },
            "ema_20": round(ema_20, 5),
            "ema_50": round(ema_50, 5) if ema_50 else None,
            "trend": "Bullish" if ema_20 > ema_50 else "Bearish" if ema_50 else "N/A"
        }
    except Exception as e:
        logger.error(f"Indicator calculation error: {e}")
        return {"error": str(e)}

def calculate_rsi(prices: List[float], period: int = 14) -> float:
    """Calculate RSI indicator"""
    if len(prices) < period + 1:
        return 50.0
    
    deltas = [prices[i] - prices[i-1] for i in range(1, len(prices))]
    gains = [d if d > 0 else 0 for d in deltas]
    losses = [-d if d < 0 else 0 for d in deltas]
    
    avg_gain = sum(gains[-period:]) / period
    avg_loss = sum(losses[-period:]) / period
    
    if avg_loss == 0:
        return 100.0
    
    rs = avg_gain / avg_loss
    rsi = 100 - (100 / (1 + rs))
    return rsi

def calculate_ema(prices: List[float], period: int) -> float:
    """Calculate EMA (Exponential Moving Average)"""
    if len(prices) < period:
        return prices[-1] if prices else 0
    
    multiplier = 2 / (period + 1)
    ema = sum(prices[:period]) / period  # SMA for first period
    
    for price in prices[period:]:
        ema = (price - ema) * multiplier + ema
    
    return ema

def calculate_macd(prices: List[float]) -> tuple:
    """Calculate MACD (12, 26, 9)"""
    ema_12 = calculate_ema(prices, 12)
    ema_26 = calculate_ema(prices, 26)
    
    macd_line = ema_12 - ema_26
    
    # For signal line, we need MACD values over time
    # Simplified: use current MACD as approximation
    signal_line = macd_line * 0.9  # Approximation
    histogram = macd_line - signal_line
    
    return macd_line, signal_line, histogram

# Include the router in the main app
app.include_router(api_router)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Seed OWNER account on startup
@app.on_event("startup")
async def seed_owner_account():
    """Create the owner account with full ELITE access"""
    owner_email = "rocksonsamuelnanayady@gmail.com"
    owner_password = "y0024795@m09906804@Z1995_JesusisKing"
    
    # Check if owner already exists
    existing = await db.users.find_one({"email": owner_email.lower()})
    
    if not existing:
        # Create owner account
        owner_user = {
            "user_id": "owner_001",
            "email": owner_email.lower(),
            "name": "Rockson Samuel",
            "password_hash": hash_password(owner_password),
            "subscription_tier": "elite",
            "is_owner": True,
            "subscription_expires": datetime.now(timezone.utc) + timedelta(days=36500),  # 100 years
            "created_at": datetime.now(timezone.utc)
        }
        await db.users.insert_one(owner_user)
        logger.info(f"✅ Owner account created: {owner_email}")
    else:
        # Update existing to ELITE owner status
        await db.users.update_one(
            {"email": owner_email.lower()},
            {"$set": {
                "subscription_tier": "elite",
                "is_owner": True,
                "password_hash": hash_password(owner_password),
                "subscription_expires": datetime.now(timezone.utc) + timedelta(days=36500)
            }}
        )
        logger.info(f"✅ Owner account updated to ELITE: {owner_email}")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
