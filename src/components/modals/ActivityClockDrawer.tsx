import React from 'react';
import { useTrading } from '../../context/TradingContext';
import {
  X,
  Clock,
} from 'lucide-react';

export const ActivityClockDrawer: React.FC = () => {
  const { isActivityOpen, setIsActivityOpen, closedTrades, positions, transactions } = useTrading();

  if (!isActivityOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/50 backdrop-blur-xs select-none animate-fadeIn">
      <div className="bg-white w-full max-w-sm h-full shadow-2xl flex flex-col border-l border-[#E0E0E0]">
        {/* Header */}
        <div className="p-4 border-b border-[#E0E0E0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-[#A81932]" />
            <h3 className="font-bold text-sm text-[#222222]">Trading Activity Timeline</h3>
          </div>
          <button
            onClick={() => setIsActivityOpen(false)}
            className="p-1 rounded-full hover:bg-slate-100 text-slate-400 hover:text-black cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Active Positions */}
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Active Positions ({positions.length})
            </div>
            {positions.length === 0 ? (
              <div className="text-xs text-slate-400 italic">No active positions running</div>
            ) : (
              <div className="space-y-2">
                {positions.map((p) => (
                  <div key={p.id} className="p-3 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl text-xs flex justify-between items-center">
                    <div>
                      <div className="font-bold text-[#222222]">{p.symbol} · {p.type} {p.volume} lot(s)</div>
                      <div className="text-[10px] text-slate-500">Opened @ {p.openPrice} ({p.openTime})</div>
                    </div>
                    <div className={`font-bold tabular-nums ${p.pnl >= 0 ? 'text-emerald-600' : 'text-[#A81932]'}`}>
                      {p.pnl >= 0 ? '+' : ''}${p.pnl.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Closed Trades */}
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Recent Closed Orders
            </div>
            <div className="space-y-2">
              {closedTrades.map((t) => (
                <div key={t.id} className="p-3 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl text-xs flex justify-between items-center">
                  <div>
                    <div className="font-bold text-[#222222]">{t.symbol} · {t.type} {t.volume} lot(s)</div>
                    <div className="text-[10px] text-slate-400">{t.openTime} → {t.closeTime}</div>
                  </div>
                  <div className={`font-bold tabular-nums ${t.pnl < 0 ? 'text-[#A81932]' : t.pnl > 0 ? 'text-emerald-600' : 'text-slate-600'}`}>
                    {t.pnl < 0 ? `-$${Math.abs(t.pnl).toFixed(2)} USD` : (t.pnl > 0 ? `+$${t.pnl.toFixed(2)} USD` : '$0.00 USD')}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Transactions */}
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Wallet History
            </div>
            <div className="space-y-2">
              {transactions.map((txn) => (
                <div key={txn.id} className="p-3 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl text-xs flex justify-between items-center">
                  <div>
                    <div className="font-bold text-[#222222] capitalize">{txn.type}: {txn.method}</div>
                    <div className="text-[10px] text-slate-400">{txn.timestamp}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#222222] tabular-nums">
                      ${txn.amount.toLocaleString()} USD
                    </div>
                    <div className="text-[10px] text-emerald-600 font-semibold">{txn.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
