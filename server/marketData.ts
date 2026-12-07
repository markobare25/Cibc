import WebSocket from 'ws';
import https from 'https';

export interface MarketQuote {
  symbol: string;
  name: string;
  category: 'crypto' | 'forex' | 'indices' | 'commodities' | 'stocks';
  price: number;
  bid: number;
  ask: number;
  spread: number;
  change24h: number;
  high24h: number;
  low24h: number;
  sparkline: number[];
  leverageTier: string;
  digits: number;
  pipSize: number;
  contractSize: number;
  isFavorite?: boolean;
  isMarketOpen?: boolean;
  marketStatusText?: string;
  nextOpenText?: string;
  tradingViewSymbol?: string;
  lastUpdated: number;
  isUnavailable?: boolean;
}

export interface MarketFeedStatus {
  status: 'connected' | 'reconnecting' | 'unavailable';
  provider: string;
  lastUpdate: string;
  lastUpdateTimestamp: number;
  trackedSymbolsCount: number;
}

// Canonical TradingView symbol mapping
export const TRADINGVIEW_SYMBOLS_MAP: Record<string, string> = {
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

/**
 * Validates real-world market operating hours:
 * - Crypto: 24/7 continuous trading
 * - Forex: Closed Friday 21:00 UTC through Sunday 21:00 UTC (weekends)
 * - Commodities: Closed weekends and daily maintenance break 21:00-22:00 UTC
 * - US Equities & Indices: Cash sessions Mon-Fri, closed weekends and outside hours
 */
export function checkMarketSession(
  symbol: string,
  category: string = 'forex',
  date: Date = new Date()
): {
  isOpen: boolean;
  statusText: string;
  nextOpenText?: string;
  tradingViewSymbol: string;
} {
  const normSymbol = (symbol || '').trim().toUpperCase().replace('/', '');
  const normCat = (category || '').toLowerCase();
  const tvSymbol = TRADINGVIEW_SYMBOLS_MAP[symbol] || TRADINGVIEW_SYMBOLS_MAP[normSymbol] || `FX:${normSymbol}`;

  // 1. 24/7 CRYPTO ASSETS
  if (normCat === 'crypto' || normSymbol === 'BTC' || normSymbol === 'ETHUSD' || normSymbol === 'BTCUSD') {
    return {
      isOpen: true,
      statusText: 'Market Open · 24/7 Continuous Trading',
      tradingViewSymbol: tvSymbol,
    };
  }

  const utcDay = date.getUTCDay(); // 0 = Sun, 6 = Sat
  const utcHour = date.getUTCHours();
  const utcMinute = date.getUTCMinutes();
  const utcTimeMins = utcHour * 60 + utcMinute;

  // 2. FOREX PAIRS
  if (
    normCat === 'forex' ||
    ['EURUSD', 'GBPUSD', 'USDJPY', 'CHFJPY', 'AUDUSD', 'USDCAD', 'NZDUSD', 'USDCHF'].includes(normSymbol)
  ) {
    if (utcDay === 6) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        nextOpenText: 'Opens Sunday 21:00 UTC (5:00 PM EST)',
        tradingViewSymbol: tvSymbol,
      };
    }
    if (utcDay === 0 && utcTimeMins < 21 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        nextOpenText: 'Opens today at 21:00 UTC (5:00 PM EST)',
        tradingViewSymbol: tvSymbol,
      };
    }
    if (utcDay === 5 && utcTimeMins >= 21 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        nextOpenText: 'Opens Sunday 21:00 UTC (5:00 PM EST)',
        tradingViewSymbol: tvSymbol,
      };
    }

    return {
      isOpen: true,
      statusText: 'Market Open (Interbank Forex)',
      tradingViewSymbol: tvSymbol,
    };
  }

  // 3. COMMODITIES (Gold XAU/USD, Silver XAG/USD, Crude Oil USOIL)
  if (normCat === 'commodities' || ['XAUUSD', 'XAGUSD', 'USOIL', 'GOLD', 'SILVER', 'CL'].includes(normSymbol)) {
    if (utcDay === 6) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        nextOpenText: 'Opens Sunday 22:00 UTC (6:00 PM EST)',
        tradingViewSymbol: tvSymbol,
      };
    }
    if (utcDay === 0 && utcTimeMins < 22 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        nextOpenText: 'Opens today at 22:00 UTC (6:00 PM EST)',
        tradingViewSymbol: tvSymbol,
      };
    }
    if (utcDay === 5 && utcTimeMins >= 21 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        nextOpenText: 'Opens Sunday 22:00 UTC (6:00 PM EST)',
        tradingViewSymbol: tvSymbol,
      };
    }
    if (utcDay >= 1 && utcDay <= 4 && utcTimeMins >= 21 * 60 && utcTimeMins < 22 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        nextOpenText: 'Resumes at 22:00 UTC',
        tradingViewSymbol: tvSymbol,
      };
    }

    return {
      isOpen: true,
      statusText: 'Market Open (Spot Commodities)',
      tradingViewSymbol: tvSymbol,
    };
  }

  // 4. US EQUITIES & INDICES (USTEC, AAPL, NVDA, AMD, BEKE, LI)
  if (
    normCat === 'indices' ||
    normCat === 'stocks' ||
    ['USTEC', 'NDX', 'AAPL', 'NVDA', 'AMD', 'BEKE', 'LI'].includes(normSymbol)
  ) {
    if (utcDay === 0 || utcDay === 6) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        nextOpenText: 'Opens Monday 13:30 UTC (9:30 AM EST)',
        tradingViewSymbol: tvSymbol,
      };
    }
    if (utcDay === 5 && utcTimeMins >= 21 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        nextOpenText: 'Opens Monday 13:30 UTC (9:30 AM EST)',
        tradingViewSymbol: tvSymbol,
      };
    }
    if (utcTimeMins < 8 * 60 || utcTimeMins >= 21 * 60) {
      return {
        isOpen: false,
        statusText: 'Market Closed',
        nextOpenText: 'Pre-market 08:00 UTC · Regular 13:30 UTC',
        tradingViewSymbol: tvSymbol,
      };
    }

    return {
      isOpen: true,
      statusText: 'Market Open (US Regular Session)',
      tradingViewSymbol: tvSymbol,
    };
  }

  return {
    isOpen: true,
    statusText: 'Market Open',
    tradingViewSymbol: tvSymbol,
  };
}

