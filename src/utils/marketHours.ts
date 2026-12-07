// Market Operating Hours & TradingView Asset Mapping
// Real-world institutional brokerage session enforcement:
// - Crypto: 24/7 continuous trading
// - Forex: Closed Friday 21:00 UTC through Sunday 21:00 UTC
// - Commodities: Closed weekends and daily maintenance break 21:00-22:00 UTC
// - US Indices & Stocks: Regular sessions Monday-Friday, closed weekends and outside market hours

export interface MarketSessionInfo {
  isOpen: boolean;
  statusText: string;
  badgeText: 'Live' | 'Closed';
  nextOpenText?: string;
  sessionSchedule: string;
  tradingViewSymbol: string;
}

// Canonical TradingView chart and feed symbol mappings
export const TRADINGVIEW_SYMBOLS: Record<string, string> = {
  'BTC': 'BINANCE:BTCUSDT',
  'ETH/USD': 'BINANCE:ETHUSDT',
  'XAU/USD': 'TVC:GOLD',
  'XAG/USD': 'TVC:SILVER',
  'USOIL': 'NYMEX:CL1!',
  'EUR/USD': 'FX:EURUSD',
  'GBP/USD': 'FX:GBPUSD',
  'USD/JPY': 'FX:USDJPY',
  'CHF/JPY': 'FX_IDC:CHFJPY',
  'AUD/USD': 'FX:AUDUSD',
  'USD/CAD': 'FX:USDCAD',
  'NZD/USD': 'FX:NZDUSD',
  'USD/CHF': 'FX:USDCHF',
  'USTEC': 'NASDAQ:NDX',
  'AAPL': 'NASDAQ:AAPL',
  'NVDA': 'NASDAQ:NVDA',
  'AMD': 'NASDAQ:AMD',
  'BEKE': 'NYSE:BEKE',
  'LI': 'NASDAQ:LI',
};

export function getTradingViewSymbol(symbol: string): string {
  if (!symbol) return 'BINANCE:BTCUSDT';
  const clean = symbol.trim().toUpperCase();
  if (TRADINGVIEW_SYMBOLS[clean]) return TRADINGVIEW_SYMBOLS[clean];

  // Common aliases
  const aliases: Record<string, string> = {
    'BTC/USD': 'BINANCE:BTCUSDT',
    'BTCUSD': 'BINANCE:BTCUSDT',
    'ETH': 'BINANCE:ETHUSDT',
    'ETHUSD': 'BINANCE:ETHUSDT',
    'GOLD': 'TVC:GOLD',
    'XAUUSD': 'TVC:GOLD',
    'SILVER': 'TVC:SILVER',
    'XAGUSD': 'TVC:SILVER',
    'CL': 'NYMEX:CL1!',
    'OIL': 'NYMEX:CL1!',
    'WTI': 'NYMEX:CL1!',
    'EURUSD': 'FX:EURUSD',
    'GBPUSD': 'FX:GBPUSD',
    'USDJPY': 'FX:USDJPY',
    'CHFJPY': 'FX_IDC:CHFJPY',
    'AUDUSD': 'FX:AUDUSD',
    'USDCAD': 'FX:USDCAD',
    'NZDUSD': 'FX:NZDUSD',
    'USDCHF': 'FX:USDCHF',
    'NDX': 'NASDAQ:NDX',
    'NAS100': 'NASDAQ:NDX',
    'US100': 'NASDAQ:NDX',
  };

  return aliases[clean] || `FX:${clean.replace('/', '')}`;
}

/**
 * Checks real-world market operating hours and session status.
 * Enforces weekend market closures for Forex, Indices, Equities & Commodities
 * while keeping 24/7 assets (Crypto) active.
 */
