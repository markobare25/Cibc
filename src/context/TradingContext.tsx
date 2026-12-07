import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, ReactNode } from 'react';
import {
  PlatformTab,
  UserProfile,
  TradingAccount,
  MarketInstrument,
  Position,
  PendingOrder,
  ClosedTrade,
  WalletTransaction,
  TradingSignal,
  EconomicEvent,
  StrategyProvider,
  AppNotification,
  SupportTicket,
  KycDetails,
  KycStatus,
} from '../types';
import {
  INITIAL_INSTRUMENTS,
  INITIAL_ACCOUNTS,
  INITIAL_SIGNALS,
  INITIAL_EVENTS,
  INITIAL_STRATEGIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_TRANSACTIONS,
  INITIAL_TICKETS,
} from '../data/mockData';
import { clientApi, authStorage, tradingApi } from '../services/api';
import { clientMarketStream, FeedConnectionStatus } from '../services/marketStream';
import {
  getInstrumentSpec,
  calculatePositionPnL,
  calculateRequiredMargin,
  RateMap,
} from '../data/instrumentSpecs';
import { getMarketSessionInfo } from '../utils/marketHours';

export { getInstrumentSpec, calculatePositionPnL, calculateRequiredMargin };

function buildRateMap(instruments: MarketInstrument[]): RateMap {
  const getPrice = (sym: string): number | undefined => {
    const inst = instruments.find((i) => i.symbol === sym);
    return inst && inst.price > 0 ? inst.price : undefined;
  };
  return {
    usdJpy: getPrice('USD/JPY'),
    eurUsd: getPrice('EUR/USD'),
    gbpUsd: getPrice('GBP/USD'),
    usdCad: getPrice('USD/CAD'),
    usdChf: getPrice('USD/CHF'),
    audUsd: getPrice('AUD/USD'),
    nzdUsd: getPrice('NZD/USD'),
  };
}

export function getContractSpec(symbol: string): { contractSize: number; isJpyQuote: boolean } {
  const spec = getInstrumentSpec(symbol);
  return {
    contractSize: spec.contractSize,
    isJpyQuote: spec.profitCurrency === 'JPY',
  };
}

export function calculateLivePnL(
  type: 'BUY' | 'SELL',
  openPrice: number,
  currentPrice: number,
  volume: number,
  symbol: string,
  usdJpyRate = 157.73
): number {
  const spec = getInstrumentSpec(symbol);
  return calculatePositionPnL(type, openPrice, currentPrice, volume, spec, { usdJpy: usdJpyRate });
}

