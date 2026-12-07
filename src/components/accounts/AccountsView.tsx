import React, { useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import { InstrumentIcon } from '../common/InstrumentIcon';
import { calculatePositionPnL, getInstrumentSpec } from '../../data/instrumentSpecs';
import {
  Settings,
  ArrowUpDown,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  RefreshCw,
  Pencil,
  X,
} from 'lucide-react';

export const AccountsView: React.FC = () => {
  const {
    activeAccount,
    setActiveTab,
    setSelectedInstrument,
    instruments,
    positions,
    pendingOrders,
    closedTrades,
    modifyPosition,
    closePosition,
    cancelPendingOrder,
    setIsDepositOpen,
    setIsWithdrawOpen,
    setIsTransferOpen,
    setIsAccountSettingsOpen,
    isDemoMode,
    toggleAccountMode,
    setIsAddDemoBalanceOpen,
    demoBalance,
    addNotification,
  } = useTrading();

  const [orderTab, setOrderTab] = useState<'open' | 'pending' | 'closed'>('open');
  const [showDetailedMetrics, setShowDetailedMetrics] = useState(false);
  const [editingPosId, setEditingPosId] = useState<string | null>(null);
  const [editSlInput, setEditSlInput] = useState<string>('');
  const [editTpInput, setEditTpInput] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const featuredSymbols = ['XAU/USD', 'BTC', 'USOIL', 'EUR/USD', 'AAPL'];
  const featuredInstruments = instruments.filter((i) => featuredSymbols.includes(i.symbol));

  const floatingProfit = positions.reduce((acc, p) => acc + p.pnl, 0);

  const getRate = (sym: string) => {
    const found = instruments.find((i) => i.symbol === sym);
    return found && found.price > 0 ? found.price : undefined;
  };
  const rates = {
    usdJpy: getRate('USD/JPY'),
    eurUsd: getRate('EUR/USD'),
    gbpUsd: getRate('GBP/USD'),
    usdCad: getRate('USD/CAD'),
    usdChf: getRate('USD/CHF'),
    audUsd: getRate('AUD/USD'),
    nzdUsd: getRate('NZD/USD'),
  };

  const getRealizedPnL = (trade: any): number => {
    // 1. Authoritative saved database realized P/L
    if (typeof trade.pnl === 'number' && !isNaN(trade.pnl)) {
      return trade.pnl;
    }
    if (typeof trade.netPnl === 'number' && !isNaN(trade.netPnl)) {
      return trade.netPnl;
    }
    if (typeof trade.realizedPnL === 'number' && !isNaN(trade.realizedPnL)) {
      return trade.realizedPnL;
    }

    // 2. Parsed numeric strings if persisted as string
    if (trade.pnl !== undefined && trade.pnl !== null && !isNaN(Number(trade.pnl))) {
      return Number(trade.pnl);
    }
    if (trade.netPnl !== undefined && trade.netPnl !== null && !isNaN(Number(trade.netPnl))) {
      return Number(trade.netPnl);
    }
    if (trade.realizedPnL !== undefined && trade.realizedPnL !== null && !isNaN(Number(trade.realizedPnL))) {
      return Number(trade.realizedPnL);
    }

    // 3. Fallback only if database record is missing explicit pnl: calculate from immutable entry and exit prices
    if (trade.openPrice && trade.closePrice && Number(trade.openPrice) !== Number(trade.closePrice)) {
      const spec = getInstrumentSpec(trade.symbol);
      return calculatePositionPnL(
        trade.type,
        Number(trade.openPrice),
        Number(trade.closePrice),
        Number(trade.volume) || 1,
        spec,
        rates
      );
    }

    return 0;
  };

  return (
    <div className="space-y-6 pb-20 select-none">
      {/* Account Card */}
      <div className="bg-white rounded-2xl p-5 border border-[#E0E0E0] shadow-xs">
        {/* Top Account Info Row */}
        <div className="flex items-center justify-between">
          <div className="text-sm font-bold text-[#222222]">
            {activeAccount.type} #{activeAccount.accountNumber}
          </div>
          <button
            onClick={() => setIsAccountSettingsOpen(true)}
            className="p-1 text-slate-500 hover:text-black hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
            title="Account Settings"
          >
            <Settings size={18} />
          </button>
        </div>

        {/* Badges Row */}
        <div className="flex items-center gap-2 mt-2">
          <span className="bg-[#F8F9FA] border border-[#E0E0E0] text-slate-700 text-xs font-semibold px-2.5 py-0.5 rounded-md">
            {activeAccount.category}
          </span>
          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-md border ${
            isDemoMode
              ? 'bg-amber-50 text-amber-800 border-amber-300'
              : 'bg-[#F8F9FA] border-[#E0E0E0] text-slate-700'
          }`}>
            {isDemoMode ? 'Demo:' : 'Live'}
          </span>
        </div>

        {/* Switch to Real button in Demo Mode */}
        {isDemoMode && (
          <div className="mt-3">
            <button
              type="button"
              onClick={toggleAccountMode}
              className="w-full py-2 px-3 bg-[#F8F9FA] hover:bg-slate-100 text-[#222222] border border-[#E0E0E0] font-bold text-xs rounded-xl transition-all active:scale-[0.99] cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
            >
              <RefreshCw size={14} />
              <span>Switch to Real</span>
            </button>
          </div>
        )}

        {/* Big Balance & Live Equity */}
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                {positions.length > 0 ? 'Live Equity' : 'Account Balance'}
              </span>
              <div className="text-3xl font-extrabold text-[#222222] tabular-nums tracking-tight">
                {activeAccount.equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {activeAccount.currency}
              </div>
            </div>
            {positions.length > 0 && (
              <div className="text-right">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Balance</span>
                <span className="text-xs font-bold text-slate-700 tabular-nums">
                  ${activeAccount.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 mt-1.5 flex-wrap">
            {positions.length > 0 ? (
              <div className={`text-xs font-bold flex items-center gap-1.5 ${floatingProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                <span className="font-semibold text-slate-600">Floating P/L:</span>
                <span className="tabular-nums font-mono px-2 py-0.5 rounded-md bg-[#F8F9FA] border border-[#E0E0E0]">
                  {floatingProfit >= 0 ? '+' : ''}${floatingProfit.toFixed(2)} USD
                </span>
              </div>
            ) : (
              <div className="text-xs text-slate-400 font-medium">No floating trades active</div>
            )}
          </div>
        </div>

        {/* Detailed Metrics Collapsible */}
        <div className="mt-3">
          <button
            onClick={() => setShowDetailedMetrics(!showDetailedMetrics)}
            className="text-[11px] font-semibold text-slate-600 hover:text-black flex items-center gap-1 cursor-pointer"
          >
            <span>{showDetailedMetrics ? 'Hide margin & equity' : 'Show margin & equity'}</span>
            <ChevronRight size={13} className={`transform transition-transform ${showDetailedMetrics ? 'rotate-90' : ''}`} />
          </button>

          {showDetailedMetrics && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 pt-2 border-t border-[#E0E0E0] text-xs">
              <div>
                <span className="text-slate-500 block text-[10px]">Equity</span>
                <span className="font-bold text-[#222222] tabular-nums">${activeAccount.equity.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Free Margin</span>
                <span className="font-bold text-[#222222] tabular-nums">${activeAccount.freeMargin.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Used Margin</span>
                <span className="font-bold text-[#222222] tabular-nums">${activeAccount.margin.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Margin Level</span>
                <span className="font-bold text-[#222222] tabular-nums">{activeAccount.marginLevel > 0 ? `${activeAccount.marginLevel}%` : '—'}</span>
              </div>
            </div>
          )}
        </div>

        {/* 4 Action Buttons */}
        <div className="grid grid-cols-4 gap-3 mt-6 pt-1">
          {/* Trade Button (Burgundy Accent) */}
          <button
            onClick={() => setActiveTab('trade')}
            className="flex flex-col items-center group focus:outline-none cursor-pointer"
          >
            <div className="w-13 h-13 rounded-full bg-[#A81932] group-hover:bg-[#8F152A] text-white flex items-center justify-center transition-transform group-active:scale-95 shadow-xs">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="8" y1="4" x2="8" y2="20" />
                <rect x="5" y="8" width="6" height="8" rx="1" fill="#FFFFFF" stroke="#FFFFFF" />
                <line x1="16" y1="4" x2="16" y2="20" />
                <rect x="13" y="10" width="6" height="6" rx="1" fill="#FFFFFF" stroke="#FFFFFF" />
              </svg>
            </div>
            <span className="text-xs font-bold text-[#222222] mt-2">Trade</span>
          </button>

          {/* Deposit Button */}
          <button
            onClick={() => (isDemoMode ? setIsAddDemoBalanceOpen(true) : setIsDepositOpen(true))}
            className="flex flex-col items-center group focus:outline-none cursor-pointer"
            title={isDemoMode ? 'Add virtual funds to practice account' : 'Deposit crypto funds'}
          >
            <div className={`w-13 h-13 rounded-full border group-hover:bg-slate-100 text-[#222222] flex items-center justify-center transition-transform group-active:scale-95 shadow-2xs ${
              isDemoMode ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-[#F8F9FA] border-[#E0E0E0]'
            }`}>
              {isDemoMode ? (
                <Plus size={22} />
              ) : (
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v8" />
                  <path d="m8 12 4 4 4-4" />
                </svg>
              )}
            </div>
            <span className="text-xs font-semibold text-slate-800 mt-2">{isDemoMode ? 'Add Funds' : 'Deposit'}</span>
          </button>

          {/* Withdraw Button (Crisp Gray) */}
          <button
            onClick={() => setIsWithdrawOpen(true)}
            className="flex flex-col items-center group focus:outline-none cursor-pointer"
          >
            <div className="w-13 h-13 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] group-hover:bg-slate-100 text-[#222222] flex items-center justify-center transition-transform group-active:scale-95 shadow-2xs">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M16 8H8" />
                <path d="M16 8v8" />
                <path d="m8 16 8-8" />
              </svg>
            </div>
            <span className="text-xs font-semibold text-slate-800 mt-2">Withdraw</span>
          </button>

          {/* Transfer Button (Crisp Gray) */}
          <button
            onClick={() => setIsTransferOpen(true)}
            className="flex flex-col items-center group focus:outline-none cursor-pointer"
          >
            <div className="w-13 h-13 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] group-hover:bg-slate-100 text-[#222222] flex items-center justify-center transition-transform group-active:scale-95 shadow-2xs">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 8h16M16 4l4 4-4 4" />
                <path d="M20 16H4M8 12l-4 4 4 4" />
              </svg>
            </div>
            <span className="text-xs font-semibold text-slate-800 mt-2">Transfer</span>
          </button>
        </div>
      </div>

      {/* Tabs Row: Open / Pending / Closed */}
      <div>
        <div className="flex items-center justify-between border-b border-[#E0E0E0] px-1">
          <div className="flex items-center gap-6">
            <button
              onClick={() => setOrderTab('open')}
              className={`pb-2.5 text-sm font-bold relative transition-colors cursor-pointer ${
                orderTab === 'open' ? 'text-[#A81932]' : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              Open {positions.length > 0 && `(${positions.length})`}
              {orderTab === 'open' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A81932] rounded-full" />
              )}
            </button>

            <button
              onClick={() => setOrderTab('pending')}
              className={`pb-2.5 text-sm font-bold relative transition-colors cursor-pointer ${
                orderTab === 'pending' ? 'text-[#A81932]' : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              Pending {pendingOrders.length > 0 && `(${pendingOrders.length})`}
              {orderTab === 'pending' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A81932] rounded-full" />
              )}
            </button>

            <button
              onClick={() => setOrderTab('closed')}
              className={`pb-2.5 text-sm font-bold relative transition-colors cursor-pointer ${
                orderTab === 'closed' ? 'text-[#A81932]' : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              Closed
              {orderTab === 'closed' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A81932] rounded-full" />
              )}
            </button>
          </div>

          <button className="text-slate-500 hover:text-black p-1 transition-colors cursor-pointer">
            <ArrowUpDown size={17} />
          </button>
        </div>

        {/* Tab Contents */}
        <div className="mt-4">
          {/* TAB 1: OPEN TRADES */}
          {orderTab === 'open' && (
            <div>
              {positions.length === 0 ? (
                <div className="space-y-4">
                  <div className="text-sm font-semibold text-slate-700">
                    No active open trades running. Find your next trade:
                  </div>

                  {/* Horizontal Instrument Cards */}
                  <div className="grid grid-cols-3 gap-3 overflow-x-auto no-scrollbar pb-1">
                    {featuredInstruments.slice(0, 3).map((inst) => {
                      const isUp = inst.change24h >= 0;
                      return (
                        <div
                          key={inst.symbol}
                          onClick={() => {
                            setSelectedInstrument(inst);
                            setActiveTab('trade');
                          }}
                          className="bg-white rounded-xl p-3 border border-[#E0E0E0] flex flex-col items-center justify-between min-w-[100px] cursor-pointer hover:border-[#A81932] transition-all shadow-2xs hover:shadow-xs"
                        >
                          <span className="text-xs font-bold text-[#222222]">{inst.symbol}</span>
                          <div className="my-2.5">
                            <InstrumentIcon symbol={inst.symbol} size={20} className="w-8 h-8" />
                          </div>
                          <div className="text-center w-full">
                            <div className="text-xs font-semibold text-[#222222] tabular-nums truncate">
                              {inst.price <= 0 || inst.isUnavailable ? '—' : inst.price.toFixed(inst.digits)}
                            </div>
                            <div
                              className={`text-[11px] font-bold flex items-center justify-center gap-0.5 mt-0.5 ${
                                inst.price <= 0 || inst.isUnavailable ? 'text-slate-400' : isUp ? 'text-[#2563EB]' : 'text-[#A81932]'
                              }`}
                            >
                              {inst.price <= 0 || inst.isUnavailable ? (
                                <span>Delayed</span>
                              ) : (
                                <>
                                  <span>{isUp ? '↑' : '↓'}</span>
                                  <span>{Math.abs(inst.change24h)}%</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Active Open Positions list */
                <div className="space-y-3">
                  {positions.map((pos) => {
                    const isProfit = pos.pnl >= 0;
                    const isEditing = editingPosId === pos.id;
                    return (
                      <div
                        key={pos.id}
                        className="bg-white rounded-xl p-4 border border-[#E0E0E0] shadow-2xs hover:border-slate-300 transition-all space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <InstrumentIcon symbol={pos.symbol} size={20} className="w-9 h-9" />
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-sm text-[#222222]">{pos.symbol}</span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                    pos.type === 'BUY' ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-800'
                                  }`}
                                >
                                  {pos.type} {pos.volume.toFixed(2)}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                                Opened: {pos.openTime} · #{pos.id.slice(-6)}
                              </div>
                            </div>
                          </div>

                          <div className="text-right">
                            <div
                              className={`text-base font-extrabold font-mono tabular-nums ${
                                isProfit ? 'text-emerald-600' : 'text-[#A81932]'
                              }`}
                            >
                              {isProfit ? '+' : ''}${pos.pnl.toFixed(2)} USD
                            </div>
                            <div className="text-[10px] text-slate-400 font-medium">
                              Margin: ${pos.margin?.toFixed(2) || '0.00'}
                            </div>
                          </div>
                        </div>

                        {/* Price Details Bar */}
                        <div className="pt-2 border-t border-[#F0F0F0] flex items-center justify-between gap-2 text-xs flex-wrap">
                          <div className="flex items-center gap-3 text-[11px] text-slate-600 font-mono flex-wrap">
                            <div>
                              <span className="text-slate-400 mr-1">Entry:</span>
                              <span className="font-semibold text-[#222222]">{pos.openPrice}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 mr-1">Current:</span>
                              <span className="font-semibold text-[#222222]">{pos.currentPrice}</span>
                            </div>
                            {(pos.sl !== undefined || pos.tp !== undefined) && (
                              <div className="flex items-center gap-2 text-[10px]">
                                {pos.sl !== undefined && <span className="text-red-600 font-semibold">SL: {pos.sl}</span>}
                                {pos.tp !== undefined && <span className="text-emerald-600 font-semibold">TP: {pos.tp}</span>}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                if (isEditing) {
                                  setEditingPosId(null);
                                } else {
                                  setEditingPosId(pos.id);
                                  setEditSlInput(pos.sl !== undefined ? String(pos.sl) : '');
                                  setEditTpInput(pos.tp !== undefined ? String(pos.tp) : '');
                                }
                              }}
                              className="px-2.5 py-1 bg-[#F8F9FA] border border-[#E0E0E0] hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                              title="Edit SL / TP"
                            >
                              <Pencil size={11} />
                              <span>SL/TP</span>
                            </button>
                            <button
                              onClick={() => closePosition(pos.id)}
                              className="px-3 py-1 bg-slate-100 hover:bg-[#A81932] hover:text-white text-[#222222] text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-2xs"
                            >
                              Close
                            </button>
                          </div>
                        </div>

                        {/* Inline SL/TP Modification Row */}
                        {isEditing && (
                          <div className="pt-2.5 border-t border-[#F0F0F0] flex flex-wrap items-center gap-2 bg-[#F8F9FA] p-2.5 rounded-xl">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-bold text-slate-600">SL:</span>
                              <input
                                type="number"
                                step="any"
                                placeholder="None"
                                value={editSlInput}
                                onChange={(e) => setEditSlInput(e.target.value)}
                                className="w-24 px-2 py-1 text-xs font-mono bg-white border border-[#E0E0E0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#A81932]"
                              />
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-bold text-slate-600">TP:</span>
                              <input
                                type="number"
                                step="any"
                                placeholder="None"
                                value={editTpInput}
                                onChange={(e) => setEditTpInput(e.target.value)}
                                className="w-24 px-2 py-1 text-xs font-mono bg-white border border-[#E0E0E0] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#A81932]"
                              />
                            </div>
                            <div className="flex items-center gap-1.5 ml-auto">
                              <button
                                disabled={isSavingEdit}
                                onClick={async () => {
                                  setIsSavingEdit(true);
                                  const slVal = editSlInput.trim() === '' ? null : parseFloat(editSlInput);
                                  const tpVal = editTpInput.trim() === '' ? null : parseFloat(editTpInput);
                                  const res = await modifyPosition(pos.id, {
                                    sl: slVal !== null && !isNaN(slVal) ? slVal : null,
                                    tp: tpVal !== null && !isNaN(tpVal) ? tpVal : null,
                                  });
                                  setIsSavingEdit(false);
                                  if (res.success) {
                                    setEditingPosId(null);
                                  } else {
                                    addNotification('Update Failed', res.message, 'trade');
                                  }
                                }}
                                className="px-3 py-1 bg-[#A81932] hover:bg-[#8F152A] text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                              >
                                {isSavingEdit ? 'Saving...' : 'Save'}
                              </button>
                              <button
                                onClick={() => setEditingPosId(null)}
                                className="p-1 text-slate-500 hover:text-black cursor-pointer"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PENDING ORDERS */}
          {orderTab === 'pending' && (
            <div>
              {pendingOrders.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 border border-[#E0E0E0] text-center shadow-2xs">
                  <div className="text-sm font-semibold text-slate-500">No Pending Orders</div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="p-3 bg-white rounded-xl border border-[#E0E0E0] flex items-center justify-between text-xs shadow-2xs">
                    <span className="text-slate-600 font-semibold">
                      Pending Limit & Stop Orders ({pendingOrders.length})
                    </span>
                    <span className="text-[11px] text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      Auto-Executes on Market Trigger
                    </span>
                  </div>

                  {pendingOrders.map((ord) => {
                    const inst = instruments.find(
                      (i) => i.symbol === ord.symbol || i.symbol?.replace('/', '') === ord.symbol?.replace('/', '')
                    );
                    const currentMarketPrice = inst ? inst.price : ord.currentPrice;
                    const priceDiff = Math.abs(currentMarketPrice - ord.orderPrice);
                    const diffPct = ord.orderPrice > 0 ? ((priceDiff / ord.orderPrice) * 100).toFixed(2) : '0';

                    const typeColors: Record<string, string> = {
                      BUY_LIMIT: 'bg-blue-50 text-blue-700 border-blue-200',
                      BUY_STOP: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                      SELL_LIMIT: 'bg-amber-50 text-amber-700 border-amber-200',
                      SELL_STOP: 'bg-rose-50 text-rose-700 border-rose-200',
                    };

                    return (
                      <div
                        key={ord.id}
                        className="bg-white rounded-xl p-4 border border-[#E0E0E0] shadow-2xs hover:border-slate-300 transition-all space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <InstrumentIcon symbol={ord.symbol} size={20} className="w-9 h-9" />
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-sm text-[#222222]">{ord.symbol}</span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                    typeColors[ord.type] || 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {ord.type.replace('_', ' ')} · {ord.volume.toFixed(2)} lots
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                                Placed: {ord.createdAt ? new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today'}
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => cancelPendingOrder(ord.id)}
                            className="px-3 py-1 bg-rose-50 hover:bg-rose-100 text-[#A81932] border border-rose-200 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>

                        {/* Order Trigger Level Bar */}
                        <div className="pt-2 border-t border-[#F0F0F0] flex items-center justify-between text-xs">
                          <div className="flex items-center gap-3 font-mono text-[11px]">
                            <div>
                              <span className="text-slate-400 mr-1">Target:</span>
                              <span className="font-bold text-[#222222]">{ord.orderPrice}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 mr-1">Market:</span>
                              <span className="font-semibold text-slate-700">{currentMarketPrice}</span>
                            </div>
                          </div>
                          <div className="text-[11px] font-semibold text-slate-500">
                            {diffPct}% away from trigger
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CLOSED TRADES HISTORY */}
          {orderTab === 'closed' && (
            <div className="space-y-3">
              {closedTrades.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 border border-[#E0E0E0] text-center space-y-2 shadow-2xs">
                  <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 size={22} />
                  </div>
                  <h4 className="text-sm font-bold text-[#222222]">No Closed Positions Yet</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Once trades are closed manually or automatically via Stop Loss / Take Profit, your permanent realized profit/loss and performance history will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {closedTrades.map((trade) => {
                    const tradePnL = getRealizedPnL(trade);
                    const isLoss = tradePnL < 0;
                    const isProfit = tradePnL > 0;
                    const timeStr = trade.closeTime || (trade.closedAt ? new Date(trade.closedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Closed');

                    const formattedPnL = isLoss
                      ? `-$${Math.abs(tradePnL).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`
                      : (isProfit ? `+$${tradePnL.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD` : `$0.00 USD`);

                    return (
                      <div
                        key={trade.id}
                        className="bg-white rounded-xl p-3.5 border border-[#E0E0E0] flex items-center justify-between shadow-2xs hover:border-slate-300 transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <InstrumentIcon symbol={trade.symbol} size={20} className="w-8 h-8" />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-xs text-[#222222]">{trade.symbol}</span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                                  trade.type === 'BUY' ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-700'
                                }`}
                              >
                                {trade.type} {trade.volume?.toFixed(2) || '0.10'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                              {trade.openPrice} → {trade.closePrice} · {timeStr}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isLoss ? (
                            <TrendingDown size={16} className="text-[#A81932] shrink-0" />
                          ) : isProfit ? (
                            <TrendingUp size={16} className="text-emerald-500 shrink-0" />
                          ) : (
                            <span className="w-4 h-4" />
                          )}
                          <div
                            className={`text-sm font-extrabold font-mono tabular-nums text-right ${
                              isLoss ? 'text-[#A81932]' : isProfit ? 'text-emerald-600' : 'text-slate-600'
                            }`}
                          >
                            {formattedPnL}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
