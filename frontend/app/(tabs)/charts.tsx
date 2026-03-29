import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';

const symbols = [
  { id: 'EURUSD', name: 'EUR/USD', type: 'forex' },
  { id: 'GBPUSD', name: 'GBP/USD', type: 'forex' },
  { id: 'XAUUSD', name: 'Gold', type: 'commodity' },
  { id: 'BTCUSD', name: 'Bitcoin', type: 'crypto' },
  { id: 'US30', name: 'Dow Jones', type: 'indices' },
  { id: 'NAS100', name: 'NASDAQ', type: 'indices' },
  { id: 'SPX500', name: 'S&P 500', type: 'indices' },
  { id: 'ETHUSD', name: 'Ethereum', type: 'crypto' },
];

const timeframes = ['1', '5', '15', '60', '240', 'D', 'W'];
const timeframeLabels: Record<string, string> = {
  '1': '1m',
  '5': '5m',
  '15': '15m',
  '60': '1H',
  '240': '4H',
  'D': '1D',
  'W': '1W',
};

export default function LiveChartsScreen() {
  const [selectedSymbol, setSelectedSymbol] = useState('EURUSD');
  const [selectedTimeframe, setSelectedTimeframe] = useState('60');
  const [chartStyle, setChartStyle] = useState<'1' | '3'>('1'); // 1 = candles, 3 = area

  const getTradingViewWidget = () => {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
          <style>
            body { margin: 0; padding: 0; background: #0d0d1a; }
            .tradingview-widget-container { height: 100vh; width: 100%; }
          </style>
        </head>
        <body>
          <div class="tradingview-widget-container">
            <div id="tradingview_chart"></div>
          </div>
          <script type="text/javascript" src="https://s3.tradingview.com/tv.js"></script>
          <script type="text/javascript">
            new TradingView.widget({
              "autosize": true,
              "symbol": "FX:${selectedSymbol}",
              "interval": "${selectedTimeframe}",
              "timezone": "Etc/UTC",
              "theme": "dark",
              "style": "${chartStyle}",
              "locale": "en",
              "toolbar_bg": "#0d0d1a",
              "enable_publishing": false,
              "hide_top_toolbar": false,
              "hide_legend": false,
              "save_image": false,
              "container_id": "tradingview_chart",
              "backgroundColor": "#0d0d1a",
              "gridColor": "rgba(99, 102, 241, 0.1)",
              "studies": [
                "RSI@tv-basicstudies",
                "MASimple@tv-basicstudies"
              ]
            });
          </script>
        </body>
      </html>
    `;
  };

  const selectedSymbolData = symbols.find(s => s.id === selectedSymbol);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Live Charts</Text>
          <Text style={styles.subtitle}>TradingView Integration</Text>
        </View>
        <View style={styles.liveBadge}>
          <View style={styles.liveIndicator} />
          <Text style={styles.liveText}>LIVE</Text>
        </View>
      </View>

      {/* Symbol Selector */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false} 
        style={styles.symbolContainer}
        contentContainerStyle={styles.symbolContent}
      >
        {symbols.map((symbol) => (
          <TouchableOpacity
            key={symbol.id}
            style={[
              styles.symbolButton,
              selectedSymbol === symbol.id && styles.symbolButtonActive,
            ]}
            onPress={() => setSelectedSymbol(symbol.id)}
          >
            <Text
              style={[
                styles.symbolText,
                selectedSymbol === symbol.id && styles.symbolTextActive,
              ]}
            >
              {symbol.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Timeframe Selector */}
      <View style={styles.timeframeContainer}>
        <Text style={styles.sectionLabel}>Timeframe</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {timeframes.map((tf) => (
            <TouchableOpacity
              key={tf}
              style={[
                styles.timeframeButton,
                selectedTimeframe === tf && styles.timeframeButtonActive,
              ]}
              onPress={() => setSelectedTimeframe(tf)}
            >
              <Text
                style={[
                  styles.timeframeText,
                  selectedTimeframe === tf && styles.timeframeTextActive,
                ]}
              >
                {timeframeLabels[tf]}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Chart Style Toggle */}
      <View style={styles.chartStyleContainer}>
        <TouchableOpacity
          style={[styles.chartStyleButton, chartStyle === '1' && styles.chartStyleButtonActive]}
          onPress={() => setChartStyle('1')}
        >
          <Ionicons 
            name="stats-chart" 
            size={18} 
            color={chartStyle === '1' ? '#ffffff' : '#6b7280'} 
          />
          <Text style={[styles.chartStyleText, chartStyle === '1' && styles.chartStyleTextActive]}>
            Candles
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.chartStyleButton, chartStyle === '3' && styles.chartStyleButtonActive]}
          onPress={() => setChartStyle('3')}
        >
          <Ionicons 
            name="analytics" 
            size={18} 
            color={chartStyle === '3' ? '#ffffff' : '#6b7280'} 
          />
          <Text style={[styles.chartStyleText, chartStyle === '3' && styles.chartStyleTextActive]}>
            Area
          </Text>
        </TouchableOpacity>
      </View>

      {/* Chart */}
      <View style={styles.chartContainer}>
        {Platform.OS === 'web' ? (
          <iframe
            src={`https://www.tradingview.com/widgetembed/?frameElementId=tradingview&symbol=FX:${selectedSymbol}&interval=${selectedTimeframe}&hidesidetoolbar=0&symboledit=1&saveimage=0&toolbarbg=0d0d1a&theme=dark&style=${chartStyle}&timezone=Etc/UTC&studies=RSI@tv-basicstudies&withdateranges=1&hideideas=1`}
            style={{ width: '100%', height: '100%', border: 'none' }}
            allowFullScreen
          />
        ) : (
          <WebView
            source={{ html: getTradingViewWidget() }}
            style={styles.webview}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
            scalesPageToFit={true}
          />
        )}
      </View>

      {/* Symbol Info Bar */}
      <View style={styles.infoBar}>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>Symbol</Text>
          <Text style={styles.infoValue}>{selectedSymbolData?.name}</Text>
        </View>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>Type</Text>
          <Text style={[styles.infoValue, styles.typeValue]}>
            {selectedSymbolData?.type.toUpperCase()}
          </Text>
        </View>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>Timeframe</Text>
          <Text style={styles.infoValue}>{timeframeLabels[selectedTimeframe]}</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0d1a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: 13,
    color: '#9ca3af',
    marginTop: 2,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  liveIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
  },
  liveText: {
    fontSize: 11,
    color: '#ef4444',
    fontWeight: '700',
  },
  symbolContainer: {
    maxHeight: 45,
    marginBottom: 8,
  },
  symbolContent: {
    paddingHorizontal: 20,
  },
  symbolButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#1e1e2e',
    marginRight: 8,
  },
  symbolButtonActive: {
    backgroundColor: '#6366f1',
  },
  symbolText: {
    fontSize: 13,
    color: '#9ca3af',
    fontWeight: '600',
  },
  symbolTextActive: {
    color: '#ffffff',
  },
  timeframeContainer: {
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 11,
    color: '#6b7280',
    fontWeight: '600',
    marginBottom: 8,
  },
  timeframeButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1e1e2e',
    marginRight: 6,
  },
  timeframeButtonActive: {
    backgroundColor: '#22c55e',
  },
  timeframeText: {
    fontSize: 12,
    color: '#9ca3af',
    fontWeight: '600',
  },
  timeframeTextActive: {
    color: '#ffffff',
  },
  chartStyleContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 12,
    gap: 8,
  },
  chartStyleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1e1e2e',
    gap: 6,
  },
  chartStyleButtonActive: {
    backgroundColor: '#6366f1',
  },
  chartStyleText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '600',
  },
  chartStyleTextActive: {
    color: '#ffffff',
  },
  chartContainer: {
    flex: 1,
    marginHorizontal: 10,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#0d0d1a',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0d0d1a',
  },
  infoBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#1e1e2e',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#2e2e4e',
  },
  infoItem: {
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 10,
    color: '#6b7280',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 13,
    color: '#ffffff',
    fontWeight: '600',
  },
  typeValue: {
    color: '#6366f1',
  },
});
