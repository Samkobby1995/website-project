"""
Real-time market data module using yfinance.
Implements caching to avoid excessive API calls.
Falls back to last known data or mock data if fetch fails.
"""
import yfinance as yf
import pandas as pd
import asyncio
import time
import logging
import random
from typing import List, Dict, Optional
from datetime import datetime

logger = logging.getLogger(__name__)

# Cache settings
CACHE_TTL = 60  # seconds
_cache: Dict[str, dict] = {}
_last_fetch_time: float = 0

# Symbol mappings: display_symbol -> yfinance_ticker
FOREX_SYMBOLS = {
    "EUR/USD": "EURUSD=X",
    "GBP/USD": "GBPUSD=X",
    "USD/JPY": "USDJPY=X",
    "USD/CHF": "USDCHF=X",
    "AUD/USD": "AUDUSD=X",
    "USD/CAD": "USDCAD=X",
    "NZD/USD": "NZDUSD=X",
    "EUR/GBP": "EURGBP=X",
}

CRYPTO_SYMBOLS = {
    "BTC/USD": "BTC-USD",
    "ETH/USD": "ETH-USD",
    "XRP/USD": "XRP-USD",
    "SOL/USD": "SOL-USD",
    "BNB/USD": "BNB-USD",
    "ADA/USD": "ADA-USD",
    "DOGE/USD": "DOGE-USD",
}

INDICES_SYMBOLS = {
    "US30": "^DJI",
    "SPX500": "^GSPC",
    "NAS100": "^IXIC",
    "UK100": "^FTSE",
    "GER40": "^GDAXI",
}

STOCK_SYMBOLS = {
    "AAPL": "AAPL",
    "GOOGL": "GOOGL",
    "MSFT": "MSFT",
    "AMZN": "AMZN",
    "TSLA": "TSLA",
    "NVDA": "NVDA",
    "META": "META",
}

SYMBOL_NAMES = {
    "EUR/USD": "Euro/US Dollar",
    "GBP/USD": "British Pound/US Dollar",
    "USD/JPY": "US Dollar/Japanese Yen",
    "USD/CHF": "US Dollar/Swiss Franc",
    "AUD/USD": "Australian Dollar/US Dollar",
    "USD/CAD": "US Dollar/Canadian Dollar",
    "NZD/USD": "New Zealand Dollar/US Dollar",
    "EUR/GBP": "Euro/British Pound",
    "BTC/USD": "Bitcoin/US Dollar",
    "ETH/USD": "Ethereum/US Dollar",
    "XRP/USD": "Ripple/US Dollar",
    "SOL/USD": "Solana/US Dollar",
    "BNB/USD": "Binance Coin/US Dollar",
    "ADA/USD": "Cardano/US Dollar",
    "DOGE/USD": "Dogecoin/US Dollar",
    "US30": "Dow Jones Industrial Average",
    "SPX500": "S&P 500 Index",
    "NAS100": "NASDAQ Composite",
    "UK100": "FTSE 100 Index",
    "GER40": "DAX 40 Index",
    "AAPL": "Apple Inc.",
    "GOOGL": "Alphabet Inc.",
    "MSFT": "Microsoft Corp.",
    "AMZN": "Amazon.com Inc.",
    "TSLA": "Tesla Inc.",
    "NVDA": "NVIDIA Corp.",
    "META": "Meta Platforms Inc.",
}


def _fetch_yfinance_data(tickers: List[str]) -> Dict:
    """Synchronous function to fetch REAL-TIME data from yfinance"""
    try:
        # Use 1-minute intervals for the most recent prices
        data = yf.download(
            tickers=tickers,
            period="1d",
            interval="1m",  # Changed to 1-minute intervals for real-time prices
            group_by="ticker",
            progress=False,
            threads=True,
        )
        return data
    except Exception as e:
        logger.error(f"yfinance download error: {e}")
        return None


def _parse_ticker_data(data, ticker: str, display_symbol: str, market_type: str) -> Optional[dict]:
    """Parse yfinance data for a single ticker - handles both 1m and daily intervals"""
    import math
    try:
        if data is None or data.empty:
            return None

        # Check if data has MultiIndex columns (multiple tickers)
        if isinstance(data.columns, pd.MultiIndex):
            # Get level values - ticker is in level 0 for multi-ticker downloads
            level0_values = data.columns.get_level_values(0).unique().tolist()
            
            if ticker in level0_values:
                # Ticker is in level 0 - access as data[ticker]['Close']
                df = data[ticker]
                if df.empty:
                    return None
                current_close = float(df['Close'].iloc[-1])
                prev_close = float(df['Close'].iloc[-2]) if len(df) > 1 else current_close
                high = float(df['High'].iloc[-1])
                low = float(df['Low'].iloc[-1])
                volume = float(df['Volume'].iloc[-1]) if 'Volume' in df.columns else 0
            else:
                return None
        else:
            # Single ticker - columns are flat
            if 'Close' not in data.columns:
                return None
            current_close = float(data['Close'].iloc[-1])
            prev_close = float(data['Close'].iloc[-2]) if len(data) > 1 else current_close
            high = float(data['High'].iloc[-1]) if 'High' in data.columns else current_close
            low = float(data['Low'].iloc[-1]) if 'Low' in data.columns else current_close
            volume = float(data['Volume'].iloc[-1]) if 'Volume' in data.columns else 0
        
        # Check for NaN or Inf values
        if math.isnan(current_close) or math.isinf(current_close):
            return None
        if math.isnan(prev_close) or math.isinf(prev_close):
            prev_close = current_close
        if math.isnan(high) or math.isinf(high):
            high = current_close
        if math.isnan(low) or math.isinf(low):
            low = current_close
        if math.isnan(volume) or math.isinf(volume):
            volume = 0
            
        change = current_close - prev_close
        change_pct = (change / prev_close * 100) if prev_close != 0 else 0

        # Format based on market type
        if market_type == "forex":
            price = round(current_close, 5)
            change = round(change, 5)
        elif market_type == "crypto":
            price = round(current_close, 2) if current_close > 1 else round(current_close, 6)
            change = round(change, 2) if current_close > 1 else round(change, 6)
        else:
            price = round(current_close, 2)
            change = round(change, 2)

        return {
            "symbol": display_symbol,
            "name": SYMBOL_NAMES.get(display_symbol, display_symbol),
            "price": price,
            "change": change,
            "change_percent": round(change_pct, 2),
            "high": round(high, 5) if market_type == "forex" else round(high, 2),
            "low": round(low, 5) if market_type == "forex" else round(low, 2),
            "volume": f"{int(volume):,}" if volume else "N/A",
            "market_type": market_type,
        }
    except Exception as e:
        logger.warning(f"Error parsing {ticker}: {e}")
        return None


