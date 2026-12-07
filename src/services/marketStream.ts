import { MarketInstrument } from '../types';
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

    // Only enrich an already-hydrated genuine server quote so we never fabricate 24h change/high/low
    const existing = this.quotesCache.get(targetSymbol);
    if (!existing || existing.price <= 0) return;

    const bid = parseFloat(tick.b);
    const ask = parseFloat(tick.a);
    if (isNaN(bid) || isNaN(ask) || bid <= 0 || ask <= 0) return;

    const digits = existing.digits || 2;
    const mid = Number(((bid + ask) / 2).toFixed(digits));
    const spread = Number(Math.max(0.1, ask - bid).toFixed(1));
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
        ? [...existing.sparkline.slice(1), mid]
        : [mid],
      isMarketOpen: session.isOpen,
      marketStatusText: session.statusText,
      lastUpdated: now,
      isUnavailable: false,
    };

    this.quotesCache.set(targetSymbol, updated);
    this.notifyTick(updated);
  }

  private startServerPolling(): void {
    if (this.pollTimer) return;

    const fetchSnapshot = async () => {
      try {
        const res = await fetch('/api/trading/market-prices');
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        if (data && Array.isArray(data.quotes)) {
          this.lastServerSuccessAt = Date.now();
          data.quotes.forEach((q: MarketInstrument) => {
            this.quotesCache.set(q.symbol, q);
          });

          this.notifySnapshot(Array.from(this.quotesCache.values()));

          const serverStatus = data.status?.status as FeedConnectionStatus | undefined;
          const providerLabel = data.status?.provider || 'Live Market Data Feed';
          const anyValid = data.quotes.some((q: MarketInstrument) => q.price > 0 && !q.isUnavailable);

          if (serverStatus === 'unavailable' || !anyValid) {
            this.setStatus('unavailable', 'Market feed unavailable — quotes delayed');
          } else if (serverStatus === 'reconnecting') {
            this.setStatus('reconnecting', `Reconnecting to ${providerLabel}...`);
          } else {
            this.setStatus('connected', providerLabel);
          }
        }
      } catch {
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
      msg.quotes.forEach((q) => this.quotesCache.set(q.symbol, q));
      this.notifySnapshot(Array.from(this.quotesCache.values()));
    } else if (msg.type === 'TICK' && msg.quote) {
      this.quotesCache.set(msg.quote.symbol, msg.quote);
      this.notifyTick(msg.quote);
    }

    if (msg.status) {
      const nextStatus: FeedConnectionStatus =
        msg.status.status === 'unavailable'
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