export function getMarketSessionInfo(
  symbol: string,
  category: string = 'forex',
  date: Date = new Date()
): MarketSessionInfo {
  const normSymbol = (symbol || '').trim().toUpperCase().replace('/', '');
  const normCat = (category || '').toLowerCase();
  const tvSymbol = getTradingViewSymbol(symbol);

  // 1. 24/7/365 CRYPTO MARKETS
  if (normCat === 'crypto' || normSymbol === 'BTC' || normSymbol === 'ETHUSD' || normSymbol === 'BTCUSD') {
    return {
      isOpen: true,
      statusText: 'Market Open · 24/7 Continuous Trading',
      badgeText: 'Live',
      sessionSchedule: '24 hours / 7 days continuous',
      tradingViewSymbol: tvSymbol,
    };
  }

  // Current UTC time extraction
  const utcDay = date.getUTCDay(); // 0 = Sunday, 1 = Monday, ..., 5 = Friday, 6 = Saturday
  const utcHour = date.getUTCHours();
  const utcMinute = date.getUTCMinutes();
  const utcTimeMins = utcHour * 60 + utcMinute;

  // 2. FOREX PAIRS (EUR/USD, GBP/USD, USD/JPY, CHF/JPY, AUD/USD, USD/CAD, NZD/USD, USD/CHF)
  // Standard interbank session: Opens Sunday 21:00 UTC (5 PM EST), Closes Friday 21:00 UTC (5 PM EST)
  if (
    normCat === 'forex' ||
    ['EURUSD', 'GBPUSD', 'USDJPY', 'CHFJPY', 'AUDUSD', 'USDCAD', 'NZDUSD', 'USDCHF'].includes(normSymbol)
  ) {
    // Saturday: all day closed
    if (utcDay === 6) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        badgeText: 'Closed',
        nextOpenText: 'Opens Sunday 21:00 UTC (5:00 PM EST)',
        sessionSchedule: 'Sunday 21:00 UTC to Friday 21:00 UTC',
        tradingViewSymbol: tvSymbol,
      };
    }
    // Sunday before 21:00 UTC: closed
    if (utcDay === 0 && utcTimeMins < 21 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        badgeText: 'Closed',
        nextOpenText: 'Opens today at 21:00 UTC (5:00 PM EST)',
        sessionSchedule: 'Sunday 21:00 UTC to Friday 21:00 UTC',
        tradingViewSymbol: tvSymbol,
      };
    }
    // Friday after 21:00 UTC: closed for the weekend
    if (utcDay === 5 && utcTimeMins >= 21 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        badgeText: 'Closed',
        nextOpenText: 'Opens Sunday 21:00 UTC (5:00 PM EST)',
        sessionSchedule: 'Sunday 21:00 UTC to Friday 21:00 UTC',
        tradingViewSymbol: tvSymbol,
      };
    }

    return {
      isOpen: true,
      statusText: 'Market Open (Interbank Forex)',
      badgeText: 'Live',
      sessionSchedule: '24/5 Trading Session',
      tradingViewSymbol: tvSymbol,
    };
  }

  // 3. COMMODITIES (XAU/USD Gold, XAG/USD Silver, USOIL Crude Oil)
  // Trading break Friday 21:00 UTC to Sunday 22:00 UTC. Daily break Mon-Thu 21:00-22:00 UTC
  if (normCat === 'commodities' || ['XAUUSD', 'XAGUSD', 'USOIL', 'GOLD', 'SILVER', 'CL'].includes(normSymbol)) {
    if (utcDay === 6) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        badgeText: 'Closed',
        nextOpenText: 'Opens Sunday 22:00 UTC (6:00 PM EST)',
        sessionSchedule: 'Sunday 22:00 UTC to Friday 21:00 UTC',
        tradingViewSymbol: tvSymbol,
      };
    }
    if (utcDay === 0 && utcTimeMins < 22 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        badgeText: 'Closed',
        nextOpenText: 'Opens today at 22:00 UTC (6:00 PM EST)',
        sessionSchedule: 'Sunday 22:00 UTC to Friday 21:00 UTC',
        tradingViewSymbol: tvSymbol,
      };
    }
    if (utcDay === 5 && utcTimeMins >= 21 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        badgeText: 'Closed',
        nextOpenText: 'Opens Sunday 22:00 UTC (6:00 PM EST)',
        sessionSchedule: 'Sunday 22:00 UTC to Friday 21:00 UTC',
        tradingViewSymbol: tvSymbol,
      };
    }
    // Daily settlement break 21:00-22:00 UTC Mon-Thu
    if (utcDay >= 1 && utcDay <= 4 && utcTimeMins >= 21 * 60 && utcTimeMins < 22 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        badgeText: 'Closed',
        nextOpenText: 'Resumes today at 22:00 UTC',
        sessionSchedule: 'Daily 22:00 UTC to 21:00 UTC next day',
        tradingViewSymbol: tvSymbol,
      };
    }

    return {
      isOpen: true,
      statusText: 'Market Open (Spot Commodities)',
      badgeText: 'Live',
      sessionSchedule: 'Sunday 22:00 UTC to Friday 21:00 UTC',
      tradingViewSymbol: tvSymbol,
    };
  }

  // 4. US EQUITIES & INDICES (USTEC/NDX, AAPL, NVDA, AMD, BEKE, LI)
  // Monday to Friday: US Cash session 13:30 - 20:00 UTC (9:30 AM - 4:00 PM EST)
  // Extended trading session: 08:00 - 21:00 UTC
  // Weekend: Saturday & Sunday fully closed
  if (
    normCat === 'indices' ||
    normCat === 'stocks' ||
    ['USTEC', 'NDX', 'AAPL', 'NVDA', 'AMD', 'BEKE', 'LI'].includes(normSymbol)
  ) {
    if (utcDay === 0 || utcDay === 6) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        badgeText: 'Closed',
        nextOpenText: 'Opens Monday 13:30 UTC (9:30 AM EST)',
        sessionSchedule: 'Monday to Friday 13:30 - 20:00 UTC',
        tradingViewSymbol: tvSymbol,
      };
    }
    if (utcDay === 5 && utcTimeMins >= 21 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        badgeText: 'Closed',
        nextOpenText: 'Opens Monday 13:30 UTC (9:30 AM EST)',
        sessionSchedule: 'Monday to Friday 13:30 - 20:00 UTC',
        tradingViewSymbol: tvSymbol,
      };
    }
    // Outside US market operating hours
    if (utcTimeMins < 8 * 60 || utcTimeMins >= 21 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        badgeText: 'Closed',
        nextOpenText: 'Pre-market 08:00 UTC · Regular session 13:30 UTC',
        sessionSchedule: 'Monday to Friday 13:30 - 20:00 UTC',
        tradingViewSymbol: tvSymbol,
      };
    }

    return {
      isOpen: true,
      statusText: 'Market Open (US Regular Session)',
      badgeText: 'Live',
      sessionSchedule: 'Monday to Friday 13:30 - 20:00 UTC',
      tradingViewSymbol: tvSymbol,
    };
  }

  // Fallback
  return {
    isOpen: true,
    statusText: 'Market Open',
    badgeText: 'Live',
    sessionSchedule: 'Standard market hours',
    tradingViewSymbol: tvSymbol,
  };
}
