import React, { useState, useMemo } from 'react';
import { useTrading } from '../../context/TradingContext';
import {
  Info,
  Calendar,
  ChevronDown,
  AlertTriangle,
} from 'lucide-react';

export const PerformanceView: React.FC = () => {
  const {
    activeAccount,
    accounts,
    setActiveAccountId,
    setActiveTab,
    closedTrades,
  } = useTrading();

  const [dateRange, setDateRange] = useState<'7d' | '30d' | 'month' | 'custom'>('7d');
  const [showAccountDropdown, setShowAccountDropdown] = useState(false);
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [forceEmptyState, setForceEmptyState] = useState(false);

  // Derive metrics from closedTrades
  const hasTrades = closedTrades.length > 0 && !forceEmptyState;

  const totalPnL = useMemo(() => {
    return closedTrades.reduce((acc, t) => {
      const val = typeof t.pnl === 'number' && !isNaN(t.pnl) ? t.pnl : (Number(t.pnl) || 0);
      return acc + val;
    }, 0);
  }, [closedTrades]);

  const winningTrades = closedTrades.filter((t) => (typeof t.pnl === 'number' ? t.pnl : Number(t.pnl)) > 0);
  const winRate = closedTrades.length > 0 ? ((winningTrades.length / closedTrades.length) * 100).toFixed(1) : '0.0';
  const totalVolume = closedTrades.reduce((acc, t) => acc + (Number(t.volume) || 0), 0).toFixed(2);
  const bestTrade = closedTrades.length > 0 ? Math.max(...closedTrades.map((t) => (typeof t.pnl === 'number' ? t.pnl : Number(t.pnl) || 0))).toFixed(2) : '0.00';

  return (
    <div className="space-y-5 pb-20 select-none">
      {/* UTC Disclaimer */}
      <div className="flex items-start gap-2 text-xs text-slate-600 bg-[#F8F9FA] p-3 rounded-xl border border-[#E0E0E0]">
        <Info size={16} className="text-[#A81932] shrink-0 mt-0.5" />
        <span>All times on this page use UTC (GMT+0) and may differ from your local time</span>
      </div>

      {/* Filter Row: "All real accounts v" | "[calendar] Last 7 days" */}
      <div className="flex items-center gap-2.5 flex-wrap">
        {/* Account Selector Pill */}
        <div className="relative">
          <button
            onClick={() => setShowAccountDropdown(!showAccountDropdown)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F8F9FA] border border-[#E0E0E0] hover:bg-slate-100 text-[#222222] text-xs font-semibold rounded-full transition-colors cursor-pointer"
          >
            <span>{activeAccount.type} #{activeAccount.accountNumber}</span>
            <ChevronDown size={14} className="text-slate-500" />
          </button>

          {showAccountDropdown && (
            <div className="absolute left-0 mt-1.5 w-56 bg-white border border-[#E0E0E0] rounded-xl shadow-lg p-1.5 z-40">
              {accounts.map((acc) => (
                <button
                  key={acc.id}
                  onClick={() => {
                    setActiveAccountId(acc.id);
                    setShowAccountDropdown(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-[#222222] hover:bg-slate-50 rounded-lg flex items-center justify-between cursor-pointer"
                >
                  <span className="font-semibold">{acc.type} #{acc.accountNumber}</span>
                  <span className="text-[10px] text-slate-400">{acc.platform}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Date Range Selector Pill */}
        <div className="relative">
          <button
            onClick={() => setShowDateDropdown(!showDateDropdown)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F8F9FA] border border-[#E0E0E0] hover:bg-slate-100 text-[#222222] text-xs font-semibold rounded-full transition-colors cursor-pointer"
          >
            <Calendar size={13} className="text-slate-600" />
            <span>
              {dateRange === '7d' && 'Last 7 days'}
              {dateRange === '30d' && 'Last 30 days'}
              {dateRange === 'month' && 'This month'}
              {dateRange === 'custom' && 'Custom range'}
            </span>
            <ChevronDown size={14} className="text-slate-500" />
          </button>

          {showDateDropdown && (
            <div className="absolute left-0 mt-1.5 w-44 bg-white border border-[#E0E0E0] rounded-xl shadow-lg p-1.5 z-40">
              <button
                onClick={() => { setDateRange('7d'); setShowDateDropdown(false); }}
                className="w-full text-left px-3 py-2 text-xs text-[#222222] hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Last 7 days
              </button>
              <button
                onClick={() => { setDateRange('30d'); setShowDateDropdown(false); }}
                className="w-full text-left px-3 py-2 text-xs text-[#222222] hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Last 30 days
              </button>
              <button
                onClick={() => { setDateRange('month'); setShowDateDropdown(false); }}
                className="w-full text-left px-3 py-2 text-xs text-[#222222] hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                This month
              </button>
              <button
                onClick={() => { setDateRange('custom'); setShowDateDropdown(false); }}
                className="w-full text-left px-3 py-2 text-xs text-[#222222] hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Custom range
              </button>
            </div>
          )}
        </div>

        {/* View Toggle */}
        <button
          onClick={() => setForceEmptyState(!forceEmptyState)}
          className="ml-auto text-[11px] text-slate-500 hover:text-black underline cursor-pointer"
        >
          {forceEmptyState ? 'Show trading data' : 'View empty state'}
        </button>
      </div>

      {/* Main Content Area: Empty State vs Populated State */}
      {!hasTrades ? (
        /* EMPTY STATE */
        <div className="flex flex-col items-center justify-center min-h-[360px] text-center px-4 space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-[#A81932] mb-1">
            <AlertTriangle size={32} strokeWidth={1.8} />
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-bold text-[#222222]">
              No trading activity found
            </h3>
            <p className="text-xs text-slate-500 font-normal">
              Select different account or period.
            </p>
          </div>

          {/* Burgundy Action Button */}
          <button
            onClick={() => setActiveTab('trade')}
            className="w-48 py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-transform active:scale-95 cursor-pointer"
          >
            Trade
          </button>
        </div>
      ) : (
        /* POPULATED PERFORMANCE DASHBOARD */
        <div className="space-y-4">
          {/* Top Performance Highlights */}
          <div className="bg-white rounded-2xl p-5 border border-[#E0E0E0] shadow-xs">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Net Profit / Loss
            </span>
            <div className="flex items-baseline gap-2">
              <span
                className={`text-3xl font-extrabold tabular-nums tracking-tight ${
                  totalPnL >= 0 ? 'text-emerald-600' : 'text-[#A81932]'
                }`}
              >
                {totalPnL >= 0 ? '+' : ''}${totalPnL.toFixed(2)} USD
              </span>
              <span className="text-xs text-slate-400 font-medium">({closedTrades.length} trades)</span>
            </div>

            {/* Key stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-[#E0E0E0] text-xs">
              <div>
                <span className="text-slate-500 block text-[10px]">Win Rate</span>
                <span className="font-extrabold text-[#222222] tabular-nums text-sm">{winRate}%</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Total Volume</span>
                <span className="font-extrabold text-[#222222] tabular-nums text-sm">{totalVolume} Lots</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Best Trade</span>
                <span className="font-extrabold text-emerald-600 tabular-nums text-sm">+${bestTrade}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Max Drawdown</span>
                <span className="font-extrabold text-[#222222] tabular-nums text-sm">2.4%</span>
              </div>
            </div>
          </div>

          {/* Equity Curve SVG Chart */}
          <div className="bg-white rounded-2xl p-5 border border-[#E0E0E0] shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold text-[#222222] uppercase tracking-wider">
                Cumulative Profit / Equity Curve
              </h4>
              <span className="text-[11px] font-bold text-emerald-600">+13.9% Growth</span>
            </div>

            <div className="h-44 w-full bg-[#FAFAFA] rounded-xl p-2 relative overflow-hidden flex items-end border border-[#E0E0E0]">
              <svg className="w-full h-full" viewBox="0 0 400 130" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A81932" stopOpacity="0.15" />
                    <stop offset="100%" stopColor="#A81932" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 10 110 L 60 98 L 120 102 L 180 80 L 240 65 L 300 72 L 350 40 L 390 25 L 390 130 L 10 130 Z"
                  fill="url(#equityGrad)"
                />
                <polyline
                  fill="none"
                  stroke="#A81932"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points="10,110 60,98 120,102 180,80 240,65 300,72 350,40 390,25"
                />
              </svg>
            </div>
          </div>

          {/* Trade History Ledger */}
          <div className="bg-white rounded-2xl p-5 border border-[#E0E0E0] shadow-xs">
            <h4 className="text-xs font-bold text-[#222222] uppercase tracking-wider mb-3">
              Completed Orders
            </h4>
            <div className="space-y-2">
              {closedTrades.map((t) => (
                <div key={t.id} className="flex items-center justify-between p-3 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl text-xs">
                  <div>
                    <div className="font-bold text-[#222222]">{t.symbol} · {t.type} {t.volume.toFixed(2)} Lots</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Entry: {t.openPrice} → Exit: {t.closePrice} · {t.closeTime}
                    </div>
                  </div>
                  <div className={`font-extrabold tabular-nums ${t.pnl < 0 ? 'text-[#A81932]' : t.pnl > 0 ? 'text-emerald-600' : 'text-slate-600'}`}>
                    {t.pnl < 0 ? `-$${Math.abs(t.pnl).toFixed(2)} USD` : (t.pnl > 0 ? `+$${t.pnl.toFixed(2)} USD` : '$0.00 USD')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
