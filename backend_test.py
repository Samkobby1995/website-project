#!/usr/bin/env python3
"""
AI Trading Institution Backend API Testing Suite
Tests all backend endpoints including AI integration
"""

import requests
import json
import time
from datetime import datetime
from typing import Dict, Any

# Backend configuration
BASE_URL = "https://elite-trader-bot.preview.emergentagent.com/api"
TIMEOUT = 30

class APITester:
    def __init__(self):
        self.base_url = BASE_URL
        self.session = requests.Session()
        self.session.headers.update({
            'Content-Type': 'application/json',
            'User-Agent': 'AI-Trading-Backend-Tester/1.0'
        })
        self.results = {
            "passed": 0,
            "failed": 0,
            "errors": []
        }
    
    def log_result(self, test_name: str, success: bool, response=None, error=None):
        """Log test results"""
        if success:
            self.results["passed"] += 1
            print(f"✅ {test_name}: PASSED")
        else:
            self.results["failed"] += 1
            error_msg = f"❌ {test_name}: FAILED"
            if error:
                error_msg += f" - {error}"
            if response and hasattr(response, 'status_code'):
                error_msg += f" (Status: {response.status_code})"
            print(error_msg)
            self.results["errors"].append(error_msg)
    
    def test_root_endpoint(self):
        """Test API root endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/", timeout=TIMEOUT)
            if response.status_code == 200:
                data = response.json()
                if "message" in data and "AI Trading Institution API" in data["message"]:
                    self.log_result("Root Endpoint", True, response)
                    return True
            self.log_result("Root Endpoint", False, response, "Invalid response format")
            return False
        except Exception as e:
            self.log_result("Root Endpoint", False, None, str(e))
            return False
    
    def test_market_data_endpoint(self):
        """Test Market Data API endpoints"""
        # Test main market data endpoint
        try:
            response = self.session.get(f"{self.base_url}/market-data", timeout=TIMEOUT)
            if response.status_code == 200:
                data = response.json()
                if "data" in data and isinstance(data["data"], list) and len(data["data"]) > 0:
                    # Check if market data has required fields
                    sample_item = data["data"][0]
                    required_fields = ["symbol", "name", "price", "change", "market_type"]
                    if all(field in sample_item for field in required_fields):
                        self.log_result("Market Data - All Markets", True, response)
                    else:
                        self.log_result("Market Data - All Markets", False, response, "Missing required fields")
                        return False
                else:
                    self.log_result("Market Data - All Markets", False, response, "Invalid data format")
                    return False
            else:
                self.log_result("Market Data - All Markets", False, response)
                return False
        except Exception as e:
            self.log_result("Market Data - All Markets", False, None, str(e))
            return False
        
        # Test market data with forex filter
        try:
            response = self.session.get(f"{self.base_url}/market-data?market_type=forex", timeout=TIMEOUT)
            if response.status_code == 200:
                data = response.json()
                if "data" in data and len(data["data"]) > 0:
                    # Verify all items are forex
                    forex_items = [item for item in data["data"] if item.get("market_type") == "forex"]
                    if len(forex_items) == len(data["data"]):
                        self.log_result("Market Data - Forex Filter", True, response)
                        return True
            self.log_result("Market Data - Forex Filter", False, response)
            return False
        except Exception as e:
            self.log_result("Market Data - Forex Filter", False, None, str(e))
            return False
    
    def test_economic_calendar_endpoint(self):
        """Test Economic Calendar API"""
        try:
            response = self.session.get(f"{self.base_url}/economic-calendar", timeout=TIMEOUT)
            if response.status_code == 200:
                data = response.json()
                if "events" in data and isinstance(data["events"], list) and len(data["events"]) > 0:
                    # Check required fields in events
                    sample_event = data["events"][0]
                    required_fields = ["title", "country", "date", "time", "impact"]
                    if all(field in sample_event for field in required_fields):
                        self.log_result("Economic Calendar", True, response)
                    else:
                        self.log_result("Economic Calendar", False, response, "Missing required fields")
                        return False
                else:
                    self.log_result("Economic Calendar", False, response, "Invalid response format")
                    return False
            else:
                self.log_result("Economic Calendar", False, response)
                return False
        except Exception as e:
            self.log_result("Economic Calendar", False, None, str(e))
            return False
        
        # Test economic calendar with impact filter
        try:
            response = self.session.get(f"{self.base_url}/economic-calendar?impact=high", timeout=TIMEOUT)
            if response.status_code == 200:
                data = response.json()
                if "events" in data and len(data["events"]) > 0:
                    # Verify all events have high impact
                    high_impact_events = [event for event in data["events"] if event.get("impact") == "high"]
                    if len(high_impact_events) == len(data["events"]):
                        self.log_result("Economic Calendar - High Impact Filter", True, response)
                        return True
            self.log_result("Economic Calendar - High Impact Filter", False, response)
            return False
        except Exception as e:
            self.log_result("Economic Calendar - High Impact Filter", False, None, str(e))
            return False
    
    def test_ai_strategy_generation(self):
        """Test AI Strategy Generation endpoint"""
        try:
            payload = {
                "instrument_type": "forex",
                "symbol": "EUR/USD",
                "timeframe": "H1",
                "risk_level": "moderate",
                "ai_model": "openai"
            }
            
            print(f"🔄 Testing AI Strategy Generation (this may take 20-30 seconds)...")
            response = self.session.post(f"{self.base_url}/generate-strategy", 
                                       data=json.dumps(payload), 
                                       timeout=60)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ["name", "win_rate", "entry_rules", "exit_rules", "indicators", "risk_management"]
                if all(field in data for field in required_fields):
                    # Validate win rate is in expected range
                    win_rate = data.get("win_rate", 0)
                    if 0.85 <= win_rate <= 0.98:
                        self.log_result("AI Strategy Generation", True, response)
                        return True
                    else:
                        self.log_result("AI Strategy Generation", False, response, f"Win rate {win_rate} out of range")
                        return False
            self.log_result("AI Strategy Generation", False, response, "Invalid response format")
            return False
        except Exception as e:
            self.log_result("AI Strategy Generation", False, None, str(e))
            return False
    
    def test_ea_bot_generation(self):
        """Test EA Bot Code Generation endpoint"""
        try:
            payload = {
                "platform": "MT5",
                "symbol": "EURUSD",
                "timeframe": "H1",
                "lot_size": 0.01,
                "stop_loss_pips": 50,
                "take_profit_pips": 100,
                "max_trades": 5,
                "ai_model": "openai"
            }
            
            print(f"🔄 Testing EA Bot Generation (this may take 20-30 seconds)...")
            response = self.session.post(f"{self.base_url}/generate-ea", 
                                       data=json.dumps(payload), 
                                       timeout=60)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ["name", "platform", "symbol", "code"]
                if all(field in data for field in required_fields):
                    # Validate the code contains MQL5 elements
                    code = data.get("code", "")
                    if "OnInit()" in code and "OnTick()" in code and "#property" in code:
                        self.log_result("EA Bot Generation", True, response)
                        return True
                    else:
                        self.log_result("EA Bot Generation", False, response, "Generated code missing MQL elements")
                        return False
            self.log_result("EA Bot Generation", False, response, "Invalid response format")
            return False
        except Exception as e:
            self.log_result("EA Bot Generation", False, None, str(e))
            return False
    
    def test_ai_chat(self):
        """Test AI Chat endpoint"""
        try:
            payload = {
                "message": "What is the best forex pair to trade?",
                "ai_model": "openai"
            }
            
            print(f"🔄 Testing AI Chat (this may take 15-20 seconds)...")
            response = self.session.post(f"{self.base_url}/chat", 
                                       data=json.dumps(payload), 
                                       timeout=45)
            
            if response.status_code == 200:
                data = response.json()
                if "response" in data and len(data["response"]) > 10:
                    self.log_result("AI Chat", True, response)
                    return True
            self.log_result("AI Chat", False, response, "Invalid response format")
            return False
        except Exception as e:
            self.log_result("AI Chat", False, None, str(e))
            return False
    
    def test_get_strategies(self):
        """Test Get Strategies endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/strategies", timeout=TIMEOUT)
            if response.status_code == 200:
                data = response.json()
                if "strategies" in data and isinstance(data["strategies"], list):
                    self.log_result("Get Strategies", True, response)
                    return True
            self.log_result("Get Strategies", False, response)
            return False
        except Exception as e:
            self.log_result("Get Strategies", False, None, str(e))
            return False
    
    def test_get_ea_bots(self):
        """Test Get EA Bots endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/ea-bots", timeout=TIMEOUT)
            if response.status_code == 200:
                data = response.json()
                if "ea_bots" in data and isinstance(data["ea_bots"], list):
                    self.log_result("Get EA Bots", True, response)
                    return True
            self.log_result("Get EA Bots", False, response)
            return False
        except Exception as e:
            self.log_result("Get EA Bots", False, None, str(e))
            return False
    
    def test_prebuilt_strategies(self):
        """Test Get Prebuilt Strategies endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/prebuilt-strategies", timeout=TIMEOUT)
            if response.status_code == 200:
                data = response.json()
                if "strategies" in data and isinstance(data["strategies"], list) and len(data["strategies"]) > 0:
                    # Check required fields in strategies
                    sample_strategy = data["strategies"][0]
                    required_fields = ["id", "name", "category", "win_rate", "description"]
                    if all(field in sample_strategy for field in required_fields):
                        self.log_result("Get Prebuilt Strategies", True, response)
                        return True
            self.log_result("Get Prebuilt Strategies", False, response, "Invalid response format")
            return False
        except Exception as e:
            self.log_result("Get Prebuilt Strategies", False, None, str(e))
            return False
    
    def test_ea_categories(self):
        """Test Get EA Categories endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/prebuilt-ea/categories", timeout=TIMEOUT)
            if response.status_code == 200:
                data = response.json()
                if "categories" in data and isinstance(data["categories"], list) and len(data["categories"]) > 0:
                    # Check required fields in categories
                    sample_category = data["categories"][0]
                    required_fields = ["id", "name", "description"]
                    if all(field in sample_category for field in required_fields):
                        self.log_result("Get EA Categories", True, response)
                        return True
            self.log_result("Get EA Categories", False, response, "Invalid response format")
            return False
        except Exception as e:
            self.log_result("Get EA Categories", False, None, str(e))
            return False
    
    def test_delete_strategy_404(self):
        """Test Delete Strategy with non-existent ID (should return 404)"""
        try:
            non_existent_id = "non-existent-strategy-id-12345"
            response = self.session.delete(f"{self.base_url}/strategies/{non_existent_id}", timeout=TIMEOUT)
            if response.status_code == 404:
                self.log_result("Delete Strategy - 404 Test", True, response)
                return True
            else:
                self.log_result("Delete Strategy - 404 Test", False, response, f"Expected 404, got {response.status_code}")
                return False
        except Exception as e:
            self.log_result("Delete Strategy - 404 Test", False, None, str(e))
            return False
    
    def run_all_tests(self):
        """Run comprehensive test suite"""
        print("🚀 Starting AI Trading Institution Backend API Tests")
        print(f"📡 Testing against: {self.base_url}")
        print("=" * 60)
        
        # Basic tests
        print("\n📋 Basic API Tests:")
        self.test_root_endpoint()
        self.test_market_data_endpoint()
        self.test_economic_calendar_endpoint()
        self.test_get_strategies()
        self.test_get_ea_bots()
        self.test_prebuilt_strategies()
        self.test_ea_categories()
        self.test_delete_strategy_404()
        
        # AI Integration tests (these take longer)
        print("\n🤖 AI Integration Tests:")
        self.test_ai_strategy_generation()
        self.test_ea_bot_generation()
        self.test_ai_chat()
        
        # Print final results
        print("\n" + "=" * 60)
        print("📊 TEST RESULTS SUMMARY:")
        print(f"✅ Passed: {self.results['passed']}")
        print(f"❌ Failed: {self.results['failed']}")
        print(f"📈 Success Rate: {(self.results['passed'] / (self.results['passed'] + self.results['failed'])) * 100:.1f}%")
        
        if self.results["errors"]:
            print("\n🔍 Failed Tests Details:")
            for error in self.results["errors"]:
                print(f"   {error}")
        
        return self.results["failed"] == 0

def main():
    tester = APITester()
    success = tester.run_all_tests()
    
    if success:
        print("\n🎉 All tests passed! Backend API is working correctly.")
        exit(0)
    else:
        print("\n⚠️  Some tests failed. Check the details above.")
        exit(1)

if __name__ == "__main__":
    main()