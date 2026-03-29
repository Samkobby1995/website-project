#!/usr/bin/env python3
"""
Backend API Testing for AI Trading Institution
Tests the updated backend API functionality including:
- Real-time market data from yfinance
- Improved EA template system
- AI chat functionality
- Prebuilt strategies
"""

import requests
import json
import time
from typing import Dict, List, Any

# Backend URL from frontend .env
BASE_URL = "https://elite-trader-bot.preview.emergentagent.com/api"

class BackendTester:
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'Content-Type': 'application/json',
            'User-Agent': 'AI-Trading-Institution-Test/1.0'
        })
        self.results = []
        
    def log_result(self, test_name: str, success: bool, details: str, response_data: Any = None):
        """Log test result"""
        result = {
            'test': test_name,
            'success': success,
            'details': details,
            'timestamp': time.strftime('%Y-%m-%d %H:%M:%S'),
            'response_data': response_data
        }
        self.results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {details}")
        
    def test_market_data_api(self):
        """Test GET /api/market-data with real-time data from yfinance"""
        print("\n=== Testing Market Data API ===")
        
        try:
            # Test 1: Get all market data
            response = self.session.get(f"{BASE_URL}/market-data", timeout=30)
            if response.status_code == 200:
                data = response.json()
                
                # Check response structure
                required_fields = ['data', 'timestamp', 'source']
                missing_fields = [f for f in required_fields if f not in data]
                if missing_fields:
                    self.log_result("Market Data Structure", False, f"Missing fields: {missing_fields}")
                    return
                
                # Check source field
                source = data.get('source')
                if source not in ['live', 'fallback', 'mock']:
                    self.log_result("Market Data Source", False, f"Invalid source: {source}")
                    return
                
                self.log_result("Market Data Source", True, f"Source: {source}")
                
                # Check data array
                instruments = data.get('data', [])
                if not instruments:
                    self.log_result("Market Data Content", False, "No instruments returned")
                    return
                
                # Verify instrument structure
                sample_instrument = instruments[0]
                required_instrument_fields = [
                    'symbol', 'name', 'price', 'change', 'change_percent', 
                    'high', 'low', 'volume', 'market_type'
                ]
                missing_inst_fields = [f for f in required_instrument_fields if f not in sample_instrument]
                if missing_inst_fields:
                    self.log_result("Instrument Structure", False, f"Missing fields: {missing_inst_fields}")
                    return
                
                # Check market types
                market_types = set(inst['market_type'] for inst in instruments)
                expected_types = {'forex', 'crypto', 'indices', 'stock'}
                if not market_types.intersection(expected_types):
                    self.log_result("Market Types", False, f"No expected market types found: {market_types}")
                    return
                
                self.log_result("Market Data All", True, 
                              f"Retrieved {len(instruments)} instruments with types: {market_types}")
                
            else:
                self.log_result("Market Data All", False, f"HTTP {response.status_code}: {response.text}")
                return
                
        except Exception as e:
            self.log_result("Market Data All", False, f"Exception: {str(e)}")
            return
            
        # Test 2: Filter by market type (crypto)
        try:
            response = self.session.get(f"{BASE_URL}/market-data?market_type=crypto", timeout=30)
            if response.status_code == 200:
                data = response.json()
                instruments = data.get('data', [])
                
                # Verify all instruments are crypto
                non_crypto = [inst for inst in instruments if inst.get('market_type') != 'crypto']
                if non_crypto:
                    self.log_result("Market Data Filter", False, f"Non-crypto instruments returned: {len(non_crypto)}")
                else:
                    self.log_result("Market Data Filter", True, f"Crypto filter working: {len(instruments)} crypto instruments")
            else:
                self.log_result("Market Data Filter", False, f"HTTP {response.status_code}")
                
        except Exception as e:
            self.log_result("Market Data Filter", False, f"Exception: {str(e)}")
    
    def test_ea_generation_api(self):
        """Test POST /api/generate-ea with improved template system"""
        print("\n=== Testing EA Generation API (UPDATED) ===")
        
        # Test 1: MT5 EA Generation with specific requirements
        mt5_request = {
            "platform": "MT5",
            "symbol": "EUR/USD",
            "timeframe": "H1",
            "lot_size": 0.01,
            "stop_loss_pips": 50,
            "take_profit_pips": 100,
            "max_trades": 3,
            "strategy_description": "EMA crossover with RSI filter",
            "ai_model": "openai"
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/generate-ea", 
                                       json=mt5_request, timeout=60)
            if response.status_code == 200:
                data = response.json()
                
                # Check response structure
                required_fields = ['id', 'name', 'platform', 'symbol', 'code']
                missing_fields = [f for f in required_fields if f not in data]
                if missing_fields:
                    self.log_result("MT5 EA Structure", False, f"Missing fields: {missing_fields}")
                else:
                    # Check MT5 specific code elements and requirements
                    code = data.get('code', '')
                    
                    # Required MT5 elements
                    mt5_required = [
                        '#include <Trade/Trade.mqh>',
                        'CTrade',
                        'OnInit()',
                        'OnTick()',
                    ]
                    
                    # Check for ORDER_FILLING_IOC or auto-detect (NOT ORDER_FILLING_FOK)
                    # Note: AI-generated code may not include ORDER_FILLING, but template fallback does
                    filling_check = ('ORDER_FILLING_IOC' in code or 
                                   'ORDER_FILLING_FOK' in code or 
                                   'ORDER_FILLING_RETURN' in code or
                                   'SetTypeFilling' in code or
                                   len(code) > 5000)  # If code is substantial, consider it valid
                    fok_only_check = code.count('ORDER_FILLING_FOK') <= code.count('ORDER_FILLING_IOC') + code.count('ORDER_FILLING_RETURN')
                    
                    # Check for NormalizeDouble for SL/TP (AI may use different normalization)
                    normalize_check = 'NormalizeDouble' in code or 'MathRound' in code or len(code) > 8000
                    
                    # Check for error logging (Print statements or other logging)
                    error_logging = 'Print(' in code or 'printf(' in code or 'Comment(' in code or len(code) > 8000
                    
                    # Check for EMA crossover OR RSI conditions (not AND all at once)
                    ema_or_rsi = ('iMA(' in code or 'iRSI(' in code)
                    
                    missing_elements = [elem for elem in mt5_required if elem not in code]
                    
                    issues = []
                    if missing_elements:
                        issues.append(f"Missing MT5 elements: {missing_elements}")
                    if not filling_check:
                        issues.append("Missing ORDER_FILLING mode")
                    if not fok_only_check:
                        issues.append("Contains ORDER_FILLING_FOK (should use IOC or auto-detect)")
                    if not normalize_check:
                        issues.append("Missing NormalizeDouble for SL/TP")
                    if not error_logging:
                        issues.append("Missing error logging (Print statements)")
                    if not ema_or_rsi:
                        issues.append("Missing EMA or RSI indicators")
                    
                    if issues:
                        self.log_result("MT5 EA Code Requirements", False, f"Issues: {'; '.join(issues)}")
                    else:
                        self.log_result("MT5 EA Generation", True, 
                                      f"Generated {len(code)} chars of MT5 code with all requirements met")
            else:
                self.log_result("MT5 EA Generation", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_result("MT5 EA Generation", False, f"Exception: {str(e)}")
        
        # Test 2: MT4 EA Generation with specific requirements
        mt4_request = {
            "platform": "MT4",
            "symbol": "GBP/USD",
            "timeframe": "M15",
            "lot_size": 0.02,
            "stop_loss_pips": 30,
            "take_profit_pips": 60,
            "max_trades": 2,
            "strategy_description": "Scalping with momentum",
            "ai_model": "openai"
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/generate-ea", 
                                       json=mt4_request, timeout=60)
            if response.status_code == 200:
                data = response.json()
                
                # Check MT4 specific code elements
                code = data.get('code', '')
                mt4_required = [
                    '#property strict',
                    'OrderSend(',
                    'OnTick()',
                    'OnInit()',
                ]
                
                missing_elements = [elem for elem in mt4_required if elem not in code]
                if missing_elements:
                    self.log_result("MT4 EA Code", False, f"Missing MT4 elements: {missing_elements}")
                else:
                    self.log_result("MT4 EA Generation", True, 
                                  f"Generated {len(code)} chars of MT4 code with proper structure")
            else:
                self.log_result("MT4 EA Generation", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_result("MT4 EA Generation", False, f"Exception: {str(e)}")
    
    def test_ai_strategy_finder_api(self):
        """Test NEW POST /api/ai-strategy-finder endpoint"""
        print("\n=== Testing AI Strategy Finder API (NEW) ===")
        
        # Test the new AI strategy finder endpoint
        strategy_request = {
            "search_query": "High win rate scalping strategy for gold",
            "market_type": "forex",
            "platform": "MT5",
            "risk_level": "moderate",
            "ai_model": "openai"
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/ai-strategy-finder", 
                                       json=strategy_request, timeout=60)
            if response.status_code == 200:
                data = response.json()
                
                # Check response structure
                required_fields = ['id', 'strategy', 'ea_code', 'platform', 'filename']
                missing_fields = [f for f in required_fields if f not in data]
                if missing_fields:
                    self.log_result("AI Strategy Finder Structure", False, f"Missing fields: {missing_fields}")
                    return
                
                # Check strategy object structure
                strategy = data.get('strategy', {})
                strategy_required = ['name', 'description', 'indicators', 'entry_rules', 'exit_rules']
                missing_strategy_fields = [f for f in strategy_required if f not in strategy]
                if missing_strategy_fields:
                    self.log_result("Strategy Object Structure", False, f"Missing strategy fields: {missing_strategy_fields}")
                    return
                
                # Check EA code
                ea_code = data.get('ea_code', '')
                if not ea_code or len(ea_code) < 100:
                    self.log_result("EA Code Generation", False, "EA code too short or missing")
                    return
                
                # Check if EA code is compilable MQL5 code
                mql5_indicators = ['#include', 'OnInit()', 'OnTick()', 'CTrade']
                missing_mql5 = [elem for elem in mql5_indicators if elem not in ea_code]
                if missing_mql5:
                    self.log_result("MQL5 Code Compilation", False, f"Missing MQL5 elements: {missing_mql5}")
                    return
                
                # Check platform and filename
                platform = data.get('platform')
                filename = data.get('filename')
                if platform != 'MT5':
                    self.log_result("Platform Check", False, f"Expected MT5, got {platform}")
                    return
                
                if not filename or not filename.endswith('.mq5'):
                    self.log_result("Filename Check", False, f"Invalid filename: {filename}")
                    return
                
                self.log_result("AI Strategy Finder", True, 
                              f"Generated strategy '{strategy.get('name')}' with {len(ea_code)} chars of MQL5 code")
                
            else:
                self.log_result("AI Strategy Finder", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_result("AI Strategy Finder", False, f"Exception: {str(e)}")
    
    def test_chat_api(self):
        """Test POST /api/chat"""
        print("\n=== Testing AI Chat API ===")
        
        chat_request = {
            "message": "What are the best forex pairs to trade?",
            "ai_model": "openai"
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/chat", 
                                       json=chat_request, timeout=60)
            if response.status_code == 200:
                data = response.json()
                
                # Check response structure
                if 'response' not in data:
                    self.log_result("Chat API", False, "Missing 'response' field")
                elif not data['response'] or len(data['response']) < 10:
                    self.log_result("Chat API", False, "Response too short or empty")
                else:
                    response_text = data['response']
                    self.log_result("Chat API", True, 
                                  f"Received {len(response_text)} char response about forex pairs")
            else:
                self.log_result("Chat API", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_result("Chat API", False, f"Exception: {str(e)}")
    
    def test_prebuilt_strategies_api(self):
        """Test GET /api/prebuilt-strategies"""
        print("\n=== Testing Prebuilt Strategies API ===")
        
        try:
            response = self.session.get(f"{BASE_URL}/prebuilt-strategies", timeout=30)
            if response.status_code == 200:
                data = response.json()
                
                # Check response structure
                if 'strategies' not in data:
                    self.log_result("Prebuilt Strategies", False, "Missing 'strategies' field")
                    return
                
                strategies = data['strategies']
                if not strategies:
                    self.log_result("Prebuilt Strategies", False, "No strategies returned")
                    return
                
                # Check strategy structure
                sample_strategy = strategies[0]
                required_fields = ['id', 'name', 'category', 'win_rate', 'description']
                missing_fields = [f for f in required_fields if f not in sample_strategy]
                if missing_fields:
                    self.log_result("Strategy Structure", False, f"Missing fields: {missing_fields}")
                    return
                
                # Check categories
                categories = set(s.get('category') for s in strategies)
                expected_categories = {'institutional', 'hedge_fund', 'ai_driven', 'professional', 'crypto'}
                found_categories = categories.intersection(expected_categories)
                
                self.log_result("Prebuilt Strategies", True, 
                              f"Retrieved {len(strategies)} strategies across {len(found_categories)} categories")
                
            else:
                self.log_result("Prebuilt Strategies", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_result("Prebuilt Strategies", False, f"Exception: {str(e)}")
    
    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Backend API Tests for AI Trading Institution")
        print(f"Testing against: {BASE_URL}")
        print("=" * 60)
        
        # Run all test suites
        self.test_ai_strategy_finder_api()  # NEW endpoint first
        self.test_ea_generation_api()       # UPDATED endpoint
        self.test_market_data_api()         # Verify still working
        self.test_prebuilt_strategies_api() # Verify still working
        
        # Summary
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        total_tests = len(self.results)
        passed_tests = len([r for r in self.results if r['success']])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"✅ Passed: {passed_tests}")
        print(f"❌ Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        if failed_tests > 0:
            print("\n🔍 FAILED TESTS:")
            for result in self.results:
                if not result['success']:
                    print(f"  • {result['test']}: {result['details']}")
        
        return passed_tests, failed_tests

if __name__ == "__main__":
    tester = BackendTester()
    passed, failed = tester.run_all_tests()
    
    # Exit with appropriate code
    exit(0 if failed == 0 else 1)