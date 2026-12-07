import React, { useEffect, useRef, useState, useMemo } from 'react';
import { MarketInstrument } from '../../types';
import { getTradingViewSymbol, getMarketSessionInfo } from '../../utils/marketHours';
import { Maximize2, Minimize2, LineChart, CandlestickChart } from 'lucide-react';

interface Props {
  instrument: MarketInstrument;
  initialTimeframe?: '1m' | '5m' | '15m' | '30m' | '1H' | '4H' | '1D' | '1W';
  onTimeframeChange?: (tf: '1m' | '5m' | '15m' | '30m' | '1H' | '4H' | '1D' | '1W') => void;
  height?: number | string;
}

const TIMEFRAME_TO_TV_INTERVAL: Record<string, string> = {
  '1m': '1',
  '5m': '5',
  '15m': '15',
  '30m': '30',
  '1H': '60',
  '4H': '240',
  '1D': 'D',
  '1W': 'W',
};

export const TradingViewChart: React.FC<Props> = ({
  instrument,
  initialTimeframe = '15m',
  onTimeframeChange,
  height = 360,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedTf, setSelectedTf] = useState<'1m' | '5m' | '15m' | '30m' | '1H' | '4H' | '1D' | '1W'>(initialTimeframe);
  const [chartType, setChartType] = useState<'advanced' | 'overview'>('advanced');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const tvSymbol = useMemo(() => {
    return instrument.tradingViewSymbol || getTradingViewSymbol(instrument.symbol);
  }, [instrument.symbol, instrument.tradingViewSymbol]);

  const sessionInfo = useMemo(() => {
    return getMarketSessionInfo(instrument.symbol, instrument.category);
  }, [instrument.symbol, instrument.category]);

  const handleTimeframeClick = (tf: '1m' | '5m' | '15m' | '30m' | '1H' | '4H' | '1D' | '1W') => {
    setSelectedTf(tf);
    if (onTimeframeChange) {
      onTimeframeChange(tf);
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    setIsLoading(true);
    // Clear out any existing widgets
    container.innerHTML = '';

    const widgetWrapper = document.createElement('div');
    widgetWrapper.className = 'tradingview-widget-container';
    widgetWrapper.style.width = '100%';
    widgetWrapper.style.height = '100%';

    const widgetInner = document.createElement('div');
    widgetInner.className = 'tradingview-widget-container__widget';
    widgetInner.style.width = '100%';
    widgetInner.style.height = '100%';
    widgetWrapper.appendChild(widgetInner);

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.async = true;

    const interval = TIMEFRAME_TO_TV_INTERVAL[selectedTf] || '15';

    if (chartType === 'advanced') {
      script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
      script.innerHTML = JSON.stringify({
        autosize: true,
        symbol: tvSymbol,
        interval: interval,
        timezone: 'Etc/UTC',
        theme: 'light',
        style: '1', // Candlesticks
        locale: 'en',
        enable_publishing: false,
        allow_symbol_change: false,
        calendar: false,
        support_host: 'https://www.tradingview.com',
        backgroundColor: '#FFFFFF',
        gridColor: 'rgba(240, 243, 246, 0.7)',
        hide_top_toolbar: false,
        hide_legend: false,
        save_image: false,
        container_id: 'tradingview_advanced_chart',
        // Platform burgundy (#A81932) and emerald (#10B981) styling
        upColor: '#10B981',
        downColor: '#A81932',
        borderUpColor: '#10B981',
        borderDownColor: '#A81932',
        wickUpColor: '#10B981',
        wickDownColor: '#A81932',
      });
    } else {
      script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js';
      script.innerHTML = JSON.stringify({
        symbols: [[instrument.name, tvSymbol]],
        chartOnly: false,
        width: '100%',
        height: '100%',
        locale: 'en',
        colorTheme: 'light',
        autosize: true,
        showVolume: false,
        showMA: false,
        hideDateRanges: false,
        hideMarketStatus: false,
        hideSymbolLogo: false,
        scalePosition: 'right',
        scaleMode: 'Normal',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif',
        fontSize: '10',
        noTimeScale: false,
        valuesTracking: '1',
        changeMode: 'price-and-percent',
        chartType: 'area',
        lineColor: '#A81932',
        bottomColor: 'rgba(168, 25, 50, 0.05)',
        topColor: 'rgba(168, 25, 50, 0.35)',
        upColor: '#10B981',
        downColor: '#A81932',
      });
    }

    widgetWrapper.appendChild(script);
    container.appendChild(widgetWrapper);

    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 700);

    return () => {
      clearTimeout(timer);
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [tvSymbol, selectedTf, chartType]);

  return (
    <div
      className={`bg-white rounded-2xl border border-[#E0E0E0] shadow-xs overflow-hidden transition-all duration-200 ${
        isFullscreen ? 'fixed inset-4 z-50 flex flex-col' : 'relative'
      }`}
    >
      {/* Chart Top Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b border-[#E0E0E0] bg-white">
        {/* Left: Timeframe pills */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {(['1m', '5m', '15m', '30m', '1H', '4H', '1D', '1W'] as const).map((tf) => (
            <button
              key={tf}
              onClick={() => handleTimeframeClick(tf)}
              className={`px-2 py-0.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                selectedTf === tf
                  ? 'bg-[#A81932] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-black hover:bg-slate-100'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        {/* Right: Chart mode toggle, market session badge & fullscreen */}
        <div className="flex items-center gap-2">
          {/* Market Status Pill */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-colors ${
              sessionInfo.isOpen
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-900 border-amber-300'
            }`}
            title={sessionInfo.statusText}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                sessionInfo.isOpen ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span className="truncate max-w-[120px] sm:max-w-none">
              {sessionInfo.isOpen ? 'Live' : 'Market Closed'}
            </span>
          </div>

          {/* Chart Type Toggle Button */}
          <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-[#E0E0E0]">
            <button
              onClick={() => setChartType('advanced')}
              className={`p-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                chartType === 'advanced' ? 'bg-white text-[#A81932] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Candlestick Chart"
            >
              <CandlestickChart size={14} />
            </button>
            <button
              onClick={() => setChartType('overview')}
              className={`p-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                chartType === 'overview' ? 'bg-white text-[#A81932] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Overview Chart"
            >
              <LineChart size={14} />
            </button>
          </div>

          {/* Fullscreen Button */}
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 text-slate-500 hover:text-black hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Chart'}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>

      {/* TradingView Chart Container Viewport */}
      <div
        className="relative w-full bg-white overflow-hidden"
        style={{ height: isFullscreen ? 'calc(100vh - 120px)' : typeof height === 'number' ? `${height}px` : height }}
      >
        {isLoading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/90 backdrop-blur-2xs gap-2">
            <div className="w-6 h-6 border-2 border-[#A81932] border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-semibold text-slate-600">
              Loading chart...
            </span>
          </div>
        )}

        {/* Real-time TradingView Iframe Widget */}
        <div ref={containerRef} className="w-full h-full" />
      </div>
    </div>
  );
};
