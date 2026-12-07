import { MarketInstrument } from '../types';
import { INITIAL_INSTRUMENTS } from '../data/mockData';
import { getMarketSessionInfo } from '../utils/marketHours';

export type FeedConnectionStatus = 'connected' | 'connecting' | 'reconnecting' | 'unavailable';

export interface MarketStreamMessage {
  type: 'SNAPSHOT' | 'TICK' | 'STATUS';
  quotes?: MarketInstrument[];
  quote?: MarketInstrument;
  status?: {
    status: 'connected' | 'reconnecting' | 'unavailable';
    provider: string;
    lastUpdate: string;
    lastUpdateTimestamp: number;
    trackedSymbolsCount: number;
  };
}

type TickListener = (quote: MarketInstrument) => void;
type SnapshotListener = (quotes: MarketInstrument[]) => void;
type StatusListener = (status: FeedConnectionStatus, details?: string) => void;

class ClientMarketStreamService {
  private binanceWs: WebSocket | null = null;
  private serverWs: WebSocket | null = null;
  private sse: EventSource | null = null;
  private tickListeners: Set<TickListener> = new Set();
  private snapshotListeners: Set<SnapshotListener> = new Set();
  private statusListeners: Set<StatusListener> = new Set();
  private connectionStatus: FeedConnectionStatus = 'connecting';
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private serverWsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private isDestroyed = false;
  private quotesCache: Map<string, MarketInstrument> = new Map();
  private lastServerSuccessAt = 0;

  public connect(): void {
    if (typeof window === 'undefined' || this.isDestroyed) return;

    this.setStatus('connecting', 'Connecting to real-time market stream...');

    // 1. Direct sub-second exchange orderbook stream for 24/7 crypto pairs (BTC & ETH/USD)
    this.connectDirectBinanceStream();

    // 2. High-frequency polling of server quotes (TradingView + Binance unified feed)
    this.startServerPolling();

    // 3. Server WebSocket for low-latency broadcasts
    this.connectServerWs();
  }

  private connectDirectBinanceStream(): void {
    if (typeof window === 'undefined' || this.isDestroyed) return;
    try {
      if (this.binanceWs) {
        try { this.binanceWs.close(); } catch { /* ignore */ }
      }

      const binanceUrl = 'wss://stream.binance.com:9443/ws/btcusdt@bookTicker/ethusdt@bookTicker';
      this.binanceWs = new WebSocket(binanceUrl);

      this.binanceWs.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleDirectBinanceTick(data);
        } catch {
          // ignore parsing error
        }
      };

      this.binanceWs.onerror = () => {
        // Server polling & WS continue independently
      };