// Instrument definitions (zero fabricated prices; hydrated exclusively by live upstream market providers)
const INSTRUMENT_DEFINITIONS: Array<Omit<MarketQuote, 'price' | 'bid' | 'ask' | 'spread' | 'change24h' | 'high24h' | 'low24h' | 'sparkline' | 'lastUpdated'>> = [
  {
    symbol: 'BTC',
    name: 'Bitcoin vs US Dollar',
    category: 'crypto',
    leverageTier: 'III',
    digits: 2,
    pipSize: 1.0,
    contractSize: 1,
    isFavorite: true,
    tradingViewSymbol: 'BINANCE:BTCUSDT',
  },
  {
    symbol: 'XAU/USD',
    name: 'Gold vs US Dollar',
    category: 'commodities',
    leverageTier: 'III',
    digits: 2,
    pipSize: 0.1,
    contractSize: 100,
    isFavorite: true,
    tradingViewSymbol: 'TVC:GOLD',
  },
  {
    symbol: 'XAG/USD',
    name: 'Silver vs US Dollar',
    category: 'commodities',
    leverageTier: 'III',
    digits: 3,
    pipSize: 0.01,
    contractSize: 5000,
    isFavorite: true,
    tradingViewSymbol: 'TVC:SILVER',
  },
  {
    symbol: 'EUR/USD',
    name: 'Euro vs US Dollar',
    category: 'forex',
    leverageTier: 'III',
    digits: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    isFavorite: true,
    tradingViewSymbol: 'FX:EURUSD',
  },
  {
    symbol: 'GBP/USD',
    name: 'Great Britain Pound vs US Dollar',
    category: 'forex',
    leverageTier: 'III',
    digits: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    isFavorite: true,
    tradingViewSymbol: 'FX:GBPUSD',
  },
  {
    symbol: 'USD/JPY',
    name: 'US Dollar vs Japanese Yen',
    category: 'forex',
    leverageTier: 'III',
    digits: 3,
    pipSize: 0.01,
    contractSize: 100000,
    isFavorite: true,
    tradingViewSymbol: 'FX:USDJPY',
  },
  {
    symbol: 'AUD/USD',
    name: 'Australian Dollar vs US Dollar',
    category: 'forex',
    leverageTier: 'III',
    digits: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    isFavorite: false,
    tradingViewSymbol: 'FX:AUDUSD',
  },
  {
    symbol: 'USD/CAD',
    name: 'US Dollar vs Canadian Dollar',
    category: 'forex',
    leverageTier: 'III',
    digits: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    isFavorite: false,
    tradingViewSymbol: 'FX:USDCAD',
  },
  {
    symbol: 'NZD/USD',
    name: 'New Zealand Dollar vs US Dollar',
    category: 'forex',
    leverageTier: 'III',
    digits: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    isFavorite: false,
    tradingViewSymbol: 'FX:NZDUSD',
  },
  {
    symbol: 'USD/CHF',
    name: 'US Dollar vs Swiss Franc',
    category: 'forex',
    leverageTier: 'III',
    digits: 5,
    pipSize: 0.0001,
    contractSize: 100000,
    isFavorite: false,
    tradingViewSymbol: 'FX:USDCHF',
  },
  {
    symbol: 'CHF/JPY',
    name: 'Swiss Franc vs Japanese Yen',
    category: 'forex',
    leverageTier: 'III',
    digits: 3,
    pipSize: 0.01,
    contractSize: 100000,
    isFavorite: false,
    tradingViewSymbol: 'FX_IDC:CHFJPY',
  },
  {
    symbol: 'ETH/USD',
    name: 'Ethereum vs US Dollar',
    category: 'crypto',
    leverageTier: 'III',
    digits: 2,
    pipSize: 0.1,
    contractSize: 1,
    isFavorite: false,
    tradingViewSymbol: 'BINANCE:ETHUSDT',
  },
  {
    symbol: 'USOIL',
    name: 'Crude Oil',
    category: 'commodities',
    leverageTier: 'III',
    digits: 2,
    pipSize: 0.01,
    contractSize: 1000,
    isFavorite: true,
    tradingViewSymbol: 'NYMEX:CL1!',
  },
  {
    symbol: 'USTEC',
    name: 'US Tech 100 Index',
    category: 'indices',
    leverageTier: 'III',
    digits: 2,
    pipSize: 1.0,
    contractSize: 10,
    isFavorite: true,
    tradingViewSymbol: 'NASDAQ:NDX',
  },
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    category: 'stocks',
    leverageTier: 'III',
    digits: 2,
    pipSize: 0.01,
    contractSize: 100,
    isFavorite: true,
    tradingViewSymbol: 'NASDAQ:AAPL',
  },
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    category: 'stocks',
    leverageTier: 'III',
    digits: 2,
    pipSize: 0.01,
    contractSize: 100,
    isFavorite: false,
    tradingViewSymbol: 'NASDAQ:NVDA',
  },
  {
    symbol: 'AMD',
    name: 'Advanced Micro Devices',
    category: 'stocks',
    leverageTier: 'III',
    digits: 2,
    pipSize: 0.01,
    contractSize: 100,
    isFavorite: false,
    tradingViewSymbol: 'NASDAQ:AMD',
  },
  {
    symbol: 'BEKE',
    name: 'KE Holdings Inc.',
    category: 'stocks',
    leverageTier: 'III',
    digits: 2,
    pipSize: 0.01,
    contractSize: 100,
    isFavorite: false,
    tradingViewSymbol: 'NYSE:BEKE',
  },
  {
    symbol: 'LI',
    name: 'Li Auto Inc.',
    category: 'stocks',
    leverageTier: 'III',
    digits: 2,
    pipSize: 0.01,
    contractSize: 100,
    isFavorite: false,
    tradingViewSymbol: 'NASDAQ:LI',
  },
];

const YAHOO_SYMBOLS_MAP: Record<string, string> = {
  'BTC': 'BTC-USD',
  'ETH/USD': 'ETH-USD',
  'XAU/USD': 'GC=F',
  'XAG/USD': 'SI=F',
  'USOIL': 'CL=F',
  'EUR/USD': 'EURUSD=X',
  'GBP/USD': 'GBPUSD=X',
  'USD/JPY': 'USDJPY=X',
  'CHF/JPY': 'CHFJPY=X',
  'AUD/USD': 'AUDUSD=X',
  'USD/CAD': 'USDCAD=X',
  'NZD/USD': 'NZDUSD=X',
  'USD/CHF': 'USDCHF=X',
  'USTEC': '^NDX',
  'AAPL': 'AAPL',
  'NVDA': 'NVDA',
  'AMD': 'AMD',
  'BEKE': 'BEKE',
  'LI': 'LI',
};

