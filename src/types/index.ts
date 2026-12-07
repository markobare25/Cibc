export type PlatformTab = 'accounts' | 'trade' | 'insights' | 'performance' | 'profile';

export type KycStatus = 'not_started' | 'in_progress' | 'approved' | 'rejected';

export interface KycDocument {
  name: string;
  size: string;
  url: string;
  type: string;
}

export interface KycDetails {
  fullName: string;
  dob: string;
  idNumber: string;
  country: string;
  city: string;
  zipCode: string;
  documentType: 'national_id' | 'driving_licence' | 'passport';
  frontDocument?: KycDocument;
  backDocument?: KycDocument;
  passportDocument?: KycDocument;
  submittedAt?: string;
  approvedAt?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  country: string;
  phone: string;
  isVerified: boolean;
  kycStatus: KycStatus;
  kycDetails?: KycDetails;
  avatarUrl?: string;
  joinedDate: string;
  balance?: number;
  role?: string;
  accountNumber?: string;
  referralCode?: string;
  referredBy?: string;
  referralCount?: number;
  referralBalance?: number;
  referralProfit?: number;
  firstDepositBonusClaimed?: boolean;
  firstDepositBonusAmount?: number;
  bonusBalance?: number;
}

export interface TradingAccount {
  id: string;
  accountNumber: string;
  type: 'Standard' | 'Pro' | 'Raw Spread' | 'Zero';
  platform: 'MT5' | 'MT4';
  category: 'Standard' | 'Professional';
  balance: number;
  equity: number;
  freeMargin: number;
  margin: number;
  marginLevel: number;
  currency: string;
  leverage: string;
  server: string;
}

export interface MarketInstrument {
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
  leverageTier: string; // e.g. "III"
  digits: number;
  pipSize: number;
  contractSize: number;
  isFavorite?: boolean;
  isMarketOpen?: boolean;
  marketStatusText?: string;
  nextOpenText?: string;
  tradingViewSymbol?: string;
  lastUpdated?: number;
  isUnavailable?: boolean;
}

export interface Position {
  id: string;
  accountId: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  volume: number; // lot size e.g. 0.10
  openPrice: number;
  currentPrice: number;
  sl?: number;
  tp?: number;
  pnl: number;
  margin: number;
  swap: number;
  openTime: string;
}

export interface PendingOrder {
  id: string;
  accountId: string;
  symbol: string;
  type: 'BUY_LIMIT' | 'SELL_LIMIT' | 'BUY_STOP' | 'SELL_STOP';
  volume: number;
  orderPrice: number;
  currentPrice: number;
  sl?: number;
  tp?: number;
  status: 'PENDING' | 'TRIGGERED' | 'CANCELLED';
  createdAt: string;
}

export interface ClosedTrade {
  id: string;
  accountId: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  volume: number;
  openPrice: number;
  closePrice: number;
  pnl: number;
  netPnl?: number;
  openTime: string;
  closeTime: string;
  openedAt?: string;
  closedAt?: string;
}

export interface WalletTransaction {
  id: string;
  type: 'deposit' | 'withdrawal' | 'transfer';
  amount: number;
  currency: string;
  method: string;
  status: 'Completed' | 'Processing' | 'Pending' | 'Failed';
  timestamp: string;
  source: string;
  destination: string;
}

export interface TradingSignal {
  id: string;
  symbol: string;
  timeframe: string;
  direction: 'Upside' | 'Downside';
  bias: 'Intraday' | 'Swing';
  timestamp: string;
  headline: string;
  pivotLevel: number;
  supportLevel: number;
  resistanceLevel: number;
  targetLevel: number;
  summary: string;
  chartTrend: 'bullish' | 'bearish';
}

export interface EconomicEvent {
  id: string;
  country: string;
  countryCode: string;
  title: string;
  date: string;
  time: string;
  impact: 'high' | 'medium' | 'low';
  countdown: string;
  actual?: string;
  forecast?: string;
  previous?: string;
}

export interface StrategyProvider {
  id: string;
  name: string;
  badge: string;
  returnRate3m: number;
  riskScore: number; // 1-10
  drawdown: number;
  followers: number;
  equity: number;
  tradingDays: number;
  description: string;
  isCopied: boolean;
  copiedAmount?: number;
  country?: string;
  tradingStyle?: string;
  copyCode?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  type: 'trade' | 'wallet' | 'security' | 'market' | 'system';
  timestamp: string;
  read: boolean;
}

export interface SupportTicket {
  id: string;
  subject: string;
  category: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  createdAt: string;
  messages: {
    sender: 'user' | 'support';
    text: string;
    time: string;
  }[];
}