      this.binanceWs.onclose = () => {
        if (!this.isDestroyed) {
          setTimeout(() => this.connectDirectBinanceStream(), 3000);
        }
      };
    } catch {
      // ignore
    }
  }

  private handleDirectBinanceTick(tick: { s?: string; b?: string; a?: string }): void {
    if (!tick || !tick.s || !tick.b || !tick.a) return;

    const symbolMap: Record<string, string> = {
      BTCUSDT: 'BTC',
      ETHUSDT: 'ETH/USD',
    };

    const targetSymbol = symbolMap[tick.s];
    if (!targetSymbol) return;

    const existing = this.quotesCache.get(targetSymbol) || INITIAL_INSTRUMENTS.find((i) => i.symbol === targetSymbol);
    if (!existing) return;

    const bid = parseFloat(tick.b);
    const ask = parseFloat(tick.a);
    if (isNaN(bid) || isNaN(ask) || bid <= 0 || ask <= 0) return;

    const digits = existing.digits || 2;
    const mid = Number(((bid + ask) / 2).toFixed(digits));
    const spread = Number(Math.max(0, (ask - bid) / (existing.pipSize || 0.1)).toFixed(1));
    const session = getMarketSessionInfo(targetSymbol, existing.category);
    const now = Date.now();

    const updated: MarketInstrument = {
      ...existing,
      price: mid,
      bid: Number(bid.toFixed(digits)),
      ask: Number(ask.toFixed(digits)),
      spread,
      high24h: existing.high24h > 0 ? Math.max(existing.high24h, ask) : ask,
      low24h: existing.low24h > 0 ? Math.min(existing.low24h, bid) : bid,
      sparkline: existing.sparkline.length > 1
        ? [...existing.sparkline.slice(-14), mid]
        : [mid, mid],
      isMarketOpen: session.isOpen,
      marketStatusText: session.statusText,
      lastUpdated: now,
      isUnavailable: false,
    };

    this.quotesCache.set(targetSymbol, updated);
    this.notifyTick(updated);
  }

  private async fetchDirectFreeFallback(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    let updatedAny = false;
    const now = Date.now();

    const ensureBase = (symbol: string): MarketInstrument | undefined => {
      return this.quotesCache.get(symbol) || INITIAL_INSTRUMENTS.find((i) => i.symbol === symbol);
    };

    const setPrice = (symbol: string, price: number, change24h?: number, high24h?: number, low24h?: number, bid?: number, ask?: number) => {
      if (!Number.isFinite(price) || price <= 0) return;
      const base = ensureBase(symbol);
      if (!base) return;
      const digits = base.digits || 2;
      const rounded = Number(price.toFixed(digits));
      const b = bid && bid > 0 ? Number(bid.toFixed(digits)) : rounded;
      const a = ask && ask > 0 ? Number(ask.toFixed(digits)) : rounded;
      const session = getMarketSessionInfo(symbol, base.category);
      const next: MarketInstrument = {
        ...base,
        price: rounded,
        bid: b,
        ask: a,
        spread: Number(Math.max(0, (a - b) / (base.pipSize || 0.01)).toFixed(1)),
        change24h: change24h !== undefined && Number.isFinite(change24h) ? Number(change24h.toFixed(2)) : base.change24h,
        high24h: high24h && high24h > 0 ? Number(high24h.toFixed(digits)) : (base.high24h > 0 ? Math.max(base.high24h, rounded) : rounded),
        low24h: low24h && low24h > 0 ? Number(low24h.toFixed(digits)) : (base.low24h > 0 ? Math.min(base.low24h, rounded) : rounded),
        sparkline: base.sparkline.length > 0 ? [...base.sparkline.slice(-14), rounded] : [rounded, rounded],
        isMarketOpen: session.isOpen,
        marketStatusText: session.statusText,
        nextOpenText: session.nextOpenText,
        lastUpdated: now,
        isUnavailable: false,
      };
      this.quotesCache.set(symbol, next);
      updatedAny = true;
    };

    try {
      const tvScans: Array<{ url: string; tickers: string[]; map: Record<string, string> }> = [
        {
          url: 'https://scanner.tradingview.com/forex/scan',
          tickers: ['FX:EURUSD', 'FX:GBPUSD', 'FX:USDJPY', 'FX_IDC:CHFJPY', 'FX:AUDUSD', 'FX:USDCAD', 'FX:NZDUSD', 'FX:USDCHF'],
          map: {
            'FX:EURUSD': 'EUR/USD',
            'FX:GBPUSD': 'GBP/USD',
            'FX:USDJPY': 'USD/JPY',
            'FX_IDC:CHFJPY': 'CHF/JPY',
            'FX:AUDUSD': 'AUD/USD',
            'FX:USDCAD': 'USD/CAD',
            'FX:NZDUSD': 'NZD/USD',
            'FX:USDCHF': 'USD/CHF',
          },
        },
        {
          url: 'https://scanner.tradingview.com/crypto/scan',
          tickers: ['BINANCE:BTCUSDT', 'BINANCE:ETHUSDT'],
          map: { 'BINANCE:BTCUSDT': 'BTC', 'BINANCE:ETHUSDT': 'ETH/USD' },
        },
        {
          url: 'https://scanner.tradingview.com/america/scan',
          tickers: ['NASDAQ:NDX', 'NASDAQ:AAPL', 'NASDAQ:NVDA', 'NASDAQ:AMD', 'NYSE:BEKE', 'NASDAQ:LI'],
          map: {
            'NASDAQ:NDX': 'USTEC',
            'NASDAQ:AAPL': 'AAPL',
            'NASDAQ:NVDA': 'NVDA',
            'NASDAQ:AMD': 'AMD',
            'NYSE:BEKE': 'BEKE',
            'NASDAQ:LI': 'LI',
          },
        },
        {
          url: 'https://scanner.tradingview.com/global/scan',
          tickers: ['TVC:GOLD', 'TVC:SILVER', 'NYMEX:CL1!'],
          map: { 'TVC:GOLD': 'XAU/USD', 'TVC:SILVER': 'XAG/USD', 'NYMEX:CL1!': 'USOIL' },
        },
      ];

      await Promise.allSettled(
        tvScans.map(async (scan) => {
          const res = await fetch(scan.url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
            body: JSON.stringify({
              symbols: { tickers: scan.tickers },
              columns: ['close', 'bid', 'ask', 'change', 'high', 'low'],
            }),
          });
          if (!res.ok) return;
          const json = await res.json();
          if (Array.isArray(json?.data)) {
            for (const item of json.data) {
              const appSym = scan.map[item.s];
              if (!appSym || !Array.isArray(item.d)) continue;
              const [close, bid, ask, change, high, low] = item.d;
              if (typeof close === 'number' && close > 0) {
                setPrice(appSym, close, change, high, low, bid, ask);
              }
            }
          }
        })
      );
    } catch {
      // ignore TradingView CORS/network error and fall through to Binance/FX
    }

    try {
      const binRes = await fetch('https://api.binance.com/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22,%22ETHUSDT%22%5D');
      if (binRes.ok) {
        const items = await binRes.json();
        if (Array.isArray(items)) {
          const map: Record<string, string> = { BTCUSDT: 'BTC', ETHUSDT: 'ETH/USD' };
          for (const item of items) {
            const sym = map[item.symbol];
            if (!sym) continue;
            setPrice(
              sym,
              parseFloat(item.lastPrice),
              parseFloat(item.priceChangePercent),
              parseFloat(item.highPrice),
              parseFloat(item.lowPrice),
              parseFloat(item.bidPrice),
              parseFloat(item.askPrice)
            );
          }
        }
      }
    } catch {
      // ignore
    }

    try {
      const fxRes = await fetch('https://open.er-api.com/v6/latest/USD');
      if (fxRes.ok) {
        const fx = await fxRes.json();
        const r = fx?.rates;
        if (r) {
          const fillIfMissing = (sym: string, val: number) => {
            const cur = this.quotesCache.get(sym);
            if (!cur || cur.isUnavailable || cur.price <= 0) setPrice(sym, val);
          };
          if (r.EUR > 0) fillIfMissing('EUR/USD', 1 / r.EUR);
          if (r.GBP > 0) fillIfMissing('GBP/USD', 1 / r.GBP);
          if (r.JPY > 0) fillIfMissing('USD/JPY', r.JPY);
          if (r.JPY > 0 && r.CHF > 0) fillIfMissing('CHF/JPY', r.JPY / r.CHF);
          if (r.AUD > 0) fillIfMissing('AUD/USD', 1 / r.AUD);
          if (r.CAD > 0) fillIfMissing('USD/CAD', r.CAD);
          if (r.NZD > 0) fillIfMissing('NZD/USD', 1 / r.NZD);
          if (r.CHF > 0) fillIfMissing('USD/CHF', r.CHF);
        }
      }
    } catch {
      // ignore
    }

    if (updatedAny) {
      const merged = INITIAL_INSTRUMENTS.map((def) => this.quotesCache.get(def.symbol) || def);
      merged.forEach((q) => this.quotesCache.set(q.symbol, q));
      this.notifySnapshot(merged);
    }

    return updatedAny;
  }

  private startServerPolling(): void {
    if (this.pollTimer) return;
    let lastFallbackAt = 0;

    const fetchSnapshot = async () => {
      try {
        const res = await fetch('/api/trading/market-prices');
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || contentType.includes('text/html')) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        if (data && Array.isArray(data.quotes)) {
          this.lastServerSuccessAt = Date.now();
          data.quotes.forEach((q: MarketInstrument) => {
            const cached = this.quotesCache.get(q.symbol);
            if (q.price > 0 && !q.isUnavailable) {
              this.quotesCache.set(q.symbol, q);
            } else if (!cached || cached.isUnavailable || cached.price <= 0) {
              this.quotesCache.set(q.symbol, q);
            }
          });

          const anyValid = Array.from(this.quotesCache.values()).some((q) => q.price > 0 && !q.isUnavailable);
          if (!anyValid && Date.now() - lastFallbackAt > 8000) {
            lastFallbackAt = Date.now();
            await this.fetchDirectFreeFallback();
          }

          this.notifySnapshot(Array.from(this.quotesCache.values()));

          const serverStatus = data.status?.status as FeedConnectionStatus | undefined;
          const providerLabel = data.status?.provider || 'TradingView & Exchange Feeds';
          const hasValidNow = Array.from(this.quotesCache.values()).some((q) => q.price > 0 && !q.isUnavailable);

          if (!hasValidNow) {
            this.setStatus('unavailable', 'Market feed unavailable — quotes delayed');
          } else if (serverStatus === 'reconnecting') {
            this.setStatus('reconnecting', `Reconnecting to ${providerLabel}...`);
          } else {
            this.setStatus('connected', providerLabel);
          }
        }
      } catch {
        if (Date.now() - lastFallbackAt > 8000) {
          lastFallbackAt = Date.now();
          const ok = await this.fetchDirectFreeFallback();
          if (ok) {
            this.lastServerSuccessAt = Date.now();
            this.setStatus('connected', 'TradingView & Exchange Feeds');
            return;
          }
        }
        const hasCached = Array.from(this.quotesCache.values()).some((q) => q.price > 0 && !q.isUnavailable);
        if (hasCached) {
          this.setStatus('connected', 'TradingView & Exchange Feeds');
          return;
        }
        const ageMs = this.lastServerSuccessAt > 0 ? Date.now() - this.lastServerSuccessAt : Infinity;
        if (ageMs > 30000) {
          this.setStatus('unavailable', 'Live market feed unavailable — quotes may be delayed');
        } else {
          this.setStatus('reconnecting', 'Reconnecting to live market feed...');
        }
      }
    };

    fetchSnapshot();
    this.pollTimer = setInterval(fetchSnapshot, 2000);
  }

  private connectServerWs(): void {
    if (typeof window === 'undefined' || this.isDestroyed) return;
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/market-stream`;
      this.serverWs = new WebSocket(wsUrl);

      this.serverWs.onmessage = (event) => {
        try {
          const msg: MarketStreamMessage = JSON.parse(event.data);
          this.handleMessage(msg);
        } catch {
          // ignore
        }
      };

      this.serverWs.onclose = () => {
        this.serverWs = null;
        if (!this.isDestroyed) {
          if (this.serverWsReconnectTimer) clearTimeout(this.serverWsReconnectTimer);
          this.serverWsReconnectTimer = setTimeout(() => this.connectServerWs(), 3500);
        }
      };

      this.serverWs.onerror = () => {
        this.connectSse();
      };
    } catch {
      this.connectSse();
    }
  }

  private connectSse(): void {
    if (typeof window === 'undefined' || this.isDestroyed || this.sse) return;
    try {
      this.sse = new EventSource('/api/trading/market-stream/sse');
      this.sse.onmessage = (event) => {
        try {
          const msg: MarketStreamMessage = JSON.parse(event.data);
          this.handleMessage(msg);
        } catch {
          // ignore
        }
      };
      this.sse.onerror = () => {
        this.sse?.close();
        this.sse = null;
      };
    } catch {
      // ignore
    }
  }

  private handleMessage(msg: MarketStreamMessage): void {
    this.lastServerSuccessAt = Date.now();

    if (msg.type === 'SNAPSHOT' && Array.isArray(msg.quotes)) {
      msg.quotes.forEach((q) => {
        const cached = this.quotesCache.get(q.symbol);
        if (q.price > 0 && !q.isUnavailable) {
          this.quotesCache.set(q.symbol, q);
        } else if (!cached || cached.isUnavailable || cached.price <= 0) {
          this.quotesCache.set(q.symbol, q);
        }
      });
      this.notifySnapshot(Array.from(this.quotesCache.values()));
    } else if (msg.type === 'TICK' && msg.quote) {
      if (msg.quote.price > 0 && !msg.quote.isUnavailable) {
        this.quotesCache.set(msg.quote.symbol, msg.quote);
        this.notifyTick(msg.quote);
      }
    }

    if (msg.status) {
      const hasValid = Array.from(this.quotesCache.values()).some((q) => q.price > 0 && !q.isUnavailable);
      const nextStatus: FeedConnectionStatus =
        msg.status.status === 'unavailable' && !hasValid
          ? 'unavailable'
          : msg.status.status === 'reconnecting'
            ? 'reconnecting'
            : 'connected';
      this.setStatus(nextStatus, msg.status.provider);
    }
  }

  private notifyTick(quote: MarketInstrument): void {
    this.tickListeners.forEach((fn) => {
      try {
        fn(quote);
      } catch (e) {
        console.error('Tick listener error', e);
      }
    });
  }

  private notifySnapshot(quotes: MarketInstrument[]): void {
    this.snapshotListeners.forEach((fn) => {
      try {
        fn(quotes);
      } catch (e) {
        console.error('Snapshot listener error', e);
      }
    });
  }

  private setStatus(status: FeedConnectionStatus, details?: string): void {
    this.connectionStatus = status;
    this.statusListeners.forEach((fn) => {
      try {
        fn(status, details);
      } catch {
        // ignore
      }
    });
  }

  public onTick(listener: TickListener): () => void {
    this.tickListeners.add(listener);
    if (!this.binanceWs && !this.pollTimer) {
      this.connect();
    }
    return () => {
      this.tickListeners.delete(listener);
    };
  }

  public onSnapshot(listener: SnapshotListener): () => void {
    this.snapshotListeners.add(listener);
    if (!this.binanceWs && !this.pollTimer) {
      this.connect();
    }
    return () => {
      this.snapshotListeners.delete(listener);
    };
  }

  public onStatusChange(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.connectionStatus);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public getStatus(): FeedConnectionStatus {
    return this.connectionStatus;
  }

  public cleanup(): void {
    if (this.binanceWs) {
      try { this.binanceWs.close(); } catch { /* ignore */ }
      this.binanceWs = null;
    }
    if (this.serverWs) {
      try { this.serverWs.close(); } catch { /* ignore */ }
      this.serverWs = null;
    }
    if (this.sse) {
      try { this.sse.close(); } catch { /* ignore */ }
      this.sse = null;
    }
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.serverWsReconnectTimer) {
      clearTimeout(this.serverWsReconnectTimer);
      this.serverWsReconnectTimer = null;
    }
  }

  public destroy(): void {
    this.isDestroyed = true;
    this.cleanup();
    this.tickListeners.clear();
    this.snapshotListeners.clear();
    this.statusListeners.clear();
  }
}

export const clientMarketStream = new ClientMarketStreamService();