type QuoteListener = (updatedQuote: MarketQuote, allQuotes: Map<string, MarketQuote>) => void;

class MarketDataService {
  private quotes: Map<string, MarketQuote> = new Map();
  private wsClients: Set<WebSocket> = new Set();
  private sseClients: Set<any> = new Set();
  private quoteListeners: Set<QuoteListener> = new Set();
  private binanceWs: WebSocket | null = null;
  private isConnectingBinance = false;
  private binanceConnected = false;
  private binanceReconnectTimeout: NodeJS.Timeout | null = null;
  private pollInterval: NodeJS.Timeout | null = null;
  private healthInterval: NodeJS.Timeout | null = null;
  private lastUpdateTimestamp = 0;
  private lastTvSuccessTimestamp = 0;
  private lastYahooSuccessTimestamp = 0;
  private lastBinanceTickTimestamp = 0;
  private lastTvAttemptAt = 0;
  private tvBlockedUntil = 0;
  private tvConsecutiveFailures = 0;
  private lastTvSymbolUpdate: Map<string, number> = new Map();
  private lastYahooClosedRefreshAt = 0;
  private feedStatus: 'connected' | 'reconnecting' | 'unavailable' = 'reconnecting';
  private started = false;

  constructor() {
    INSTRUMENT_DEFINITIONS.forEach((def) => {
      const session = checkMarketSession(def.symbol, def.category);
      this.quotes.set(def.symbol, {
        ...def,
        price: 0,
        bid: 0,
        ask: 0,
        spread: 0,
        change24h: 0,
        high24h: 0,
        low24h: 0,
        sparkline: [],
        isMarketOpen: session.isOpen,
        marketStatusText: session.statusText,
        nextOpenText: session.nextOpenText,
        tradingViewSymbol: session.tradingViewSymbol,
        lastUpdated: 0,
        isUnavailable: true,
      });
    });
  }

  public async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    console.log('[MarketData] Starting TradingView + Exchange + Yahoo Finance Live Market Data Engine...');

    this.connectBinanceStream();
    this.startSessionAndHealthMonitor();

    // Perform initial upstream hydration before finishing start (bounded to 6s)
    // Prioritize TradingView scanner + Binance REST first, then fill any remaining gaps from Yahoo & free FX/Crypto APIs
    await Promise.race([
      (async () => {
        await Promise.allSettled([
          this.fetchTradingViewData(),
          this.fetchBinanceRestSeed(),
        ]);
        if (this.hasMissingNonCryptoQuotes() || this.hasMissingAnyQuotes()) {
          await Promise.allSettled([
            this.fetchYahooFinanceData(false),
            this.fetchFreePublicFallbacks(),
          ]);
        }
      })(),
      new Promise<void>((resolve) => setTimeout(resolve, 6000)),
    ]);

