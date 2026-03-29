#!/usr/bin/env python3
"""
Backend API Testing for AI Super Agent Endpoints
Tests the NEW AI Super Agent endpoints as requested in the review.
"""

import requests
import json
import sys
from datetime import datetime

# Backend URL from frontend/.env
BACKEND_URL = "https://elite-trader-bot.preview.emergentagent.com/api"

def test_ai_signals():
    """Test POST /api/ai-signals - Generate trading signals"""
    print("\n🔍 Testing AI Signals Generation...")
    
    url = f"{BACKEND_URL}/ai-signals"
    payload = {
        "market_type": "all",
        "timeframe": "H1", 
        "risk_level": "moderate",
        "ai_model": "openai"
    }
    
    try:
        response = requests.post(url, json=payload, timeout=30)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print("✅ AI Signals endpoint working correctly")
            
            # Validate response structure
            required_fields = ["signals", "market_overview", "agent_confidence"]
            missing_fields = [field for field in required_fields if field not in data]
            
            if missing_fields:
                print(f"❌ Missing required fields: {missing_fields}")
                return False
                
            signals = data.get("signals", [])
            if not signals:
                print("❌ No signals returned")
                return False
                
            # Validate signal structure
            signal = signals[0]
            signal_fields = ["id", "symbol", "market_type", "direction", "entry_price", 
                           "stop_loss", "take_profit_1", "take_profit_2", "take_profit_3", 
                           "confidence", "risk_reward"]
            missing_signal_fields = [field for field in signal_fields if field not in signal]
            
            if missing_signal_fields:
                print(f"❌ Signal missing required fields: {missing_signal_fields}")
                return False
                
            print(f"✅ Generated {len(signals)} signals with proper structure")
            print(f"✅ Market overview: {data.get('market_overview', '')[:100]}...")
            print(f"✅ Agent confidence: {data.get('agent_confidence', 0)}%")
            return True
        else:
            print(f"❌ Request failed: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing AI signals: {e}")
        return False

def test_ai_chart_analysis():
    """Test POST /api/ai-chart-analysis - Chart analysis"""
    print("\n🔍 Testing AI Chart Analysis...")
    
    url = f"{BACKEND_URL}/ai-chart-analysis"
    payload = {
        "description": "I see a bearish engulfing candle on EUR/USD at resistance 1.0950, RSI at 78 showing overbought, price rejected upper Bollinger Band",
        "symbol": "EUR/USD",
        "timeframe": "H1",
        "ai_model": "openai"
    }
    
    try:
        response = requests.post(url, json=payload, timeout=30)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print("✅ AI Chart Analysis endpoint working correctly")
            
            # Validate response structure
            if "analysis" not in data:
                print("❌ Missing 'analysis' field in response")
                return False
                
            analysis = data["analysis"]
            required_fields = ["pattern_detected", "trend", "signal", "reasoning"]
            missing_fields = [field for field in required_fields if field not in analysis]
            
            if missing_fields:
                print(f"❌ Analysis missing required fields: {missing_fields}")
                return False
                
            # Validate signal structure
            signal = analysis.get("signal", {})
            signal_fields = ["direction", "entry_price", "stop_loss", "take_profit_1", 
                           "take_profit_2", "take_profit_3", "confidence", "risk_reward"]
            missing_signal_fields = [field for field in signal_fields if field not in signal]
            
            if missing_signal_fields:
                print(f"❌ Signal missing required fields: {missing_signal_fields}")
                return False
                
            print(f"✅ Pattern detected: {analysis.get('pattern_detected', 'N/A')}")
            print(f"✅ Trend: {analysis.get('trend', 'N/A')}")
            print(f"✅ Signal direction: {signal.get('direction', 'N/A')}")
            print(f"✅ Entry price: {signal.get('entry_price', 0)}")
            print(f"✅ Confidence: {signal.get('confidence', 0)}%")
            return True
        else:
            print(f"❌ Request failed: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing AI chart analysis: {e}")
        return False