async def fetch_real_market_data(market_type: Optional[str] = None) -> List[dict]:
    """Fetch real market data with caching"""
    global _cache, _last_fetch_time

    cache_key = market_type or "all"
    now = time.time()

    # Return cached data if fresh
    if cache_key in _cache and (now - _last_fetch_time) < CACHE_TTL:
        return _cache[cache_key]

    # Build ticker list based on market type
    symbol_maps = {}
    if market_type is None or market_type == "all":
        symbol_maps = {
            "forex": FOREX_SYMBOLS,
            "crypto": CRYPTO_SYMBOLS,
            "indices": INDICES_SYMBOLS,
            "stock": STOCK_SYMBOLS,
        }
    elif market_type == "forex":
        symbol_maps = {"forex": FOREX_SYMBOLS}
    elif market_type == "crypto":
        symbol_maps = {"crypto": CRYPTO_SYMBOLS}
    elif market_type == "indices":
        symbol_maps = {"indices": INDICES_SYMBOLS}
    elif market_type == "stock":
        symbol_maps = {"stock": STOCK_SYMBOLS}

    # Collect all tickers
    all_tickers = []
    ticker_to_info = {}
    for mtype, symbols in symbol_maps.items():
        for display_sym, yf_ticker in symbols.items():
            all_tickers.append(yf_ticker)
            ticker_to_info[yf_ticker] = (display_sym, mtype)

    if not all_tickers:
        return []

    # Fetch data in thread pool (yfinance is synchronous)
    try:
        data = await asyncio.to_thread(_fetch_yfinance_data, all_tickers)

        instruments = []
        for yf_ticker, (display_sym, mtype) in ticker_to_info.items():
            parsed = _parse_ticker_data(data, yf_ticker, display_sym, mtype)
            if parsed:
                instruments.append(parsed)

        if instruments:
            _cache[cache_key] = instruments
            _last_fetch_time = now
            # Also cache "all" when we fetch all
            if market_type is None or market_type == "all":
                _cache["all"] = instruments
                for mtype in symbol_maps:
                    _cache[mtype] = [i for i in instruments if i["market_type"] == mtype]
            return instruments

    except Exception as e:
        logger.error(f"Failed to fetch real market data: {e}")

    # Fall back to cached data or generate mock
    if cache_key in _cache:
        return _cache[cache_key]

    return generate_fallback_data(market_type)


def generate_fallback_data(market_type: Optional[str] = None) -> List[dict]:
    """Generate realistic fallback data when API fails"""
    instruments = []

    fallback_prices = {
        "forex": [
            ("EUR/USD", 1.0856), ("GBP/USD", 1.2734), ("USD/JPY", 149.82),
            ("USD/CHF", 0.8845), ("AUD/USD", 0.6523), ("USD/CAD", 1.3678),
        ],
        "crypto": [
            ("BTC/USD", 87845.32), ("ETH/USD", 3456.78), ("XRP/USD", 2.1234),
            ("SOL/USD", 145.67), ("BNB/USD", 612.45), ("DOGE/USD", 0.1823),
        ],
        "indices": [
            ("US30", 42856.78), ("SPX500", 5834.56), ("NAS100", 18567.89),
            ("UK100", 8234.56), ("GER40", 22456.78),
        ],
        "stock": [
            ("AAPL", 217.45), ("GOOGL", 178.34), ("MSFT", 425.67),
            ("AMZN", 205.23), ("TSLA", 275.67), ("NVDA", 134.56),
        ],
    }

    types_to_gen = [market_type] if market_type and market_type != "all" else fallback_prices.keys()

    for mtype in types_to_gen:
        if mtype not in fallback_prices:
            continue
        for symbol, base_price in fallback_prices[mtype]:
            change_factor = 0.005 if mtype == "forex" else 0.02
            change = round(random.uniform(-base_price * change_factor, base_price * change_factor), 5 if mtype == "forex" else 2)
            price = round(base_price + change, 5 if mtype == "forex" else 2)
            instruments.append({
                "symbol": symbol,
                "name": SYMBOL_NAMES.get(symbol, symbol),
                "price": price,
                "change": change,
                "change_percent": round((change / base_price) * 100, 2),
                "high": round(price + abs(change) * 1.5, 5 if mtype == "forex" else 2),
                "low": round(price - abs(change) * 1.5, 5 if mtype == "forex" else 2),
                "volume": f"{random.randint(100000, 5000000):,}",
                "market_type": mtype,
            })

    return instruments