    this.startNonCryptoPolling();
  }

  public onQuoteUpdate(listener: QuoteListener): () => void {
    this.quoteListeners.add(listener);
    return () => {
      this.quoteListeners.delete(listener);
    };
  }

  private notifyListeners(quote: MarketQuote): void {
    this.quoteListeners.forEach((fn) => {
      try {
        fn(quote, this.quotes);
      } catch (err) {
        console.error('[MarketData] Quote listener error:', err);
      }
    });
  }

  private hasAnyOpenNonCryptoSession(): boolean {
    for (const q of this.quotes.values()) {
      if (q.category !== 'crypto' && checkMarketSession(q.symbol, q.category).isOpen) {
        return true;
      }
    }
    return false;
  }

  private hasMissingNonCryptoQuotes(): boolean {
    for (const q of this.quotes.values()) {
      if (q.category !== 'crypto' && (q.isUnavailable || q.price <= 0)) {
        return true;
      }
    }
    return false;
  }

  private hasMissingAnyQuotes(): boolean {
    for (const q of this.quotes.values()) {
      if (q.isUnavailable || q.price <= 0) {
        return true;
      }
    }
    return false;
  }

  /**
   * Monitors market session open/close transitions and feed freshness without inventing price movements.
   */
  private startSessionAndHealthMonitor(): void {
    this.healthInterval = setInterval(() => {
      const now = Date.now();

      // Update market session open/close status accurately
      this.quotes.forEach((q, symbol) => {
        const session = checkMarketSession(symbol, q.category);
        if (
          q.isMarketOpen !== session.isOpen ||
          q.marketStatusText !== session.statusText ||
          q.nextOpenText !== session.nextOpenText
        ) {
          const updated: MarketQuote = {
            ...q,
            isMarketOpen: session.isOpen,
            marketStatusText: session.statusText,
            nextOpenText: session.nextOpenText,
          };
          this.quotes.set(symbol, updated);
          this.broadcastTick(updated);
        }
      });

      const tvAge = this.lastTvSuccessTimestamp > 0 ? now - this.lastTvSuccessTimestamp : Infinity;
      const yahooAge = this.lastYahooSuccessTimestamp > 0 ? now - this.lastYahooSuccessTimestamp : Infinity;
      const nonCryptoAge = Math.min(tvAge, yahooAge);
      const binanceAge = this.lastBinanceTickTimestamp > 0 ? now - this.lastBinanceTickTimestamp : Infinity;
      const hasCrypto = this.binanceConnected || binanceAge <= 25000;
      const hasNonCrypto = !this.hasMissingNonCryptoQuotes() && nonCryptoAge <= 120000;

      let nextStatus: 'connected' | 'reconnecting' | 'unavailable' = this.feedStatus;
      if (hasCrypto && hasNonCrypto) {
        nextStatus = 'connected';
      } else if (hasCrypto || nonCryptoAge <= 180000) {
        nextStatus = 'reconnecting';
      } else {
        nextStatus = 'unavailable';
      }

      if (nextStatus !== this.feedStatus) {
        this.feedStatus = nextStatus;
        this.broadcastStatus();
      }
    }, 5000);
  }

  private startNonCryptoPolling(): void {
    this.pollInterval = setInterval(async () => {
      const now = Date.now();
      const anyOpen = this.hasAnyOpenNonCryptoSession();
      const anyMissing = this.hasMissingAnyQuotes();

      // 1. Poll TradingView scanner (10s when open, 30s when closed, or immediately if quotes missing)
      const tvMinInterval = anyMissing ? 8000 : (anyOpen ? 10000 : 30000);
      if (now >= this.tvBlockedUntil && now - this.lastTvAttemptAt >= tvMinInterval) {
        await this.fetchTradingViewData();
      }

      // 2. Poll Yahoo Finance for open/missing symbols every 10s, or full closed refresh every 60s
      if (this.hasMissingNonCryptoQuotes() || anyOpen || now - this.lastYahooClosedRefreshAt >= 60000) {
        await this.fetchYahooFinanceData(anyOpen && !this.hasMissingNonCryptoQuotes());
      }

      // 3. Periodically refresh Binance 24h REST stats (change24h / high24h / low24h) as backup
      if (!this.binanceConnected || now - this.lastBinanceTickTimestamp > 15000) {
        await this.fetchBinanceRestSeed();
      }

      // 4. Free zero-key fallback if any quote is still missing
      if (this.hasMissingAnyQuotes()) {
        await this.fetchFreePublicFallbacks();
      }
    }, 10000);
  }

  private async fetchBinanceRestSeed(): Promise<void> {
    return new Promise((resolve) => {
      const req = https.get(
        'https://api.binance.com/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22,%22ETHUSDT%22%5D',
        { timeout: 3500 },
        (res) => {
          let body = '';
          res.on('data', (chunk) => (body += chunk));
          res.on('end', () => {
            try {
              if (res.statusCode === 200) {
                const items = JSON.parse(body);
                if (Array.isArray(items)) {
                  const map: Record<string, string> = { BTCUSDT: 'BTC', ETHUSDT: 'ETH/USD' };
                  const now = Date.now();
                  for (const item of items) {
                    const appSymbol = map[item.symbol];
                    if (!appSymbol) continue;
                    const current = this.quotes.get(appSymbol);
                    if (!current) continue;

                    const lastPrice = parseFloat(item.lastPrice);
                    const bid = parseFloat(item.bidPrice) || lastPrice;
                    const ask = parseFloat(item.askPrice) || lastPrice;
                    const change = parseFloat(item.priceChangePercent);
                    const high = parseFloat(item.highPrice);
                    const low = parseFloat(item.lowPrice);
                    if (!Number.isFinite(lastPrice) || lastPrice <= 0) continue;

                    const digits = current.digits;
                    const mid = Number(lastPrice.toFixed(digits));
                    const bidPrice = Number(bid.toFixed(digits));
                    const askPrice = Number(ask.toFixed(digits));
                    const spread = Number(Math.max(0, (askPrice - bidPrice) / (current.pipSize || 0.1)).toFixed(1));
                    const high24h = Number.isFinite(high) && high > 0 ? Number(high.toFixed(digits)) : mid;
                    const low24h = Number.isFinite(low) && low > 0 ? Number(low.toFixed(digits)) : mid;
                    const change24h = Number.isFinite(change) ? Number(change.toFixed(2)) : current.change24h;
                    const session = checkMarketSession(appSymbol, current.category);
                    const sparkline = current.sparkline.length > 0
                      ? [...current.sparkline.slice(-14), mid]
                      : [low24h, mid];

                    const updated: MarketQuote = {
                      ...current,
                      price: mid,
                      bid: bidPrice,
                      ask: askPrice,
                      spread,
                      change24h,
                      high24h,
                      low24h,
                      sparkline,
                      isMarketOpen: session.isOpen,
                      marketStatusText: session.statusText,
                      nextOpenText: session.nextOpenText,
                      lastUpdated: now,
                      isUnavailable: false,
                    };
                    this.quotes.set(appSymbol, updated);
                    this.lastUpdateTimestamp = now;
                    this.lastBinanceTickTimestamp = now;
                    this.broadcastTick(updated);
                    this.notifyListeners(updated);
                  }
                }
              }
            } catch {
              // ignore parse failure
            }
            resolve();
          });
        }
      );
      req.on('error', () => resolve());
      req.on('timeout', () => {
        req.destroy();
        resolve();
      });
    });
  }

  private async fetchYahooFinanceData(openOnly: boolean): Promise<void> {
    const now = Date.now();
    const targets: Array<{ appSymbol: string; yahooSymbol: string; current: MarketQuote; isOpen: boolean }> = [];

    for (const [appSymbol, current] of this.quotes.entries()) {
      const yahooSymbol = YAHOO_SYMBOLS_MAP[appSymbol];
      if (!yahooSymbol) continue;

      // Crypto uses Binance as primary; only fetch from Yahoo if Binance hasn't populated it
      if (current.category === 'crypto' && current.price > 0 && !current.isUnavailable) {
        continue;
      }

      // If TradingView updated this symbol within the last 45s, keep TradingView's authoritative quote
      const tvUpdatedAt = this.lastTvSymbolUpdate.get(appSymbol) || 0;
      if (now - tvUpdatedAt < 45000 && current.price > 0 && !current.isUnavailable) {
        continue;
      }

      const session = checkMarketSession(appSymbol, current.category);
      const needsHydration = current.isUnavailable || current.price <= 0;
      if (openOnly && !session.isOpen && !needsHydration) {
        continue;
      }

      targets.push({ appSymbol, yahooSymbol, current, isOpen: session.isOpen });
    }

    if (targets.length === 0) return;

    let updatedCount = 0;
    const concurrency = 6;

    for (let i = 0; i < targets.length; i += concurrency) {
      const batch = targets.slice(i, i + concurrency);
      const results = await Promise.all(
        batch.map((t) => this.fetchSingleYahooChart(t.yahooSymbol).then((data) => ({ ...t, data })))
      );

      for (const item of results) {
        if (!item.data) continue;
        const { appSymbol, current, data } = item;
        const session = checkMarketSession(current.symbol, current.category);
        const digits = current.digits;
        const closePrice = Number(data.price.toFixed(digits));

        // Do not overwrite closed market price with identical stale data unless missing
        const finalPrice = (!session.isOpen && !current.isUnavailable && current.price > 0)
          ? current.price
          : closePrice;
        const bidPrice = finalPrice;
        const askPrice = finalPrice;
        const spread = Number(Math.max(0, (askPrice - bidPrice) / (current.pipSize || 0.01)).toFixed(1));
        const highPrice = data.high > 0
          ? Number(data.high.toFixed(digits))
          : (current.high24h > 0 ? Math.max(current.high24h, finalPrice) : finalPrice);
        const lowPrice = data.low > 0
          ? Number(data.low.toFixed(digits))
          : (current.low24h > 0 ? Math.min(current.low24h, finalPrice) : finalPrice);
        const change = Number.isFinite(data.changePercent)
          ? Number(data.changePercent.toFixed(2))
          : current.change24h;

        let nextSparkline = current.sparkline;
        if (data.sparkline.length >= 2 && nextSparkline.length < 2) {
          nextSparkline = data.sparkline.slice(-15).map((n) => Number(n.toFixed(digits)));
        } else if (nextSparkline.length === 0) {
          nextSparkline = [lowPrice, finalPrice];
        } else if (session.isOpen && nextSparkline[nextSparkline.length - 1] !== finalPrice) {
          nextSparkline = [...nextSparkline.slice(-14), finalPrice];
        }

        const priceChanged =
          current.isUnavailable ||
          current.price !== finalPrice ||
          current.change24h !== change ||
          current.isMarketOpen !== session.isOpen;

        const updated: MarketQuote = {
          ...current,
          price: finalPrice,
          bid: bidPrice,
          ask: askPrice,
          spread,
          change24h: change,
          high24h: highPrice,
          low24h: lowPrice,
          sparkline: nextSparkline,
          isMarketOpen: session.isOpen,
          marketStatusText: session.statusText,
          nextOpenText: session.nextOpenText,
          lastUpdated: now,
          isUnavailable: false,
        };

        this.quotes.set(appSymbol, updated);
        updatedCount++;

        if (priceChanged) {
          this.broadcastTick(updated);
          if (session.isOpen) {
            this.notifyListeners(updated);
          }
        }
      }
    }

    if (updatedCount > 0) {
      this.lastYahooSuccessTimestamp = now;
      this.lastYahooClosedRefreshAt = now;
      this.lastUpdateTimestamp = now;
      const prevStatus = this.feedStatus;
      if (!this.hasMissingNonCryptoQuotes()) {
        this.feedStatus = 'connected';
        if (prevStatus !== 'connected') {
          this.broadcastStatus();
        }
      }
    }
  }

  private fetchSingleYahooChart(
    yahooSymbol: string
  ): Promise<{ price: number; changePercent: number; high: number; low: number; sparkline: number[] } | null> {
    const fetchHost = (hostname: string): Promise<{ price: number; changePercent: number; high: number; low: number; sparkline: number[] } | null> =>
      new Promise((resolve) => {
        const reqPath = `/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=15m&range=1d`;
        const req = https.get(
          {
            hostname,
            path: reqPath,
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              'Accept': 'application/json',
            },
            timeout: 4500,
          },
          (res) => {
            let body = '';
            res.on('data', (c) => (body += c));
            res.on('end', () => {
              try {
                if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
                  resolve(null);
                  return;
                }
                const parsed = JSON.parse(body);
                const result = parsed?.chart?.result?.[0];
                const meta = result?.meta;
                const price = typeof meta?.regularMarketPrice === 'number' ? meta.regularMarketPrice : NaN;
                if (!Number.isFinite(price) || price <= 0) {
                  resolve(null);
                  return;
                }
                const prevClose = typeof meta?.chartPreviousClose === 'number' && meta.chartPreviousClose > 0
                  ? meta.chartPreviousClose
                  : (typeof meta?.previousClose === 'number' && meta.previousClose > 0 ? meta.previousClose : 0);
                const changePercent = prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0;
                const high = typeof meta?.regularMarketDayHigh === 'number' && meta.regularMarketDayHigh > 0
                  ? meta.regularMarketDayHigh
                  : price;
                const low = typeof meta?.regularMarketDayLow === 'number' && meta.regularMarketDayLow > 0
                  ? meta.regularMarketDayLow
                  : price;
                const rawCloses = result?.indicators?.quote?.[0]?.close;
                const sparkline = Array.isArray(rawCloses)
                  ? rawCloses.filter((x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0)
                  : [];

                resolve({ price, changePercent, high, low, sparkline });
              } catch {
                resolve(null);
              }
            });
          }
        );

        req.on('error', () => resolve(null));
        req.on('timeout', () => {
          req.destroy();
          resolve(null);
        });
      });

    return fetchHost('query1.finance.yahoo.com').then((res) => res || fetchHost('query2.finance.yahoo.com'));
  }

  private getJson(url: string): Promise<any | null> {
    return new Promise((resolve) => {
      const req = https.get(
        url,
        {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'application/json',
          },
          timeout: 4500,
        },
        (res) => {
          let body = '';
          res.on('data', (c) => (body += c));
          res.on('end', () => {
            try {
              if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
                resolve(JSON.parse(body));
              } else {
                resolve(null);
              }
            } catch {
              resolve(null);
            }
          });
        }
      );
      req.on('error', () => resolve(null));
      req.on('timeout', () => {
        req.destroy();
        resolve(null);
      });
    });
  }

  private async fetchFreePublicFallbacks(): Promise<void> {
    const now = Date.now();
    const applyPrice = (appSymbol: string, price: number) => {
      if (!Number.isFinite(price) || price <= 0) return;
      const current = this.quotes.get(appSymbol);
      if (!current || (!current.isUnavailable && current.price > 0)) return;
      const session = checkMarketSession(appSymbol, current.category);
      const rounded = Number(price.toFixed(current.digits));
      const updated: MarketQuote = {
        ...current,
        price: rounded,
        bid: rounded,
        ask: rounded,
        spread: 0,
        high24h: current.high24h > 0 ? Math.max(current.high24h, rounded) : rounded,
        low24h: current.low24h > 0 ? Math.min(current.low24h, rounded) : rounded,
        sparkline: current.sparkline.length > 0 ? [...current.sparkline.slice(-14), rounded] : [rounded, rounded],
        isMarketOpen: session.isOpen,
        marketStatusText: session.statusText,
        nextOpenText: session.nextOpenText,
        lastUpdated: now,
        isUnavailable: false,
      };
      this.quotes.set(appSymbol, updated);
      this.lastUpdateTimestamp = now;
      this.broadcastTick(updated);
    };

    // Free FX rates from open.er-api.com (no API key)
    const fxSymbols = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'CHF/JPY', 'AUD/USD', 'USD/CAD', 'NZD/USD', 'USD/CHF'];
    if (fxSymbols.some((s) => { const q = this.quotes.get(s); return !q || q.isUnavailable || q.price <= 0; })) {
      const fxData = await this.getJson('https://open.er-api.com/v6/latest/USD');
      const r = fxData?.rates;
      if (r) {
        if (r.EUR > 0) applyPrice('EUR/USD', 1 / r.EUR);
        if (r.GBP > 0) applyPrice('GBP/USD', 1 / r.GBP);
        if (r.JPY > 0) applyPrice('USD/JPY', r.JPY);
        if (r.JPY > 0 && r.CHF > 0) applyPrice('CHF/JPY', r.JPY / r.CHF);
        if (r.AUD > 0) applyPrice('AUD/USD', 1 / r.AUD);
        if (r.CAD > 0) applyPrice('USD/CAD', r.CAD);
        if (r.NZD > 0) applyPrice('NZD/USD', 1 / r.NZD);
        if (r.CHF > 0) applyPrice('USD/CHF', r.CHF);
      }
    }

    // Free Crypto spot fallback from Coinbase (no API key)
    const btc = this.quotes.get('BTC');
    if (!btc || btc.isUnavailable || btc.price <= 0) {
      const cb = await this.getJson('https://api.coinbase.com/v2/prices/BTC-USD/spot');
      const p = parseFloat(cb?.data?.amount);
      if (Number.isFinite(p) && p > 0) applyPrice('BTC', p);
    }
    const eth = this.quotes.get('ETH/USD');
    if (!eth || eth.isUnavailable || eth.price <= 0) {
      const cb = await this.getJson('https://api.coinbase.com/v2/prices/ETH-USD/spot');
      const p = parseFloat(cb?.data?.amount);
      if (Number.isFinite(p) && p > 0) applyPrice('ETH/USD', p);
    }
  }

  private async fetchTradingViewData(): Promise<void> {
    const now = Date.now();
    if (now < this.tvBlockedUntil) return;
    this.lastTvAttemptAt = now;

    try {
      const responses = await Promise.all([
        this.postTradingViewScanner('https://scanner.tradingview.com/forex/scan', [
          'FX:EURUSD',
          'FX:GBPUSD',
          'FX:USDJPY',
          'FX_IDC:CHFJPY',
          'FX:AUDUSD',
          'FX:USDCAD',
          'FX:NZDUSD',
          'FX:USDCHF',
        ]),
        this.postTradingViewScanner('https://scanner.tradingview.com/crypto/scan', [
          'BINANCE:BTCUSDT',
          'BINANCE:ETHUSDT',
        ]),
        this.postTradingViewScanner('https://scanner.tradingview.com/america/scan', [
          'NASDAQ:NDX',
          'NASDAQ:AAPL',
          'NASDAQ:NVDA',
          'NASDAQ:AMD',
          'NYSE:BEKE',
          'NASDAQ:LI',
        ]),
        this.postTradingViewScanner('https://scanner.tradingview.com/global/scan', [
          'TVC:GOLD',
          'TVC:SILVER',
          'NYMEX:CL1!',
        ]),
      ]);

      const allBlocked = responses.every((r) => r.rateLimited);
      if (allBlocked) {
        this.tvConsecutiveFailures = Math.min(this.tvConsecutiveFailures + 1, 5);
        const backoffMs = Math.min(300000, 30000 * Math.pow(2, this.tvConsecutiveFailures - 1));
        this.tvBlockedUntil = Date.now() + backoffMs;
        console.warn(`[MarketData] TradingView scanner rate-limited (403/429); backing off ${Math.round(backoffMs / 1000)}s and relying on Yahoo Finance + Binance feeds.`);
        return;
      }

      const tickerToSymbol: Record<string, string> = {
        'FX:EURUSD': 'EUR/USD',
        'FX:GBPUSD': 'GBP/USD',
        'FX:USDJPY': 'USD/JPY',
        'FX_IDC:CHFJPY': 'CHF/JPY',
        'FX:AUDUSD': 'AUD/USD',
        'FX:USDCAD': 'USD/CAD',
        'FX:NZDUSD': 'NZD/USD',
        'FX:USDCHF': 'USD/CHF',
        'BINANCE:BTCUSDT': 'BTC',
        'BINANCE:ETHUSDT': 'ETH/USD',
        'NASDAQ:NDX': 'USTEC',
        'NASDAQ:AAPL': 'AAPL',
        'NASDAQ:NVDA': 'NVDA',
        'NASDAQ:AMD': 'AMD',
        'NYSE:BEKE': 'BEKE',
        'NASDAQ:LI': 'LI',
        'TVC:GOLD': 'XAU/USD',
        'TVC:SILVER': 'XAG/USD',
        'NYMEX:CL1!': 'USOIL',
      };

      const allResults = responses.flatMap((r) => (!r.rateLimited && Array.isArray(r.data) ? r.data : []));
      if (allResults.length === 0) return;

      this.tvConsecutiveFailures = 0;
      const updateNow = Date.now();
      let updatedCount = 0;

      for (const item of allResults) {
        if (!item || !item.s || !Array.isArray(item.d)) continue;
        const appSymbol = tickerToSymbol[item.s];
        if (!appSymbol) continue;

        const current = this.quotes.get(appSymbol);
        if (!current) continue;

        const [close, bidVal, askVal, changePercent, highVal, lowVal] = item.d;
        if (typeof close !== 'number' || isNaN(close) || close <= 0) continue;

        const session = checkMarketSession(current.symbol, current.category);
        const digits = current.digits;
        const closePrice = Number(close.toFixed(digits));
        const highPrice = typeof highVal === 'number' && highVal > 0
          ? Number(highVal.toFixed(digits))
          : (current.high24h > 0 ? Math.max(current.high24h, closePrice) : closePrice);
        const lowPrice = typeof lowVal === 'number' && lowVal > 0
          ? Number(lowVal.toFixed(digits))
          : (current.low24h > 0 ? Math.min(current.low24h, closePrice) : closePrice);
        const change = typeof changePercent === 'number' && Number.isFinite(changePercent)
          ? Number(changePercent.toFixed(2))
          : current.change24h;

        // Use real exchange bid/ask when provided; otherwise fallback strictly to closePrice
        const bidPrice = typeof bidVal === 'number' && bidVal > 0 ? Number(bidVal.toFixed(digits)) : closePrice;
        const askPrice = typeof askVal === 'number' && askVal > 0 ? Number(askVal.toFixed(digits)) : closePrice;
        const spread = Number(Math.max(0, (askPrice - bidPrice) / (current.pipSize || 0.01)).toFixed(1));

        // Do not overwrite sub-second Binance live bid/ask if Binance tick arrived in the last 1.5s for crypto
        const binanceFreshForCrypto =
          current.category === 'crypto' &&
          current.price > 0 &&
          current.lastUpdated > 0 &&
          updateNow - current.lastUpdated < 1500;

        const finalPrice = binanceFreshForCrypto ? current.price : closePrice;
        const finalBid = binanceFreshForCrypto ? current.bid : bidPrice;
        const finalAsk = binanceFreshForCrypto ? current.ask : askPrice;
        const finalSpread = binanceFreshForCrypto ? current.spread : spread;

        let nextSparkline = current.sparkline;
        if (nextSparkline.length === 0) {
          nextSparkline = [lowPrice, finalPrice];
        } else if (nextSparkline[nextSparkline.length - 1] !== finalPrice) {
          nextSparkline = [...nextSparkline.slice(-14), finalPrice];
        }

        const priceChanged =
          current.isUnavailable ||
          current.price !== finalPrice ||
          current.bid !== finalBid ||
          current.ask !== finalAsk ||
          current.change24h !== change ||
          current.isMarketOpen !== session.isOpen;

        const updated: MarketQuote = {
          ...current,
          price: finalPrice,
          bid: finalBid,
          ask: finalAsk,
          spread: finalSpread,
          change24h: change,
          high24h: highPrice,
          low24h: lowPrice,
          sparkline: nextSparkline,
          isMarketOpen: session.isOpen,
          marketStatusText: session.statusText,
          nextOpenText: session.nextOpenText,
          tradingViewSymbol: item.s,
          lastUpdated: updateNow,
          isUnavailable: false,
        };

        this.quotes.set(appSymbol, updated);
        this.lastTvSymbolUpdate.set(appSymbol, updateNow);
        updatedCount++;

        if (priceChanged) {
          this.broadcastTick(updated);
          if (session.isOpen) {
            this.notifyListeners(updated);
          }
        }
      }

      if (updatedCount > 0) {
        this.lastTvSuccessTimestamp = updateNow;
        this.lastUpdateTimestamp = updateNow;
        const prevStatus = this.feedStatus;
        if (!this.hasMissingNonCryptoQuotes()) {
          this.feedStatus = 'connected';
          if (prevStatus !== 'connected') {
            this.broadcastStatus();
          }
        }
      }
    } catch (err: any) {
      console.warn('[MarketData] TradingView fetch error:', err.message);
    }
  }

  private postTradingViewScanner(
    url: string,
    tickers: string[]
  ): Promise<{ data?: Array<{ s: string; d: (number | null)[] }>; rateLimited?: boolean }> {
    return new Promise((resolve) => {
      const payload = JSON.stringify({
        symbols: { tickers },
        columns: ['close', 'bid', 'ask', 'change', 'high', 'low'],
      });

      const parsed = new URL(url);
      const req = https.request(
        {
          hostname: parsed.hostname,
          path: parsed.pathname,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Origin': 'https://www.tradingview.com',
            'Referer': 'https://www.tradingview.com/',
            'Accept': 'application/json',
          },
          timeout: 4500,
        },
        (res) => {
          let body = '';
          res.on('data', (c) => (body += c));
          res.on('end', () => {
            if (res.statusCode === 403 || res.statusCode === 429) {
              resolve({ rateLimited: true });
              return;
            }
            try {
              if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300 && body.trim().startsWith('{')) {
                resolve(JSON.parse(body));
              } else {
                resolve({});
              }
            } catch {
              resolve({});
            }
          });
        }
      );

      req.on('error', () => resolve({}));
      req.on('timeout', () => {
        req.destroy();
        resolve({});
      });
      req.write(payload);
      req.end();
    });
  }

  // Connect to Binance live orderbook ticker stream for continuous 24/7 crypto
  private connectBinanceStream(): void {
    if (this.isConnectingBinance) return;
    this.isConnectingBinance = true;

    try {
      const streamUrl = 'wss://stream.binance.com:9443/ws/btcusdt@bookTicker/ethusdt@bookTicker';
      this.binanceWs = new WebSocket(streamUrl);

      this.binanceWs.on('open', () => {
        console.log('[MarketData] Real-time 24/7 crypto ticker stream CONNECTED');
        this.binanceConnected = true;
        this.feedStatus = this.hasMissingNonCryptoQuotes() ? 'reconnecting' : 'connected';
        this.isConnectingBinance = false;
        this.broadcastStatus();
      });

      this.binanceWs.on('message', (data: WebSocket.Data) => {
        try {
          const tick = JSON.parse(data.toString());
          this.handleBinanceTick(tick);
        } catch {
          // ignore
        }
      });

      this.binanceWs.on('error', () => {
        this.binanceConnected = false;
        const lastNonCrypto = Math.max(this.lastTvSuccessTimestamp, this.lastYahooSuccessTimestamp);
        if (Date.now() - lastNonCrypto > 15000) {
          this.feedStatus = 'reconnecting';
          this.broadcastStatus();
        }
      });

      this.binanceWs.on('close', () => {
        this.isConnectingBinance = false;
        this.binanceConnected = false;
        if (this.binanceReconnectTimeout) clearTimeout(this.binanceReconnectTimeout);
        this.binanceReconnectTimeout = setTimeout(() => this.connectBinanceStream(), 3000);
      });
    } catch {
      this.isConnectingBinance = false;
      this.binanceConnected = false;
    }
  }

  private handleBinanceTick(tick: { s: string; b: string; a: string }): void {
    const symbolMap: Record<string, string> = {
      'BTCUSDT': 'BTC',
      'ETHUSDT': 'ETH/USD',
    };

    const targetSymbol = symbolMap[tick.s];
    if (!targetSymbol) return;

    const currentQuote = this.quotes.get(targetSymbol);
    if (!currentQuote) return;

    const bid = parseFloat(tick.b);
    const ask = parseFloat(tick.a);
    if (isNaN(bid) || isNaN(ask) || bid <= 0 || ask <= 0) return;

    const now = Date.now();
    const session = checkMarketSession(targetSymbol, currentQuote.category);
    const mid = Number(((bid + ask) / 2).toFixed(currentQuote.digits));
    const bidNum = Number(bid.toFixed(currentQuote.digits));
    const askNum = Number(ask.toFixed(currentQuote.digits));
    const spread = Number(Math.max(0, (ask - bid) / (currentQuote.pipSize || 0.1)).toFixed(1));

    const sparkline = currentQuote.sparkline.length > 0
      ? (currentQuote.sparkline[currentQuote.sparkline.length - 1] !== mid
          ? [...currentQuote.sparkline.slice(-14), mid]
          : currentQuote.sparkline)
      : [bidNum, mid];
    const high24h = currentQuote.high24h > 0 ? Math.max(currentQuote.high24h, askNum) : askNum;
    const low24h = currentQuote.low24h > 0 ? Math.min(currentQuote.low24h, bidNum) : bidNum;

    const updated: MarketQuote = {
      ...currentQuote,
      price: mid,
      bid: bidNum,
      ask: askNum,
      spread,
      high24h,
      low24h,
      sparkline,
      isMarketOpen: session.isOpen,
      marketStatusText: session.statusText,
      nextOpenText: session.nextOpenText,
      lastUpdated: now,
      isUnavailable: false,
    };

    this.quotes.set(targetSymbol, updated);
    this.lastUpdateTimestamp = now;
    this.lastBinanceTickTimestamp = now;
    this.broadcastTick(updated);
    this.notifyListeners(updated);
  }

  public addWsClient(ws: WebSocket): void {
    this.wsClients.add(ws);

    const snapshot = {
      type: 'SNAPSHOT',
      quotes: Array.from(this.quotes.values()),
      status: this.getStatus(),
    };
    ws.send(JSON.stringify(snapshot));

    ws.on('close', () => {
      this.wsClients.delete(ws);
    });

    ws.on('error', () => {
      this.wsClients.delete(ws);
    });
  }

  public addSseClient(res: any): void {
    this.sseClients.add(res);

    const snapshot = {
      type: 'SNAPSHOT',
      quotes: Array.from(this.quotes.values()),
      status: this.getStatus(),
    };
    res.write(`data: ${JSON.stringify(snapshot)}\n\n`);

    res.on('close', () => {
      this.sseClients.delete(res);
    });
  }

  private broadcastTick(quote: MarketQuote): void {
    const payload = JSON.stringify({
      type: 'TICK',
      quote,
      status: this.getStatus(),
    });

    this.wsClients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    });

    this.sseClients.forEach((res) => {
      try {
        res.write(`data: ${payload}\n\n`);
      } catch {
        this.sseClients.delete(res);
      }
    });
  }

  private broadcastStatus(): void {
    const payload = JSON.stringify({
      type: 'STATUS',
      status: this.getStatus(),
    });

    this.wsClients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    });

    this.sseClients.forEach((res) => {
      try {
        res.write(`data: ${payload}\n\n`);
      } catch {
        this.sseClients.delete(res);
      }
    });
  }

  public getQuotes(): MarketQuote[] {
    return Array.from(this.quotes.values());
  }

  public getQuote(symbol: string): MarketQuote | undefined {
    if (!symbol) return undefined;
    const clean = symbol.trim().toUpperCase();
    if (this.quotes.has(clean)) return this.quotes.get(clean);

    const aliases: Record<string, string> = {
      'BTC/USD': 'BTC',
      'BTCUSD': 'BTC',
      'XBTUSD': 'BTC',
      'GOLD': 'XAU/USD',
      'XAUUSD': 'XAU/USD',
      'SILVER': 'XAG/USD',
      'XAGUSD': 'XAG/USD',
      'ETH': 'ETH/USD',
      'ETHUSD': 'ETH/USD',
      'OIL': 'USOIL',
      'CL': 'USOIL',
      'WTI': 'USOIL',
      'NAS100': 'USTEC',
      'US100': 'USTEC',
      'NASDAQ': 'USTEC',
      'EURUSD': 'EUR/USD',
      'GBPUSD': 'GBP/USD',
      'USDJPY': 'USD/JPY',
      'CHFJPY': 'CHF/JPY',
      'AUDUSD': 'AUD/USD',
      'USDCAD': 'USD/CAD',
      'NZDUSD': 'NZD/USD',
      'USDCHF': 'USD/CHF',
    };

    if (aliases[clean] && this.quotes.has(aliases[clean])) {
      return this.quotes.get(aliases[clean]);
    }

    const withoutSlash = clean.replace('/', '');
    for (const [key, val] of this.quotes.entries()) {
      if (key.replace('/', '') === withoutSlash) {
        return val;
      }
    }

    return undefined;
  }

  public getRateMap(): {
    usdJpy?: number;
    eurUsd?: number;
    gbpUsd?: number;
    usdCad?: number;
    usdChf?: number;
    audUsd?: number;
    nzdUsd?: number;
  } {
    const usdJpy = this.quotes.get('USD/JPY')?.price;
    const eurUsd = this.quotes.get('EUR/USD')?.price;
    const gbpUsd = this.quotes.get('GBP/USD')?.price;
    const usdCad = this.quotes.get('USD/CAD')?.price;
    const usdChf = this.quotes.get('USD/CHF')?.price;
    const audUsd = this.quotes.get('AUD/USD')?.price;
    const nzdUsd = this.quotes.get('NZD/USD')?.price;

    return {
      usdJpy: usdJpy && usdJpy > 0 ? usdJpy : undefined,
      eurUsd: eurUsd && eurUsd > 0 ? eurUsd : undefined,
      gbpUsd: gbpUsd && gbpUsd > 0 ? gbpUsd : undefined,
      usdCad: usdCad && usdCad > 0 ? usdCad : undefined,
      usdChf: usdChf && usdChf > 0 ? usdChf : undefined,
      audUsd: audUsd && audUsd > 0 ? audUsd : undefined,
      nzdUsd: nzdUsd && nzdUsd > 0 ? nzdUsd : undefined,
    };
  }

  public getStatus(): MarketFeedStatus {
    return {
      status: this.feedStatus,
      provider: 'TradingView & Exchange Feeds',
      lastUpdate: this.lastUpdateTimestamp > 0 ? new Date(this.lastUpdateTimestamp).toISOString() : '',
      lastUpdateTimestamp: this.lastUpdateTimestamp,
      trackedSymbolsCount: this.quotes.size,
    };
  }
}

export const marketDataService = new MarketDataService();