def test_generate_auto_trader():
    """Test POST /api/generate-auto-trader - Auto trader generation"""
    print("\n🔍 Testing Auto Trader Generation...")
    
    url = f"{BACKEND_URL}/generate-auto-trader"
    payload = {
        "platform": "MT5",
        "symbols": ["EURUSD", "GBPUSD", "XAUUSD"],
        "risk_per_trade": 2.0,
        "max_trades": 5,
        "ai_model": "openai"
    }
    
    try:
        response = requests.post(url, json=payload, timeout=30)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print("✅ Auto Trader Generation endpoint working correctly")
            
            # Validate response structure
            required_fields = ["ea_code", "platform", "filename", "symbols", 
                             "risk_per_trade", "max_trades", "instructions"]
            missing_fields = [field for field in required_fields if field not in data]
            
            if missing_fields:
                print(f"❌ Missing required fields: {missing_fields}")
                return False
                
            ea_code = data.get("ea_code", "")
            if not ea_code or len(ea_code) < 1000:
                print(f"❌ EA code too short or missing: {len(ea_code)} characters")
                return False
                
            instructions = data.get("instructions", [])
            if not instructions or len(instructions) < 5:
                print("❌ Instructions missing or incomplete")
                return False
                
            print(f"✅ Generated EA code: {len(ea_code)} characters")
            print(f"✅ Platform: {data.get('platform', 'N/A')}")
            print(f"✅ Filename: {data.get('filename', 'N/A')}")
            print(f"✅ Symbols: {data.get('symbols', [])}")
            print(f"✅ Instructions: {len(instructions)} steps provided")
            return True
        else:
            print(f"❌ Request failed: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing auto trader generation: {e}")
        return False

def test_ai_strategy_finder():
    """Test POST /api/ai-strategy-finder - Quick check (previously tested)"""
    print("\n🔍 Testing AI Strategy Finder (Quick Check)...")
    
    url = f"{BACKEND_URL}/ai-strategy-finder"
    payload = {
        "search_query": "Gold scalping strategy",
        "market_type": "forex",
        "platform": "MT5",
        "risk_level": "aggressive",
        "ai_model": "openai"
    }
    
    try:
        response = requests.post(url, json=payload, timeout=30)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print("✅ AI Strategy Finder endpoint working correctly")
            
            # Validate response structure
            required_fields = ["id", "strategy", "ea_code", "platform", "filename"]
            missing_fields = [field for field in required_fields if field not in data]
            
            if missing_fields:
                print(f"❌ Missing required fields: {missing_fields}")
                return False
                
            strategy = data.get("strategy", {})
            if not strategy:
                print("❌ Strategy object is empty")
                return False
                
            ea_code = data.get("ea_code", "")
            if not ea_code or len(ea_code) < 1000:
                print(f"❌ EA code too short: {len(ea_code)} characters")
                return False
                
            print(f"✅ Strategy: {strategy.get('name', 'N/A')}")
            print(f"✅ EA code: {len(ea_code)} characters")
            print(f"✅ Platform: {data.get('platform', 'N/A')}")
            return True
        else:
            print(f"❌ Request failed: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing AI strategy finder: {e}")
        return False

def main():
    """Run all AI Super Agent endpoint tests"""
    print("🚀 Starting AI Super Agent Endpoints Testing")
    print(f"Backend URL: {BACKEND_URL}")
    print("=" * 60)
    
    tests = [
        ("AI Signals Generation", test_ai_signals),
        ("AI Chart Analysis", test_ai_chart_analysis), 
        ("Auto Trader Generation", test_generate_auto_trader),
        ("AI Strategy Finder (Quick Check)", test_ai_strategy_finder),
    ]
    
    results = {}
    
    for test_name, test_func in tests:
        try:
            results[test_name] = test_func()
        except Exception as e:
            print(f"❌ {test_name} failed with exception: {e}")
            results[test_name] = False
    
    # Summary
    print("\n" + "=" * 60)
    print("📊 TEST SUMMARY")
    print("=" * 60)
    
    passed = 0
    total = len(tests)
    
    for test_name, result in results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{status} - {test_name}")
        if result:
            passed += 1
    
    print(f"\nOverall: {passed}/{total} tests passed ({(passed/total)*100:.1f}%)")
    
    if passed == total:
        print("🎉 All AI Super Agent endpoints are working correctly!")
        return True
    else:
        print("⚠️  Some endpoints have issues that need attention.")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)