export function mapBalanceTxnToWalletTxn(b: any, userAccountNumber?: string): WalletTransaction {
  const noteLower = (b.note || '').toLowerCase();
  const isTransfer = noteLower.includes('transfer') || b.type === 'transfer';
  const type: 'deposit' | 'withdrawal' | 'transfer' = isTransfer
    ? 'transfer'
    : (b.type === 'withdrawal' ? 'withdrawal' : 'deposit');

  let method = 'System Balance Credit';
  if (noteLower.includes('crypto') || noteLower.includes('usdt') || noteLower.includes('tether')) method = 'Tether (USDT TRC20)';
  else if (noteLower.includes('btc') || noteLower.includes('bitcoin')) method = 'Bitcoin (BTC)';
  else if (noteLower.includes('eth') || noteLower.includes('ethereum')) method = 'Ethereum (ETH)';
  else if (noteLower.includes('bank') || noteLower.includes('wire')) method = 'Bank Wire';
  else if (noteLower.includes('card') || noteLower.includes('visa') || noteLower.includes('mastercard')) method = 'Credit / Debit Card';
  else if (noteLower.includes('realized p&l')) method = 'Trade Realized P&L';
  else if (noteLower.includes('transfer')) method = 'Internal Transfer';
  else if (b.method) method = b.method;

  const userAccDisplay = userAccountNumber ? `Account #${userAccountNumber}` : 'Trading Account';
  const source = b.source || (type === 'deposit' ? method : userAccDisplay);
  const destination = b.destination || (type === 'deposit' ? userAccDisplay : (b.destinationAddress || 'External Wallet / Bank'));

  let formattedTime = b.timestamp || new Date().toISOString().replace('T', ' ').slice(0, 16);
  if (formattedTime.includes('T')) {
    formattedTime = formattedTime.replace('T', ' ').slice(0, 16);
  }

  return {
    id: b.id || `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
    type,
    amount: Math.abs(Number(b.amount || 0)),
    currency: b.currency || 'USD',
    method: b.method || method,
    status: b.status || 'Completed',
    timestamp: formattedTime,
    source,
    destination,
  };
}

interface TradingContextType {
  // Navigation & View
  activeTab: PlatformTab;
  setActiveTab: (tab: PlatformTab) => void;
  selectedInstrument: MarketInstrument | null;
  setSelectedInstrument: (inst: MarketInstrument | null) => void;
  isAdminRoute: boolean;
  setIsAdminRoute: (val: boolean) => void;

  // Authentication
  isAuthenticated: boolean;
  currentUser: UserProfile;
  login: (email: string, password?: string) => Promise<{ success: boolean; error?: string }>;
  register: (data: Partial<UserProfile> & { password?: string; referralCode?: string }) => Promise<{ success: boolean; error?: string; conflictField?: 'email' | 'phone' }>;
  logout: () => void;
  syncBalance: () => Promise<void>;

  // Accounts & Wallets
  accounts: TradingAccount[];
  activeAccountId: string;
  activeAccount: TradingAccount;
  setActiveAccountId: (id: string) => void;
  fundingWalletBalance: number;
  investmentWalletBalance: number;
  referralBalance: number;
  referralProfit: number;
  referralCount: number;
  firstDepositBonusClaimed: boolean;
  firstDepositBonusAmount: number;
  bonusBalance: number;

  // Live Market Feed
  feedStatus: FeedConnectionStatus;
  feedDetails: string;

  // Market & Trading
  instruments: MarketInstrument[];
  positions: Position[];
  pendingOrders: PendingOrder[];
  closedTrades: ClosedTrade[];
  transactions: WalletTransaction[];
  signals: TradingSignal[];
  events: EconomicEvent[];
  strategies: StrategyProvider[];
  notifications: AppNotification[];
  tickets: SupportTicket[];

  // Actions
  toggleFavorite: (symbol: string) => void;
  openPosition: (symbol: string, type: 'BUY' | 'SELL', volume: number, sl?: number, tp?: number) => Promise<{ success: boolean; message: string }>;
  modifyPosition: (positionId: string, payload: { sl?: number | null; tp?: number | null }) => Promise<{ success: boolean; message: string }>;
  createPendingOrder: (symbol: string, type: 'BUY_LIMIT' | 'SELL_LIMIT' | 'BUY_STOP' | 'SELL_STOP', volume: number, orderPrice: number, sl?: number, tp?: number) => Promise<{ success: boolean; message: string }>;
  closePosition: (positionId: string) => Promise<void>;
  cancelPendingOrder: (orderId: string) => Promise<void>;
  deposit: (amount: number, method: string, accountId?: string) => boolean;
  withdraw: (amount: number, method: string, destination: string, accountId?: string) => { success: boolean; message: string };
  transferFunds: (from: 'trading' | 'funding' | 'investment', to: 'trading' | 'funding' | 'investment', amount: number) => { success: boolean; message: string };
  copyStrategy: (strategyId: string, amount: number, copyCode?: string) => { success: boolean; message: string };
  stopCopyStrategy: (strategyId: string) => void;
  resetDemoBalance: (accountId: string, newBalance: number) => void;
  updateLeverage: (accountId: string, newLeverage: string) => void;

  // Demo Account Management
  isDemoMode: boolean;
  setIsDemoMode: (val: boolean) => void;
  toggleAccountMode: () => void;
  demoBalance: number;
  addDemoBalance: (amount: number) => void;
  isAddDemoBalanceOpen: boolean;
  setIsAddDemoBalanceOpen: (open: boolean) => void;

  // Modals & Drawers
  isDepositOpen: boolean;
  setIsDepositOpen: (open: boolean) => void;
  isWithdrawOpen: boolean;
  setIsWithdrawOpen: (open: boolean) => void;
  isTransferOpen: boolean;
  setIsTransferOpen: (open: boolean) => void;
  isLiveChatOpen: boolean;
  setIsLiveChatOpen: (open: boolean) => void;
  isNotificationsOpen: boolean;
  setIsNotificationsOpen: (open: boolean) => void;
  isActivityOpen: boolean;
  setIsActivityOpen: (open: boolean) => void;
  isAccountSettingsOpen: boolean;
  setIsAccountSettingsOpen: (open: boolean) => void;
  isTicketModalOpen: boolean;
  setIsTicketModalOpen: (open: boolean) => void;
  isCopyModalOpen: boolean;
  setIsCopyModalOpen: (open: boolean) => void;

  // KYC / Identity Verification
  isKycModalOpen: boolean;
  setIsKycModalOpen: (open: boolean) => void;
  kycStage: 'form' | 'processing' | 'approved';
  setKycStage: (stage: 'form' | 'processing' | 'approved') => void;
  submitKyc: (details: KycDetails) => void;
  approveKyc: () => void;
  resetKyc: () => void;

  // Support & Notifications
  addNotification: (title: string, description: string, type: 'trade' | 'wallet' | 'security' | 'market' | 'system') => void;
  markNotificationsRead: () => void;
  createTicket: (subject: string, category: string, message: string) => void;
  addTicketMessage: (ticketId: string, text: string) => void;
}

const TradingContext = createContext<TradingContextType | undefined>(undefined);

export const TradingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Navigation
  const [activeTab, setActiveTab] = useState<PlatformTab>('accounts');
  const [selectedInstrument, setSelectedInstrument] = useState<MarketInstrument | null>(null);
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => {
    return typeof window !== 'undefined' && window.location.pathname.toLowerCase().startsWith('/admin');
  });

  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return typeof window !== 'undefined' ? Boolean(authStorage.getClientToken()) : false;
  });
  const [currentUser, setCurrentUser] = useState<UserProfile>({
    id: '',
    email: '',
    fullName: '',
    country: 'Global',
    phone: '',
    isVerified: false,
    kycStatus: 'not_started',
    joinedDate: 'September 2026',
    balance: 0.00,
    accountNumber: '224000000',
  });

  // KYC Verification State
  const [isKycModalOpen, setIsKycModalOpen] = useState<boolean>(false);
  const [kycStage, setKycStage] = useState<'form' | 'processing' | 'approved'>('form');

  // Accounts (New accounts have zero balance and zero history)
  const [accounts, setAccounts] = useState<TradingAccount[]>(INITIAL_ACCOUNTS);
  const [activeAccountId, setActiveAccountId] = useState<string>(INITIAL_ACCOUNTS[0].id);

  // Wallets - All zero for new clients
  const [fundingWalletBalance, setFundingWalletBalance] = useState<number>(0.00);
  const [investmentWalletBalance, setInvestmentWalletBalance] = useState<number>(0.00);
  const [referralBalance, setReferralBalance] = useState<number>(0.00);
  const [referralProfit, setReferralProfit] = useState<number>(0.00);
  const [referralCount, setReferralCount] = useState<number>(0);
  const [firstDepositBonusClaimed, setFirstDepositBonusClaimed] = useState<boolean>(false);
  const [firstDepositBonusAmount, setFirstDepositBonusAmount] = useState<number>(0.00);
  const [bonusBalance, setBonusBalance] = useState<number>(0.00);

  // Demo Account Practice State
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('apex_is_demo_mode') === 'true';
    }
    return false;
  });

  const [demoBalance, setDemoBalance] = useState<number>(10000.00);
  const [demoPositions, setDemoPositions] = useState<Position[]>([]);
  const [demoPendingOrders, setDemoPendingOrders] = useState<PendingOrder[]>([]);
  const [demoClosedTrades, setDemoClosedTrades] = useState<ClosedTrade[]>([]);
  const [isAddDemoBalanceOpen, setIsAddDemoBalanceOpen] = useState<boolean>(false);

  // Persist demo mode UI preference only
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('apex_is_demo_mode', String(isDemoMode));
    }
  }, [isDemoMode]);

  // Listen to popstate for /admin route
  useEffect(() => {
    const handlePopState = () => {
      setIsAdminRoute(window.location.pathname.toLowerCase().startsWith('/admin'));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Market & Trading State
  const [instruments, setInstruments] = useState<MarketInstrument[]>(INITIAL_INSTRUMENTS);
  const [positions, setPositions] = useState<Position[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingOrder[]>([]);
  const [closedTrades, setClosedTrades] = useState<ClosedTrade[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(`apex_txns_${currentUser.id || 'default'}`);
        if (stored) return JSON.parse(stored);
      } catch {
        // ignore
      }
    }
    return INITIAL_TRANSACTIONS;
  });

  const [signals] = useState<TradingSignal[]>(INITIAL_SIGNALS);
  const [events] = useState<EconomicEvent[]>(INITIAL_EVENTS);
  const [strategies, setStrategies] = useState<StrategyProvider[]>(INITIAL_STRATEGIES);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [tickets, setTickets] = useState<SupportTicket[]>(INITIAL_TICKETS);

  // Sync transactions to & from localStorage per user
  useEffect(() => {
    if (typeof window !== 'undefined' && currentUser.id) {
      try {
        const stored = localStorage.getItem(`apex_txns_${currentUser.id}`);
        if (stored) {
          setTransactions(JSON.parse(stored));
        }
      } catch {
        // ignore
      }
    }
  }, [currentUser.id]);

  useEffect(() => {
    if (typeof window !== 'undefined' && currentUser.id) {
      try {
        localStorage.setItem(`apex_txns_${currentUser.id}`, JSON.stringify(transactions));
      } catch {
        // ignore
      }
    }
  }, [transactions, currentUser.id]);

  const sanitizeTradesList = useCallback((trades: any[]): ClosedTrade[] => {
    return trades.map((t: any) => {
      const spec = getInstrumentSpec(t.symbol);
      let pnlVal: number;
      if (typeof t.pnl === 'number' && !isNaN(t.pnl) && t.pnl !== 0) {
        pnlVal = t.pnl;
      } else if (typeof t.netPnl === 'number' && !isNaN(t.netPnl) && t.netPnl !== 0) {
        pnlVal = t.netPnl;
      } else if (typeof t.realizedPnL === 'number' && !isNaN(t.realizedPnL) && t.realizedPnL !== 0) {
        pnlVal = t.realizedPnL;
      } else if (t.pnl !== undefined && !isNaN(Number(t.pnl)) && Number(t.pnl) !== 0) {
        pnlVal = Number(t.pnl);
      } else if (t.netPnl !== undefined && !isNaN(Number(t.netPnl)) && Number(t.netPnl) !== 0) {
        pnlVal = Number(t.netPnl);
      } else if (t.openPrice && t.closePrice && t.openPrice !== t.closePrice) {
        pnlVal = calculatePositionPnL(t.type, t.openPrice, t.closePrice, t.volume, spec);
      } else if (typeof t.pnl === 'number' && !isNaN(t.pnl)) {
        pnlVal = t.pnl;
      } else {
        pnlVal = 0;
      }

      return {
        ...t,
        pnl: pnlVal,
        netPnl: pnlVal,
      };
    });
  }, []);

  const refreshUserTransactions = useCallback(() => {
    tradingApi.getTransactions().then((txRes) => {
      if (txRes && Array.isArray(txRes.transactions) && txRes.transactions.length > 0) {
        const mapped = txRes.transactions.map((t: any) => mapBalanceTxnToWalletTxn(t, currentUser.accountNumber));
        setTransactions(mapped);
        if (currentUser.id) {
          try {
            localStorage.setItem(`apex_txns_${currentUser.id}`, JSON.stringify(mapped));
          } catch {
            // ignore
          }
        }
      }
    }).catch(() => null);
  }, [currentUser.accountNumber, currentUser.id]);

  // Persistent user favorites ref so market snapshots preserve server favorites
  const favoriteSymbolsRef = useRef<Set<string> | null>(null);

  // Unified Session Hydration: Fetches live & demo open positions, pending orders, closed trade history, favorites, and transactions
  const hydrateUserSession = useCallback(async (user: any) => {
    if (!user) return;
    authStorage.setCurrentUser(user);
    const isVerified = Boolean(user.isVerified);
    const kycStatus = isVerified ? 'approved' : (user.kycStatus || 'not_started');
    const userBalance = Number(user.balance || 0);
    const userAccNum = user.accountNumber || '224431645';

    if (Array.isArray(user.favorites)) {
      favoriteSymbolsRef.current = new Set(user.favorites);
      setInstruments((prev) =>
        prev.map((inst) => ({
          ...inst,
          isFavorite: favoriteSymbolsRef.current!.has(inst.symbol),
        }))
      );
    }

    setCurrentUser({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      country: user.country || 'Global',
      phone: user.phone,
      isVerified,
      kycStatus,
      joinedDate: user.joinedDate,
      balance: userBalance,
      accountNumber: userAccNum,
      referralCode: user.referralCode || 'EXN9281',
      referralCount: user.referralCount || 0,
      referralBalance: user.referralBalance || 0,
      referralProfit: user.referralProfit || 0,
      firstDepositBonusClaimed: Boolean(user.firstDepositBonusClaimed),
      firstDepositBonusAmount: user.firstDepositBonusAmount || 0,
      bonusBalance: user.bonusBalance || 0,
    });

    if (user.referralBalance !== undefined) setReferralBalance(Number(user.referralBalance));
    if (user.referralProfit !== undefined) setReferralProfit(Number(user.referralProfit));
    if (user.referralCount !== undefined) setReferralCount(Number(user.referralCount));
    if (user.firstDepositBonusClaimed !== undefined) setFirstDepositBonusClaimed(Boolean(user.firstDepositBonusClaimed));
    if (user.firstDepositBonusAmount !== undefined) setFirstDepositBonusAmount(Number(user.firstDepositBonusAmount));
    if (user.bonusBalance !== undefined) setBonusBalance(Number(user.bonusBalance));
    if (user.demoBalance !== undefined && !isNaN(Number(user.demoBalance))) {
      setDemoBalance(Number(user.demoBalance));
    }

    if (isVerified) {
      setKycStage('approved');
    }

    setAccounts((prev) =>
      prev.map((acc, idx) =>
        idx === 0
          ? {
              ...acc,
              balance: userBalance,
              equity: userBalance,
              freeMargin: userBalance,
              accountNumber: userAccNum,
            }
          : acc
      )
    );

    setIsAuthenticated(true);

    // Parallel fetch from database for ALL trades, pending orders, history, and transactions
    try {
      const [realPos, demoPos, realPending, demoPending, realHist, demoHist, txRes] = await Promise.all([
        tradingApi.getPositions('real').catch(() => ({ positions: [] })),
        tradingApi.getPositions('demo').catch(() => ({ positions: [] })),
        tradingApi.getPendingOrders('real').catch(() => ({ pendingOrders: [] })),
        tradingApi.getPendingOrders('demo').catch(() => ({ pendingOrders: [] })),
        tradingApi.getTradeHistory('real').catch(() => ({ tradeHistory: [] })),
        tradingApi.getTradeHistory('demo').catch(() => ({ tradeHistory: [] })),
        tradingApi.getTransactions().catch(() => ({ transactions: [] })),
      ]);

      if (realPos && Array.isArray(realPos.positions)) {
        setPositions(realPos.positions);
      }
      if (demoPos && Array.isArray(demoPos.positions)) {
        setDemoPositions(demoPos.positions);
      }
      if (realPending && Array.isArray(realPending.pendingOrders)) {
        setPendingOrders(realPending.pendingOrders);
      }
      if (demoPending && Array.isArray(demoPending.pendingOrders)) {
        setDemoPendingOrders(demoPending.pendingOrders);
      }
      if (realHist && Array.isArray(realHist.tradeHistory)) {
        setClosedTrades(sanitizeTradesList(realHist.tradeHistory));
      }
      if (demoHist && Array.isArray(demoHist.tradeHistory)) {
        setDemoClosedTrades(sanitizeTradesList(demoHist.tradeHistory));
      }
      if (txRes && Array.isArray(txRes.transactions) && txRes.transactions.length > 0) {
        const mappedTxns = txRes.transactions.map((t: any) => mapBalanceTxnToWalletTxn(t, userAccNum));
        setTransactions(mappedTxns);
        try {
          localStorage.setItem(`apex_txns_${user.id}`, JSON.stringify(mappedTxns));
        } catch {
          // ignore
        }
      }
    } catch (err) {
      console.warn('[Hydration] Error querying user database trading records:', err);
    }

    // Restore copy trading status
    clientApi.getCopyTradingStatus().then((copyData) => {
      if (copyData && copyData.copiedStrategies && copyData.copiedStrategies.length > 0) {
        setStrategies((prev) =>
          prev.map((strat) => {
            const active = copyData.copiedStrategies.find((c: any) => c.strategyId === strat.id);
            if (active) {
              return {
                ...strat,
                isCopied: true,
                copiedAmount: Number(active.amount),
              };
            }
            return strat;
          })
        );
      }
    }).catch(() => null);
  }, [sanitizeTradesList]);

  // Check persistent client session on mount
  useEffect(() => {
    const initAuth = async () => {
      const token = authStorage.getClientToken();
      if (!token) {
        setIsAuthenticated(false);
        return;
      }

      try {
        const res = await clientApi.getMe();
        if (res && res.user) {
          await hydrateUserSession(res.user);
        }
      } catch (err: any) {
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('not authenticated') || msg.includes('not found') || msg.includes('invalid')) {
          authStorage.removeClientToken();
          setIsAuthenticated(false);
        }
      }
    };

    initAuth();
  }, [hydrateUserSession]);

  // Periodic and on-focus real-time balance sync with backend
  const syncBalance = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await clientApi.getMe();
      if (res && res.user) {
        const remoteBalance = Number(res.user.balance);
        const remoteVerified = Boolean(res.user.isVerified);
        const remoteKyc = remoteVerified ? 'approved' : res.user.kycStatus;

        if (res.user.referralBalance !== undefined) setReferralBalance(Number(res.user.referralBalance));
        if (res.user.referralProfit !== undefined) setReferralProfit(Number(res.user.referralProfit));
        if (res.user.referralCount !== undefined) setReferralCount(Number(res.user.referralCount));
        if (res.user.firstDepositBonusClaimed !== undefined) setFirstDepositBonusClaimed(Boolean(res.user.firstDepositBonusClaimed));
        if (res.user.firstDepositBonusAmount !== undefined) setFirstDepositBonusAmount(Number(res.user.firstDepositBonusAmount));
        if (res.user.bonusBalance !== undefined) setBonusBalance(Number(res.user.bonusBalance));
        if (res.user.demoBalance !== undefined && !isNaN(Number(res.user.demoBalance))) {
          setDemoBalance(Number(res.user.demoBalance));
        }

        setCurrentUser((prev) => {
          const finalVerified = prev.isVerified || remoteVerified;
          const finalKyc = finalVerified ? 'approved' : (remoteKyc || prev.kycStatus);
          return {
            ...prev,
            balance: remoteBalance,
            isVerified: finalVerified,
            kycStatus: finalKyc,
            referralCode: res.user.referralCode || prev.referralCode || 'EXN9281',
            referralCount: res.user.referralCount !== undefined ? res.user.referralCount : prev.referralCount,
            referralBalance: res.user.referralBalance !== undefined ? res.user.referralBalance : prev.referralBalance,
            referralProfit: res.user.referralProfit !== undefined ? res.user.referralProfit : prev.referralProfit,
            firstDepositBonusClaimed: res.user.firstDepositBonusClaimed !== undefined ? Boolean(res.user.firstDepositBonusClaimed) : prev.firstDepositBonusClaimed,
            firstDepositBonusAmount: res.user.firstDepositBonusAmount !== undefined ? res.user.firstDepositBonusAmount : prev.firstDepositBonusAmount,
            bonusBalance: res.user.bonusBalance !== undefined ? res.user.bonusBalance : prev.bonusBalance,
          };
        });

        if (remoteVerified) {
          setKycStage('approved');
        }

        setAccounts((prev) =>
          prev.map((acc, idx) => {
            if (idx === 0 || acc.id === activeAccountId) {
              if (acc.balance !== remoteBalance) {
                const diff = remoteBalance - acc.balance;
                return {
                  ...acc,
                  balance: remoteBalance,
                  equity: Number((acc.equity + diff).toFixed(2)),
                  freeMargin: Number((acc.freeMargin + diff).toFixed(2)),
                  accountNumber: res.user.accountNumber || acc.accountNumber,
                };
              }
            }
            return acc;
          })
        );
      }
    } catch {
      // Ignore background sync errors
    }
  }, [isAuthenticated, activeAccountId]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const interval = setInterval(syncBalance, 2500);
    window.addEventListener('focus', syncBalance);
    window.addEventListener('apex_clients_updated', syncBalance);
    window.addEventListener('storage', syncBalance);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', syncBalance);
      window.removeEventListener('apex_clients_updated', syncBalance);
      window.removeEventListener('storage', syncBalance);
    };
  }, [isAuthenticated, syncBalance]);

  // Modals
  const [isDepositOpen, setIsDepositOpen] = useState<boolean>(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState<boolean>(false);
  const [isTransferOpen, setIsTransferOpen] = useState<boolean>(false);
  const [isLiveChatOpen, setIsLiveChatOpen] = useState<boolean>(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [isActivityOpen, setIsActivityOpen] = useState<boolean>(false);
  const [isAccountSettingsOpen, setIsAccountSettingsOpen] = useState<boolean>(false);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState<boolean>(false);
  const [isCopyModalOpen, setIsCopyModalOpen] = useState<boolean>(false);

  // Live Market Stream Feed Status
  const [feedStatus, setFeedStatus] = useState<FeedConnectionStatus>('connecting');
  const [feedDetails, setFeedDetails] = useState<string>('Connecting to live market stream...');

  // Subscribe to Live Market Data Stream (WebSocket with SSE/REST fallback)
  useEffect(() => {
    const mapQuoteWithFavorites = (q: MarketInstrument, fallbackFavMap: Map<string, boolean | undefined>): MarketInstrument => {
      const session = getMarketSessionInfo(q.symbol, q.category);
      const favOverride = favoriteSymbolsRef.current
        ? favoriteSymbolsRef.current.has(q.symbol)
        : (fallbackFavMap.has(q.symbol) ? fallbackFavMap.get(q.symbol) : q.isFavorite);

      return {
        ...q,
        isFavorite: favOverride,
        isMarketOpen: q.isMarketOpen !== undefined ? q.isMarketOpen : session.isOpen,
        marketStatusText: q.marketStatusText || session.statusText,
        nextOpenText: q.nextOpenText || session.nextOpenText,
        tradingViewSymbol: q.tradingViewSymbol || session.tradingViewSymbol,
      };
    };

    const mergeSnapshots = (prev: MarketInstrument[], incoming: MarketInstrument[]) => {
      const prevMap = new Map(prev.map((i) => [i.symbol, i]));
      const favMap = new Map(prev.map((i) => [i.symbol, i.isFavorite]));
      return incoming.map((q) => {
        const existing = prevMap.get(q.symbol);
        if (existing && existing.price > 0 && !existing.isUnavailable && (q.price <= 0 || q.isUnavailable)) {
          return existing;
        }
        return mapQuoteWithFavorites(q, favMap);
      });
    };

    // 1. Initial REST snapshot for instant paint
    tradingApi.getMarketPrices().then((res) => {
      if (res && res.quotes && res.quotes.length > 0) {
        setInstruments((prev) => mergeSnapshots(prev, res.quotes));
      }
    }).catch(() => null);

    // 2. Real-time streaming listeners
    const unsubStatus = clientMarketStream.onStatusChange((status, details) => {
      setFeedStatus(status);
      if (details) setFeedDetails(details);
    });

    const unsubSnapshot = clientMarketStream.onSnapshot((quotes) => {
      setInstruments((prev) => mergeSnapshots(prev, quotes));
    });

    const unsubTick = clientMarketStream.onTick((quote) => {
      setInstruments((prev) =>
        prev.map((i) => {
          if (i.symbol !== quote.symbol) return i;
          const session = getMarketSessionInfo(quote.symbol, quote.category);
          return {
            ...i,
            ...quote,
            isFavorite: favoriteSymbolsRef.current ? favoriteSymbolsRef.current.has(quote.symbol) : i.isFavorite,
            isMarketOpen: quote.isMarketOpen !== undefined ? quote.isMarketOpen : session.isOpen,
            marketStatusText: quote.marketStatusText || session.statusText,
            nextOpenText: quote.nextOpenText || session.nextOpenText,
            tradingViewSymbol: quote.tradingViewSymbol || session.tradingViewSymbol,
          };
        })
      );
    });

    return () => {
      unsubStatus();
      unsubSnapshot();
      unsubTick();
    };
  }, []);

  // Periodic market session hours status check only (never mutates or invents prices)
  useEffect(() => {
    const sessionInterval = setInterval(() => {
      setInstruments((prev) =>
        prev.map((inst) => {
          const session = getMarketSessionInfo(inst.symbol, inst.category);
          if (
            inst.isMarketOpen !== session.isOpen ||
            inst.marketStatusText !== session.statusText ||
            inst.nextOpenText !== session.nextOpenText
          ) {
            return {
              ...inst,
              isMarketOpen: session.isOpen,
              marketStatusText: session.statusText,
              nextOpenText: session.nextOpenText,
            };
          }
          return inst;
        })
      );
    }, 15000);

    return () => clearInterval(sessionInterval);
  }, []);

  // 1. Synchronously calculate live open positions with real-time market bid/ask prices
  const livePositions = useMemo<Position[]>(() => {
    const rates = buildRateMap(instruments);

    return positions.map((pos) => {
      const inst = instruments.find(
        (i) => i.symbol === pos.symbol || i.symbol?.replace('/', '') === pos.symbol?.replace('/', '')
      );
      if (!inst || inst.price <= 0 || inst.isUnavailable) return pos;

      const currentRate = pos.type === 'BUY'
        ? (inst.bid > 0 ? inst.bid : inst.price)
        : (inst.ask > 0 ? inst.ask : inst.price);
      const spec = getInstrumentSpec(pos.symbol);
      const pnl = calculatePositionPnL(pos.type, pos.openPrice, currentRate, pos.volume, spec, rates);
      const margin = calculateRequiredMargin(pos.volume, pos.openPrice, spec, rates);

      return {
        ...pos,
        currentPrice: currentRate,
        pnl,
        margin: pos.margin || margin,
      };
    });
  }, [positions, instruments]);

  // Demo active open positions with live price recalculation
  const demoLivePositions = useMemo<Position[]>(() => {
    const rates = buildRateMap(instruments);

    return demoPositions.map((pos) => {
      const inst = instruments.find(
        (i) => i.symbol === pos.symbol || i.symbol?.replace('/', '') === pos.symbol?.replace('/', '')
      );
      if (!inst || inst.price <= 0 || inst.isUnavailable) return pos;

      const currentRate = pos.type === 'BUY'
        ? (inst.bid > 0 ? inst.bid : inst.price)
        : (inst.ask > 0 ? inst.ask : inst.price);
      const spec = getInstrumentSpec(pos.symbol);
      const pnl = calculatePositionPnL(pos.type, pos.openPrice, currentRate, pos.volume, spec, rates);
      const margin = calculateRequiredMargin(pos.volume, pos.openPrice, spec, rates);

      return {
        ...pos,
        currentPrice: currentRate,
        pnl,
        margin: pos.margin || margin,
      };
    });
  }, [demoPositions, instruments]);

  // 2. Synchronously compute total floating P/L and total used margin
  const totalFloatingPnL = useMemo(() => {
    return livePositions.reduce((sum: number, p: Position) => sum + p.pnl, 0);
  }, [livePositions]);

  const totalUsedMargin = useMemo(() => {
    return livePositions.reduce((sum: number, p: Position) => sum + (p.margin || 0), 0);
  }, [livePositions]);

  const demoTotalFloatingPnL = useMemo(() => {
    return demoLivePositions.reduce((sum: number, p: Position) => sum + p.pnl, 0);
  }, [demoLivePositions]);

  const demoTotalUsedMargin = useMemo(() => {
    return demoLivePositions.reduce((sum: number, p: Position) => sum + (p.margin || 0), 0);
  }, [demoLivePositions]);

  // 3. Compute live active accounts (Real & Demo)
  const realActiveAccount = useMemo<TradingAccount>(() => {
    const base = accounts.find((a) => a.id === activeAccountId) || accounts[0];
    const equity = Number((base.balance + totalFloatingPnL).toFixed(2));
    const freeMargin = Number((equity - totalUsedMargin).toFixed(2));
    const marginLevel = totalUsedMargin > 0 ? Number(((equity / totalUsedMargin) * 100).toFixed(1)) : 0;
    return {
      ...base,
      equity,
      freeMargin,
      margin: Number(totalUsedMargin.toFixed(2)),
      marginLevel,
    };
  }, [accounts, activeAccountId, totalFloatingPnL, totalUsedMargin]);

  const demoActiveAccount = useMemo<TradingAccount>(() => {
    const equity = Number((demoBalance + demoTotalFloatingPnL).toFixed(2));
    const freeMargin = Number((equity - demoTotalUsedMargin).toFixed(2));
    const marginLevel = demoTotalUsedMargin > 0 ? Number(((equity / demoTotalUsedMargin) * 100).toFixed(1)) : 0;
    return {
      id: 'demo-acc-1',
      accountNumber: `DEMO-${currentUser.accountNumber || '224047042'}`,
      type: 'Standard',
      platform: 'MT5',
      category: 'Standard',
      balance: demoBalance,
      equity,
      freeMargin,
      margin: Number(demoTotalUsedMargin.toFixed(2)),
      marginLevel,
      currency: 'USD',
      leverage: '1:2000',
      server: 'CIBCMARKETS-Demo',
    };
  }, [demoBalance, demoTotalFloatingPnL, demoTotalUsedMargin, currentUser.accountNumber]);

  const activeAccount = isDemoMode ? demoActiveAccount : realActiveAccount;

  const liveAccounts = useMemo<TradingAccount[]>(() => {
    if (isDemoMode) {
      return [demoActiveAccount];
    }
    return accounts.map((acc) => (acc.id === activeAccountId ? realActiveAccount : acc));
  }, [isDemoMode, demoActiveAccount, accounts, activeAccountId, realActiveAccount]);

  // Toggle Account Mode between Real and Demo
  const toggleAccountMode = useCallback(() => {
    setIsDemoMode((prev) => {
      const next = !prev;
      addNotification(
        next ? 'Demo Account Activated' : 'Real Account Activated',
        next
          ? 'Switched to Demo Account. You can practice trading with virtual funds.'
          : 'Switched to Real Live Account. Connected to live financial wallet.',
        'system'
      );
      return next;
    });
  }, []);

  const addDemoBalance = useCallback((amount: number) => {
    if (amount <= 0) return;
    tradingApi.updateDemoBalance('add', amount).catch(() => null);
    setDemoBalance((prev) => {
      const next = Number((prev + amount).toFixed(2));
      addNotification(
        'Demo Balance Added',
        `+$${amount.toLocaleString()} USD added to demo wallet. New practice balance: $${next.toLocaleString()} USD.`,
        'wallet'
      );
      return next;
    });
  }, []);

  // Auth functions
  const login = async (email: string, password = 'Password123!'): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await clientApi.login({ email, password });
      if (res && res.user) {
        await hydrateUserSession(res.user);
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', '/');
        }
        addNotification('Welcome Back', 'Successfully signed in to your CIBCMARKETS trading account.', 'security');
        return { success: true };
      }
      return { success: false, error: 'Login failed.' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Invalid email, account number, or password.' };
    }
  };

  const register = async (
    data: Partial<UserProfile> & { password?: string; referralCode?: string }
  ): Promise<{ success: boolean; error?: string; conflictField?: 'email' | 'phone' }> => {
    try {
      const res = await clientApi.register({
        fullName: data.fullName || 'Verified Trader',
        email: data.email || '',
        phone: data.phone || '',
        password: data.password || 'Password123!',
        country: data.country || 'Global',
        referralCode: data.referralCode,
      });

      if (res && res.user) {
        await hydrateUserSession(res.user);
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', '/');
        }
        setKycStage('form');
        setIsKycModalOpen(true);
        addNotification('Account Created', 'Welcome to CIBCMARKETS! Please complete identity verification to unlock live trading.', 'security');
        return { success: true };
      }
      return { success: false, error: 'Registration failed.' };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'Registration failed.',
        conflictField: err.conflictField,
      };
    }
  };

  const submitKyc = (details: KycDetails) => {
    setCurrentUser((prev) => ({
      ...prev,
      kycStatus: 'in_progress',
      kycDetails: {
        ...details,
        submittedAt: new Date().toISOString(),
      },
    }));
    setKycStage('processing');
  };

  const approveKyc = async () => {
    setCurrentUser((prev) => ({
      ...prev,
      isVerified: true,
      kycStatus: 'approved',
      kycDetails: prev.kycDetails
        ? {
            ...prev.kycDetails,
            approvedAt: new Date().toISOString(),
          }
        : undefined,
    }));
    setKycStage('approved');

    // Permanently save verified status to backend database and Firebase Firestore
    try {
      await clientApi.verifyAccount(true, 'approved');
    } catch (err) {
      console.warn('Failed to persist verification status:', err);
    }

    addNotification(
      'Identity Verified',
      'Your identity has been successfully verified! Live trading, crypto deposits, and withdrawals are now unlocked.',
      'security'
    );
  };

  const resetKyc = () => {
    // Do not run the verification process again for an already verified account
    if (currentUser.isVerified) {
      setKycStage('approved');
      setIsKycModalOpen(true);
      return;
    }
    setCurrentUser((prev) => ({
      ...prev,
      isVerified: false,
      kycStatus: 'not_started',
      kycDetails: undefined,
    }));
    setKycStage('form');
    setIsKycModalOpen(true);
  };

  const logout = () => {
    clientApi.logout();
    authStorage.removeCurrentUser();
    favoriteSymbolsRef.current = null;
    setIsAuthenticated(false);
    setPositions([]);
    setPendingOrders([]);
    setClosedTrades([]);
    setDemoPositions([]);
    setDemoPendingOrders([]);
    setDemoClosedTrades([]);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/login');
    }
  };

  const toggleFavorite = (symbol: string) => {
    setInstruments((prev) => {
      const updated = prev.map((inst) =>
        inst.symbol === symbol ? { ...inst, isFavorite: !inst.isFavorite } : inst
      );
      const nextFavs = updated.filter((i) => i.isFavorite).map((i) => i.symbol);
      favoriteSymbolsRef.current = new Set(nextFavs);
      if (isAuthenticated) {
        clientApi.updateFavorites(nextFavs).catch(() => null);
      }
      return updated;
    });
  };

  const openPosition = async (
    symbol: string,
    type: 'BUY' | 'SELL',
    volume: number,
    sl?: number,
    tp?: number
  ): Promise<{ success: boolean; message: string }> => {
    const inst = instruments.find(
      (i) => i.symbol === symbol || i.symbol?.replace('/', '') === symbol?.replace('/', '')
    );
    if (!inst) return { success: false, message: 'Instrument not found' };

    if (inst.price <= 0 || inst.isUnavailable) {
      return {
        success: false,
        message: `${inst.symbol} live quote is temporarily unavailable. Order execution is paused until quotes reconnect.`,
      };
    }

    // Enforce market operating hours: disable order execution if market is closed
    const session = getMarketSessionInfo(symbol, inst.category);
    if (!session.isOpen) {
      return {
        success: false,
        message: `${inst.symbol} market is currently closed (${session.statusText}). New order execution is disabled until market open${session.nextOpenText ? ` (${session.nextOpenText})` : ''}.`,
      };
    }

    const rawExecPrice = type === 'BUY'
      ? (inst.ask > 0 ? inst.ask : inst.price)
      : (inst.bid > 0 ? inst.bid : inst.price);
    const entryPrice = Number(rawExecPrice.toFixed(inst.digits));
    const spec = getInstrumentSpec(symbol);
    const rates = buildRateMap(instruments);
    const requiredMargin = calculateRequiredMargin(volume, entryPrice, spec, rates);

    // DEMO ACCOUNT EXECUTION (server + Firestore authoritative)
    if (isDemoMode) {
      if (demoBalance <= 0) {
        setIsAddDemoBalanceOpen(true);
        return { success: false, message: 'Demo practice balance is $0.00. Please add demo funds to continue practice trading.' };
      }

      if (demoActiveAccount.freeMargin < requiredMargin) {
        return {
          success: false,
          message: `Insufficient demo free margin ($${demoActiveAccount.freeMargin.toFixed(2)} USD available, $${requiredMargin.toFixed(2)} USD required for ${volume} lot(s)).`,
        };
      }

      try {
        const res = await tradingApi.openPosition({
          symbol,
          type,
          volume,
          sl,
          tp,
          accountId: 'demo-acc-1',
          openPrice: entryPrice,
          accountType: 'demo',
        });

        if (res.success && res.position) {
          setDemoPositions((prev) => [res.position, ...prev.filter((p) => p.id !== res.position.id)]);
          addNotification(
            'Demo Order Executed',
            `${type} ${volume} lot(s) of ${symbol} filled at ${res.position.openPrice.toFixed(inst.digits)} (Practice Demo).`,
            'trade'
          );
          return { success: true, message: `Opened demo ${type} ${volume} ${symbol} at ${res.position.openPrice}` };
        }
        return { success: false, message: res.error || 'Failed to open demo order' };
      } catch (err: any) {
        return { success: false, message: err.message || 'Demo order execution failed' };
      }
    }

    // LIVE REAL ACCOUNT EXECUTION (server + Firestore authoritative)
    if (!currentUser.isVerified) {
      setIsKycModalOpen(true);
      return { success: false, message: 'Identity verification required. Complete KYC to open live trades.' };
    }

    if (activeAccount.balance <= 0) {
      setIsDepositOpen(true);
      return { success: false, message: 'Account balance is $0.00. Please deposit funds into your trading account to trade live markets.' };
    }

    if (activeAccount.freeMargin < requiredMargin) {
      return {
        success: false,
        message: `Insufficient free margin ($${activeAccount.freeMargin.toFixed(2)} USD available, $${requiredMargin.toFixed(2)} USD required for ${volume} lot(s)).`,
      };
    }

    try {
      const res = await tradingApi.openPosition({
        symbol,
        type,
        volume,
        sl,
        tp,
        accountId: activeAccountId,
        openPrice: entryPrice,
        accountType: 'real',
      });

      if (res.success && res.position) {
        setPositions((prev) => [res.position, ...prev.filter((p) => p.id !== res.position.id)]);
        addNotification(
          'Order Executed',
          `${type} ${volume} lot(s) of ${symbol} at ${res.position.openPrice.toFixed(inst.digits)} filled immediately.`,
          'trade'
        );
        return { success: true, message: `Opened ${type} ${volume} ${symbol} at ${res.position.openPrice}` };
      }
      return { success: false, message: res.error || 'Failed to open order' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Order execution error' };
    }
  };

  const modifyPosition = async (
    positionId: string,
    payload: { sl?: number | null; tp?: number | null }
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await tradingApi.modifyPosition(positionId, payload);
      if (res.success && res.position) {
        const updatedPos = res.position;
        if (updatedPos.accountType === 'demo' || isDemoMode) {
          setDemoPositions((prev) =>
            prev.map((p) => (p.id === positionId ? { ...p, sl: updatedPos.sl, tp: updatedPos.tp } : p))
          );
        } else {
          setPositions((prev) =>
            prev.map((p) => (p.id === positionId ? { ...p, sl: updatedPos.sl, tp: updatedPos.tp } : p))
          );
        }
        addNotification('Position Updated', `Updated SL/TP levels for trade ${updatedPos.symbol}.`, 'trade');
        return { success: true, message: 'Stop Loss / Take Profit updated.' };
      }
      return { success: false, message: res.error || 'Failed to update SL/TP.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Failed to update SL/TP.' };
    }
  };

  const closePosition = async (positionId: string): Promise<void> => {
    // DEMO ACCOUNT CLOSE (server + Firestore authoritative)
    if (isDemoMode) {
      const target = demoLivePositions.find((p: Position) => p.id === positionId) || demoPositions.find((p: Position) => p.id === positionId);
      if (!target) return;

      const spec = getInstrumentSpec(target.symbol);
      const rates = buildRateMap(instruments);
      const inst = instruments.find(
        (i) => i.symbol === target.symbol || i.symbol?.replace('/', '') === target.symbol?.replace('/', '')
      );
      const exitPrice = inst && inst.price > 0
        ? (target.type === 'BUY' ? (inst.bid > 0 ? inst.bid : inst.price) : (inst.ask > 0 ? inst.ask : inst.price))
        : (target.currentPrice || target.openPrice);

      const calculatedPnl = calculatePositionPnL(
        target.type,
        target.openPrice,
        exitPrice,
        target.volume,
        spec,
        rates
      );
      const livePnl = typeof target.pnl === 'number' && !isNaN(target.pnl) && target.pnl !== 0
        ? Number(target.pnl.toFixed(2))
        : Number(calculatedPnl.toFixed(2));

      try {
        const res = await tradingApi.closePosition(positionId, { closingPrice: exitPrice, pnl: livePnl, accountType: 'demo' });
        if (res.success && res.closedTrade) {
          const realizedPnL = res.realizedPnL !== undefined && !isNaN(Number(res.realizedPnL))
            ? Number(res.realizedPnL)
            : Number(res.closedTrade.pnl ?? livePnl);

          const closed: ClosedTrade = {
            ...res.closedTrade,
            pnl: realizedPnL,
            netPnl: realizedPnL,
          };

          setDemoClosedTrades((prev) => [closed, ...prev.filter((c) => c.id !== closed.id)]);
          setDemoPositions((prev) => prev.filter((p) => p.id !== positionId));
          if (res.newBalance !== undefined && !isNaN(Number(res.newBalance))) {
            setDemoBalance(Number(res.newBalance));
          } else {
            setDemoBalance((prev) => Number((prev + realizedPnL).toFixed(2)));
          }

          addNotification(
            'Demo Position Closed',
            `Closed ${target.volume} lot(s) ${target.symbol}. Realized P&L: ${realizedPnL >= 0 ? '+' : ''}$${realizedPnL.toFixed(2)} USD.`,
            'trade'
          );
        }
      } catch (err: any) {
        addNotification('Close Order Failed', err.message || 'Unable to close demo position on server.', 'trade');
      }
      return;
    }

    const target = livePositions.find((p: Position) => p.id === positionId) || positions.find((p: Position) => p.id === positionId);
    if (!target) return;

    const spec = getInstrumentSpec(target.symbol);
    const rates = buildRateMap(instruments);
    const inst = instruments.find(
      (i) => i.symbol === target.symbol || i.symbol?.replace('/', '') === target.symbol?.replace('/', '')
    );
    const exitPrice = inst && inst.price > 0
      ? (target.type === 'BUY' ? (inst.bid > 0 ? inst.bid : inst.price) : (inst.ask > 0 ? inst.ask : inst.price))
      : (target.currentPrice || target.openPrice);

    const calculatedPnl = calculatePositionPnL(
      target.type,
      target.openPrice,
      exitPrice,
      target.volume,
      spec,
      rates
    );
    const exactPnl = typeof target.pnl === 'number' && !isNaN(target.pnl) && target.pnl !== 0
      ? Number(target.pnl.toFixed(2))
      : Number(calculatedPnl.toFixed(2));

    try {
      const res = await tradingApi.closePosition(positionId, { closingPrice: exitPrice, pnl: exactPnl });
      if (res.success && res.closedTrade) {
        const realizedPnL = res.realizedPnL !== undefined && !isNaN(Number(res.realizedPnL))
          ? Number(res.realizedPnL)
          : Number(res.closedTrade.pnl ?? exactPnl);

        const closed: ClosedTrade = {
          ...res.closedTrade,
          pnl: realizedPnL,
          netPnl: realizedPnL,
        };

        setClosedTrades((prev) => [closed, ...prev.filter((c) => c.id !== closed.id)]);
        setPositions((prev) => prev.filter((p) => p.id !== positionId));

        const newBal = res.newBalance !== undefined
          ? Number(res.newBalance)
          : Number((activeAccount.balance + realizedPnL).toFixed(2));

        setAccounts((prev) =>
          prev.map((acc) =>
            acc.id === target.accountId || acc.id === activeAccountId
              ? { ...acc, balance: newBal }
              : acc
          )
        );
        setCurrentUser((prev) => ({ ...prev, balance: newBal }));
        refreshUserTransactions();

        addNotification(
          'Position Closed',
          `Closed ${target.volume} lot(s) ${target.symbol}. Realized P&L: ${realizedPnL >= 0 ? '+' : ''}$${realizedPnL.toFixed(2)} USD.`,
          'trade'
        );
      }
    } catch (err: any) {
      console.error('Failed to close position on server:', err);
      addNotification('Close Order Failed', err.message || 'Unable to close position on server. Please try again.', 'trade');
    }
  };

  const createPendingOrder = async (
    symbol: string,
    type: 'BUY_LIMIT' | 'SELL_LIMIT' | 'BUY_STOP' | 'SELL_STOP',
    volume: number,
    orderPrice: number,
    sl?: number,
    tp?: number
  ): Promise<{ success: boolean; message: string }> => {
    const inst = instruments.find(
      (i) => i.symbol === symbol || i.symbol?.replace('/', '') === symbol?.replace('/', '')
    );

    if (!inst || inst.price <= 0 || inst.isUnavailable) {
      return {
        success: false,
        message: `${symbol} live quote is temporarily unavailable. Cannot place pending order right now.`,
      };
    }

    // Enforce market operating hours: disable pending order placement if market is closed
    const session = getMarketSessionInfo(symbol, inst.category || 'forex');
    if (!session.isOpen) {
      return {
        success: false,
        message: `${symbol} market is currently closed (${session.statusText}). Pending order placement is disabled until market open${session.nextOpenText ? ` (${session.nextOpenText})` : ''}.`,
      };
    }

    const spec = getInstrumentSpec(symbol);
    const rates = buildRateMap(instruments);
    const requiredMargin = calculateRequiredMargin(volume, orderPrice, spec, rates);

    // DEMO PENDING ORDER (server + Firestore authoritative)
    if (isDemoMode) {
      if (demoActiveAccount.freeMargin < requiredMargin) {
        return {
          success: false,
          message: `Insufficient demo free margin ($${demoActiveAccount.freeMargin.toFixed(2)} USD available, $${requiredMargin.toFixed(2)} USD required for ${volume} lot(s)).`,
        };
      }

      try {
        const res = await tradingApi.createPendingOrder({
          symbol,
          type,
          volume,
          orderPrice,
          sl,
          tp,
          accountId: 'demo-acc-1',
          accountType: 'demo',
        });

        if (res.success && res.pendingOrder) {
          setDemoPendingOrders((prev) => [res.pendingOrder, ...prev.filter((o) => o.id !== res.pendingOrder.id)]);
          addNotification(
            'Demo Pending Order Placed',
            `${type.replace('_', ' ')} ${volume} lot(s) ${symbol} placed at target price ${orderPrice} (Practice Demo).`,
            'trade'
          );
          return { success: true, message: `Pending ${type.replace('_', ' ')} order placed at ${orderPrice}` };
        }
        return { success: false, message: res.error || 'Failed to place demo pending order' };
      } catch (err: any) {
        return { success: false, message: err.message || 'Demo pending order placement failed' };
      }
    }

    // REAL PENDING ORDER
    if (!currentUser.isVerified) {
      setIsKycModalOpen(true);
      return { success: false, message: 'Identity verification required. Complete KYC to place orders.' };
    }

    if (activeAccount.balance <= 0) {
      setIsDepositOpen(true);
      return { success: false, message: 'Account balance is $0.00. Please deposit funds into your trading account.' };
    }

    if (activeAccount.freeMargin < requiredMargin) {
      return {
        success: false,
        message: `Insufficient free margin ($${activeAccount.freeMargin.toFixed(2)} USD available, $${requiredMargin.toFixed(2)} USD required for ${volume} lot(s)).`,
      };
    }

    try {
      const res = await tradingApi.createPendingOrder({
        symbol,
        type,
        volume,
        orderPrice,
        sl,
        tp,
        accountId: activeAccountId,
        accountType: 'real',
      });

      if (res.success && res.pendingOrder) {
        setPendingOrders((prev) => [res.pendingOrder, ...prev.filter((o) => o.id !== res.pendingOrder.id)]);
        addNotification(
          'Pending Order Placed',
          `${type.replace('_', ' ')} ${volume} lot(s) ${symbol} placed at target price ${orderPrice}.`,
          'trade'
        );
        return { success: true, message: `Pending ${type.replace('_', ' ')} order placed at ${orderPrice}` };
      }
      return { success: false, message: res.error || 'Failed to place pending order' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Order placement error' };
    }
  };

  const cancelPendingOrder = async (orderId: string): Promise<void> => {
    try {
      const res = await tradingApi.cancelPendingOrder(orderId, isDemoMode ? 'demo' : 'real');
      if (!res.success) {
        addNotification('Cancellation Failed', res.error || 'Unable to cancel pending order on server.', 'trade');
        return;
      }
      if (isDemoMode) {
        setDemoPendingOrders((prev) => prev.filter((o) => o.id !== orderId));
        addNotification('Order Cancelled', 'Demo pending order was successfully cancelled.', 'trade');
      } else {
        setPendingOrders((prev) => prev.filter((o) => o.id !== orderId));
        addNotification('Order Cancelled', 'Pending order was successfully cancelled.', 'trade');
      }
    } catch (err: any) {
      addNotification('Cancellation Failed', err.message || 'Unable to cancel pending order.', 'trade');
    }
  };

  // Real-time Authenticated Multi-Device Trade Sync (/api/trade-stream) + Reconnect Re-Hydration
  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined') return;
    const token = authStorage.getClientToken();
    if (!token || token.startsWith('local_token_')) return;

    let ws: WebSocket | null = null;
    let isClosed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let hasConnectedOnce = false;

    const handleSyncPayload = (rawMsg: any) => {
      if (!rawMsg || !rawMsg.type) return;
      const eventType = rawMsg.type === 'TRADE_SYNC' ? rawMsg.event : rawMsg.type;
      const msg = rawMsg.type === 'TRADE_SYNC' ? (rawMsg.payload || {}) : rawMsg;
      if (!eventType) return;

      switch (eventType) {
        case 'POSITION_OPENED': {
          const pos = msg.position;
          if (!pos) return;
          if (pos.accountType === 'demo') {
            setDemoPositions((prev) => [pos, ...prev.filter((p) => p.id !== pos.id)]);
          } else {
            setPositions((prev) => [pos, ...prev.filter((p) => p.id !== pos.id)]);
          }
          break;
        }
        case 'POSITION_UPDATED': {
          const pos = msg.position;
          if (!pos) return;
          if (pos.accountType === 'demo') {
            setDemoPositions((prev) => prev.map((p) => (p.id === pos.id ? { ...p, ...pos } : p)));
          } else {
            setPositions((prev) => prev.map((p) => (p.id === pos.id ? { ...p, ...pos } : p)));
          }
          break;
        }
        case 'POSITION_CLOSED': {
          const { positionId, closedTrade, newBalance, accountType, reason } = msg;
          if (accountType === 'demo') {
            if (positionId) setDemoPositions((prev) => prev.filter((p) => p.id !== positionId));
            if (closedTrade) setDemoClosedTrades((prev) => [closedTrade, ...prev.filter((c) => c.id !== closedTrade.id)]);
            if (typeof newBalance === 'number') setDemoBalance(newBalance);
          } else {
            if (positionId) setPositions((prev) => prev.filter((p) => p.id !== positionId));
            if (closedTrade) setClosedTrades((prev) => [closedTrade, ...prev.filter((c) => c.id !== closedTrade.id)]);
            if (typeof newBalance === 'number') {
              setCurrentUser((prev) => ({ ...prev, balance: newBalance }));
              setAccounts((prev) => prev.map((a, idx) => (idx === 0 || a.id === activeAccountId ? { ...a, balance: newBalance } : a)));
            }
          }
          if (reason && closedTrade) {
            addNotification(
              `${reason} Executed`,
              `${closedTrade.symbol} closed at ${closedTrade.closePrice}. Realized P&L: ${closedTrade.pnl >= 0 ? '+' : ''}$${Number(closedTrade.pnl).toFixed(2)} USD.`,
              'trade'
            );
          }
          break;
        }
        case 'PENDING_CREATED': {
          const ord = msg.pendingOrder;
          if (!ord) return;
          if (ord.accountType === 'demo') {
            setDemoPendingOrders((prev) => [ord, ...prev.filter((o) => o.id !== ord.id)]);
          } else {
            setPendingOrders((prev) => [ord, ...prev.filter((o) => o.id !== ord.id)]);
          }
          break;
        }
        case 'PENDING_UPDATED': {
          const ord = msg.pendingOrder;
          if (!ord) return;
          if (ord.accountType === 'demo') {
            setDemoPendingOrders((prev) => prev.map((o) => (o.id === ord.id ? { ...o, ...ord } : o)));
          } else {
            setPendingOrders((prev) => prev.map((o) => (o.id === ord.id ? { ...o, ...ord } : o)));
          }
          break;
        }
        case 'PENDING_CANCELLED': {
          const { orderId, accountType } = msg;
          if (!orderId) return;
          if (accountType === 'demo') {
            setDemoPendingOrders((prev) => prev.filter((o) => o.id !== orderId));
          } else {
            setPendingOrders((prev) => prev.filter((o) => o.id !== orderId));
          }
          break;
        }
        case 'PENDING_TRIGGERED': {
          const { orderId, position } = msg;
          if (position) {
            if (position.accountType === 'demo') {
              setDemoPendingOrders((prev) => prev.filter((o) => o.id !== orderId));
              setDemoPositions((prev) => [position, ...prev.filter((p) => p.id !== position.id)]);
            } else {
              setPendingOrders((prev) => prev.filter((o) => o.id !== orderId));
              setPositions((prev) => [position, ...prev.filter((p) => p.id !== position.id)]);
            }
            addNotification(
              'Pending Order Triggered',
              `${position.type} ${position.volume} lot(s) ${position.symbol} filled at ${position.openPrice}.`,
              'trade'
            );
          }
          break;
        }
        case 'BALANCE_UPDATED': {
          if (msg.accountType === 'demo' && typeof msg.demoBalance === 'number') {
            setDemoBalance(msg.demoBalance);
          } else if (typeof msg.balance === 'number') {
            setCurrentUser((prev) => ({ ...prev, balance: msg.balance }));
            setAccounts((prev) => prev.map((a, idx) => (idx === 0 || a.id === activeAccountId ? { ...a, balance: msg.balance } : a)));
          }
          break;
        }
        case 'FAVORITES_UPDATED': {
          if (Array.isArray(msg.favorites)) {
            const nextSet = new Set<string>(msg.favorites);
            favoriteSymbolsRef.current = nextSet;
            setInstruments((prev) => prev.map((inst) => ({ ...inst, isFavorite: nextSet.has(inst.symbol) })));
          }
          break;
        }
        default:
          break;
      }
    };

    const connectSyncWs = () => {
      if (isClosed) return;
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const url = `${protocol}//${window.location.host}/api/trade-stream?token=${encodeURIComponent(token)}`;
        ws = new WebSocket(url);

        ws.onopen = () => {
          if (hasConnectedOnce) {
            // Re-hydrate full state from DB on reconnect after any disconnect
            clientApi.getMe().then((r) => {
              if (r?.user) hydrateUserSession(r.user);
            }).catch(() => null);
          }
          hasConnectedOnce = true;
        };

        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data);
            handleSyncPayload(parsed);
          } catch {
            // ignore
          }
        };

        ws.onclose = () => {
          ws = null;
          if (!isClosed) {
            reconnectTimer = setTimeout(connectSyncWs, 2500);
          }
        };

        ws.onerror = () => {
          try { ws?.close(); } catch { /* ignore */ }
        };
      } catch {
        if (!isClosed) {
          reconnectTimer = setTimeout(connectSyncWs, 3000);
        }
      }
    };

    const handleOnline = () => {
      clientApi.getMe().then((r) => {
        if (r?.user) hydrateUserSession(r.user);
      }).catch(() => null);
    };

    connectSyncWs();
    window.addEventListener('online', handleOnline);

    return () => {
      isClosed = true;
      window.removeEventListener('online', handleOnline);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        try { ws.close(); } catch { /* ignore */ }
      }
    };
  }, [isAuthenticated, hydrateUserSession, activeAccountId]);

  const deposit = (amount: number, method: string, targetAccountId?: string) => {
    if (isDemoMode) {
      setIsAddDemoBalanceOpen(true);
      addNotification(
        'Demo Mode Notice',
        'Real-money deposits are disabled on Demo accounts. Use "Add Demo Balance" to top up practice virtual funds.',
        'wallet'
      );
      return false;
    }

    if (!currentUser.isVerified) {
      setIsKycModalOpen(true);
      return false;
    }

    let bonusAmount = 0;
    const isFirstDeposit = !firstDepositBonusClaimed && !currentUser.firstDepositBonusClaimed;
    if (isFirstDeposit && amount >= 500) {
      bonusAmount = Number((amount * 0.20).toFixed(2));
      setFirstDepositBonusClaimed(true);
      setFirstDepositBonusAmount(bonusAmount);
      setBonusBalance((prev) => Number((prev + bonusAmount).toFixed(2)));
      setCurrentUser((prev) => ({
        ...prev,
        firstDepositBonusClaimed: true,
        firstDepositBonusAmount: bonusAmount,
        bonusBalance: Number(((prev.bonusBalance || 0) + bonusAmount).toFixed(2)),
      }));
    }

    const totalCredited = Number((amount + bonusAmount).toFixed(2));

    // Asynchronously sync to backend & Firestore
    clientApi.deposit(amount, method).then(() => {
      refreshUserTransactions();
    }).catch((err) => {
      console.warn('Backend deposit sync warning:', err);
    });

    const accId = targetAccountId || activeAccountId;
    setAccounts((prev) =>
      prev.map((acc) =>
        acc.id === accId
          ? {
              ...acc,
              balance: Number((acc.balance + totalCredited).toFixed(2)),
              equity: Number((acc.equity + totalCredited).toFixed(2)),
              freeMargin: Number((acc.freeMargin + totalCredited).toFixed(2)),
            }
          : acc
      )
    );
    setCurrentUser((prev) => ({
      ...prev,
      balance: Number(((prev.balance || 0) + totalCredited).toFixed(2)),
    }));

    const newTxn: WalletTransaction = {
      id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
      type: 'deposit',
      amount: totalCredited,
      currency: 'USD',
      method,
      status: 'Completed',
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      source: method,
      destination: `Account #${activeAccount.accountNumber}`,
    };

    setTransactions((prev) => [newTxn, ...prev]);

    if (bonusAmount > 0) {
      addNotification(
        'First Deposit Bonus Unlocked! 🎉',
        `20% First Deposit Bonus unlocked! Deposited $${amount.toLocaleString()} USD + $${bonusAmount.toLocaleString()} USD bonus ($${totalCredited.toLocaleString()} USD total credited).`,
        'wallet'
      );
    } else {
      addNotification('Deposit Successful', `$${amount.toLocaleString()} USD credited via ${method}.`, 'wallet');
    }
    return true;
  };

  const withdraw = (amount: number, method: string, destination: string, sourceAccountId?: string) => {
    if (isDemoMode) {
      return {
        success: false,
        message: 'Withdrawals are restricted on Demo accounts. Demo funds are virtual practice funds. Switch to your Real account to make withdrawals.',
      };
    }

    if (!currentUser.isVerified) {
      setIsKycModalOpen(true);
      return { success: false, message: 'Identity verification required before initiating withdrawals.' };
    }

    const accId = sourceAccountId || activeAccountId;
    const acc = accounts.find((a) => a.id === accId);
    if (!acc || acc.freeMargin < amount) {
      return { success: false, message: 'Insufficient available free margin' };
    }

    setAccounts((prev) =>
      prev.map((a) =>
        a.id === accId
          ? {
              ...a,
              balance: Number((a.balance - amount).toFixed(2)),
              equity: Number((a.equity - amount).toFixed(2)),
              freeMargin: Number((a.freeMargin - amount).toFixed(2)),
            }
          : a
      )
    );
    setCurrentUser((prev) => ({ ...prev, balance: Number(((prev.balance || 0) - amount).toFixed(2)) }));

    // Persist to backend database & Firestore
    tradingApi.withdraw({ amount, method, destination, accountId: accId }).then((res) => {
      if (res && res.success) {
        if (typeof res.newBalance === 'number') {
          setAccounts((prev) =>
            prev.map((a) => (a.id === accId ? { ...a, balance: res.newBalance! } : a))
          );
          setCurrentUser((prev) => ({ ...prev, balance: res.newBalance! }));
        }
        refreshUserTransactions();
      }
    }).catch((err) => {
      console.warn('Backend withdraw sync warning:', err);
    });

    const newTxn: WalletTransaction = {
      id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
      type: 'withdrawal',
      amount,
      currency: 'USD',
      method,
      status: 'Processing',
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      source: `Account #${acc.accountNumber}`,
      destination,
    };

    setTransactions((prev) => [newTxn, ...prev]);
    addNotification('Withdrawal Submitted', `Withdrawal of $${amount.toLocaleString()} USD initiated. Status: Processing.`, 'wallet');
    return { success: true, message: 'Withdrawal requested successfully' };
  };

  const transferFunds = (
    from: 'trading' | 'funding' | 'investment',
    to: 'trading' | 'funding' | 'investment',
    amount: number
  ) => {
    if (isDemoMode) {
      return {
        success: false,
        message: 'Real-money wallet transfers and swaps are restricted on Demo accounts.',
      };
    }

    if (from === to) return { success: false, message: 'Source and destination cannot be identical' };

    // Check balances
    if (from === 'trading' && activeAccount.freeMargin < amount) {
      return { success: false, message: 'Insufficient free margin in trading account' };
    }
    if (from === 'funding' && fundingWalletBalance < amount) {
      return { success: false, message: 'Insufficient balance in funding wallet' };
    }
    if (from === 'investment' && investmentWalletBalance < amount) {
      return { success: false, message: 'Insufficient balance in investment wallet' };
    }

    // Deduct
    if (from === 'trading') {
      setAccounts((prev) =>
        prev.map((a) => (a.id === activeAccountId ? { ...a, balance: a.balance - amount, equity: a.equity - amount, freeMargin: a.freeMargin - amount } : a))
      );
      setCurrentUser((prev) => ({ ...prev, balance: Number(((prev.balance || 0) - amount).toFixed(2)) }));
    } else if (from === 'funding') {
      setFundingWalletBalance((prev) => prev - amount);
    } else if (from === 'investment') {
      setInvestmentWalletBalance((prev) => prev - amount);
    }

    // Add
    if (to === 'trading') {
      setAccounts((prev) =>
        prev.map((a) => (a.id === activeAccountId ? { ...a, balance: a.balance + amount, equity: a.equity + amount, freeMargin: a.freeMargin + amount } : a))
      );
      setCurrentUser((prev) => ({ ...prev, balance: Number(((prev.balance || 0) + amount).toFixed(2)) }));
    } else if (to === 'funding') {
      setFundingWalletBalance((prev) => prev + amount);
    } else if (to === 'investment') {
      setInvestmentWalletBalance((prev) => prev + amount);
    }

    // Persist to backend database & Firestore
    tradingApi.transferFunds({ from, to, amount }).then((res) => {
      if (res && res.success) {
        if (typeof res.newBalance === 'number' && (from === 'trading' || to === 'trading')) {
          setAccounts((prev) =>
            prev.map((a) => (a.id === activeAccountId ? { ...a, balance: res.newBalance! } : a))
          );
          setCurrentUser((prev) => ({ ...prev, balance: res.newBalance! }));
        }
        refreshUserTransactions();
      }
    }).catch((err) => {
      console.warn('Backend transfer sync warning:', err);
    });

    const newTxn: WalletTransaction = {
      id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
      type: 'transfer',
      amount,
      currency: 'USD',
      method: 'Internal Transfer',
      status: 'Completed',
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      source: from === 'trading' ? `Account #${activeAccount.accountNumber}` : `${from} Wallet`,
      destination: to === 'trading' ? `Account #${activeAccount.accountNumber}` : `${to} Wallet`,
    };

    setTransactions((prev) => [newTxn, ...prev]);
    addNotification('Transfer Complete', `Instant internal transfer of $${amount.toLocaleString()} USD confirmed.`, 'wallet');
    return { success: true, message: 'Transfer successful' };
  };

  const copyStrategy = (strategyId: string, amount: number, copyCode?: string) => {
    if (investmentWalletBalance < amount) {
      return { success: false, message: 'Insufficient balance in Investment Wallet' };
    }

    const strat = strategies.find((s) => s.id === strategyId);
    const validManagerCode = strat?.copyCode || 'MGR-100';
    const effectiveCode = copyCode || validManagerCode;

    // Persist to backend API & storage
    clientApi.recordCopiedStrategy(
      strategyId,
      strat?.name || 'Strategy',
      amount,
      effectiveCode,
      validManagerCode
    ).catch(() => null);

    setInvestmentWalletBalance((prev) => prev - amount);
    setStrategies((prev) =>
      prev.map((strat) => (strat.id === strategyId ? { ...strat, isCopied: true, copiedAmount: (strat.copiedAmount || 0) + amount, followers: strat.followers + 1 } : strat))
    );

    addNotification('Strategy Copied', `Successfully allocated $${amount} USD to copy strategy.`, 'trade');
    return { success: true, message: 'Strategy copied successfully' };
  };

  const stopCopyStrategy = (strategyId: string) => {
    const strat = strategies.find((s) => s.id === strategyId);
    if (!strat) return;
    const refund = strat.copiedAmount || 0;

    clientApi.stopCopiedStrategy(strategyId).catch(() => null);

    setInvestmentWalletBalance((prev) => prev + refund);
    setStrategies((prev) =>
      prev.map((s) => (s.id === strategyId ? { ...s, isCopied: false, copiedAmount: 0, followers: Math.max(0, s.followers - 1) } : s))
    );
    addNotification('Copy Stopped', `Stopped copying ${strat.name}. $${refund.toFixed(2)} USD returned to Investment Wallet.`, 'trade');
  };

  const resetDemoBalance = (accountId: string, newBalance: number) => {
    if (isDemoMode) {
      tradingApi.updateDemoBalance('set', newBalance).catch(() => null);
      setDemoBalance(newBalance);
      setDemoPositions([]);
      addNotification('Demo Balance Set', `Practice balance set to $${newBalance.toLocaleString()} USD.`, 'system');
      return;
    }
    setAccounts((prev) =>
      prev.map((a) => (a.id === accountId ? { ...a, balance: newBalance, equity: newBalance, freeMargin: newBalance, margin: 0, marginLevel: 0 } : a))
    );
    setPositions((prev) => prev.filter((p) => p.accountId !== accountId));
    addNotification('Balance Adjusted', `Account balance set to $${newBalance.toLocaleString()} USD.`, 'system');
  };

  const updateLeverage = (accountId: string, newLeverage: string) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === accountId ? { ...a, leverage: newLeverage } : a))
    );
  };

  const addNotification = (title: string, description: string, type: 'trade' | 'wallet' | 'security' | 'market' | 'system') => {
    const newNotif: AppNotification = {
      id: `notif-${Date.now()}`,
      title,
      description,
      type,
      timestamp: 'Just now',
      read: false,
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  const markNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const createTicket = (subject: string, category: string, message: string) => {
    const newTicket: SupportTicket = {
      id: `TK-${Math.floor(10000 + Math.random() * 90000)}`,
      subject,
      category,
      status: 'Open',
      createdAt: 'Just now',
      messages: [
        {
          sender: 'user',
          text: message,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ],
    };

    setTickets((prev) => [newTicket, ...prev]);
    addNotification('Ticket Submitted', `Ticket #${newTicket.id} received. Our specialists will respond shortly.`, 'system');
  };

  const addTicketMessage = (ticketId: string, text: string) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id === ticketId) {
          return {
            ...t,
            messages: [
              ...t.messages,
              {
                sender: 'user',
                text,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ],
          };
        }
        return t;
      })
    );
  };

  return (
    <TradingContext.Provider
      value={{
        activeTab,
        setActiveTab,
        selectedInstrument,
        setSelectedInstrument,
        isAuthenticated,
        currentUser,
        login,
        register,
        logout,
        syncBalance,
        isAdminRoute,
        setIsAdminRoute,
        accounts: liveAccounts,
        activeAccountId,
        activeAccount,
        setActiveAccountId,
        fundingWalletBalance,
        investmentWalletBalance,
        referralBalance,
        referralProfit,
        referralCount,
        firstDepositBonusClaimed,
        firstDepositBonusAmount,
        bonusBalance,
        feedStatus,
        feedDetails,
        instruments,
        positions: isDemoMode ? demoLivePositions : livePositions,
        pendingOrders: isDemoMode ? demoPendingOrders : pendingOrders,
        closedTrades: isDemoMode ? demoClosedTrades : closedTrades,
        transactions,
        signals,
        events,
        strategies,
        notifications,
        tickets,
        toggleFavorite,
        openPosition,
        modifyPosition,
        createPendingOrder,
        closePosition,
        cancelPendingOrder,
        deposit,
        withdraw,
        transferFunds,
        copyStrategy,
        stopCopyStrategy,
        resetDemoBalance,
        updateLeverage,
        isDemoMode,
        setIsDemoMode,
        toggleAccountMode,
        demoBalance,
        addDemoBalance,
        isAddDemoBalanceOpen,
        setIsAddDemoBalanceOpen,
        isDepositOpen,
        setIsDepositOpen,
        isWithdrawOpen,
        setIsWithdrawOpen,
        isTransferOpen,
        setIsTransferOpen,
        isLiveChatOpen,
        setIsLiveChatOpen,
        isNotificationsOpen,
        setIsNotificationsOpen,
        isActivityOpen,
        setIsActivityOpen,
        isAccountSettingsOpen,
        setIsAccountSettingsOpen,
        isTicketModalOpen,
        setIsTicketModalOpen,
        isCopyModalOpen,
        setIsCopyModalOpen,
        isKycModalOpen,
        setIsKycModalOpen,
        kycStage,
        setKycStage,
        submitKyc,
        approveKyc,
        resetKyc,
        addNotification,
        markNotificationsRead,
        createTicket,
        addTicketMessage,
      }}
    >
      {children}
    </TradingContext.Provider>
  );
};

export const useTrading = (): TradingContextType => {
  const context = useContext(TradingContext);
  if (!context) {
    throw new Error('useTrading must be used within a TradingProvider');
  }
  return context;
};
