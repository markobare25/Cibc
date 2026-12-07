import React, { useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import { X, Sparkles, Plus, RefreshCw, CheckCircle2, ShieldCheck } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const AddDemoBalanceModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { demoBalance, addDemoBalance, resetDemoBalance, isDemoMode } = useTrading();
  const [customAmount, setCustomAmount] = useState<string>('10000');
  const [mode, setMode] = useState<'add' | 'set'>('add');
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isOpen) return null;

  const quickPills = [1000, 5000, 10000, 25000, 50000];

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(customAmount);
    if (isNaN(parsed) || parsed <= 0) return;

    if (mode === 'add') {
      addDemoBalance(parsed);
    } else {
      resetDemoBalance('demo-acc-1', parsed);
    }

    setIsSuccess(true);
    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn">
      <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-[#E0E0E0] space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
              <Sparkles size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[#222222]">Add Demo Balance</h3>
                <span className="bg-amber-100 text-amber-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Practice
                </span>
              </div>
              <p className="text-[11px] text-slate-500">Add custom virtual funds to your practice account</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-slate-100 text-slate-400 hover:text-black cursor-pointer transition-colors"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Current Balance Display */}
        <div className="bg-[#F8F9FA] p-3.5 rounded-2xl border border-[#E0E0E0] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
              Current Demo Balance
            </span>
            <span className="text-xl font-extrabold text-[#222222] tabular-nums">
              ${demoBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
            </span>
          </div>
          <div className="flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
            <span>Risk-Free</span>
          </div>
        </div>

        {/* Quick Amount Pills */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 block">Quick Top-Up Options</label>
          <div className="grid grid-cols-5 gap-1.5">
            {quickPills.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setCustomAmount(val.toString())}
                className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  customAmount === val.toString()
                    ? 'bg-[#A81932] text-white border-[#A81932] shadow-xs'
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-[#E0E0E0]'
                }`}
              >
                +${val >= 1000 ? `${val / 1000}k` : val}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Input */}
        <form onSubmit={handleApply} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">Custom Amount (USD)</label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">$</span>
              <input
                type="number"
                min="1"
                step="any"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                placeholder="Enter amount..."
                className="w-full pl-8 pr-4 py-2.5 bg-white border border-[#E0E0E0] rounded-xl font-bold text-sm text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
                required
              />
            </div>
          </div>

          {/* Action Choice Tabs: Add vs Set Exact */}
          <div className="grid grid-cols-2 gap-2 bg-[#F8F9FA] p-1 rounded-xl border border-[#E0E0E0]">
            <button
              type="button"
              onClick={() => setMode('add')}
              className={`py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                mode === 'add'
                  ? 'bg-white text-[#222222] shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Plus size={13} />
              <span>Add to Balance</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('set')}
              className={`py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                mode === 'set'
                  ? 'bg-white text-[#222222] shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <RefreshCw size={12} />
              <span>Reset to Amount</span>
            </button>
          </div>

          {/* Practice Note */}
          <div className="p-3 bg-amber-50/60 border border-amber-200/70 rounded-xl text-[11px] text-amber-900 leading-relaxed flex items-start gap-2">
            <ShieldCheck size={15} className="text-amber-700 shrink-0 mt-0.5" />
            <span>
              Demo funds allow you to test strategies across live markets without financial risk. Real withdrawals, crypto deposits, and swaps remain disabled on Demo mode.
            </span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSuccess}
            className={`w-full py-3.5 rounded-xl font-bold text-xs shadow-xs transition-transform active:scale-98 flex items-center justify-center gap-2 cursor-pointer ${
              isSuccess
                ? 'bg-emerald-600 text-white'
                : 'bg-[#A81932] hover:bg-[#8F152A] text-white'
            }`}
          >
            {isSuccess ? (
              <>
                <CheckCircle2 size={16} />
                <span>Demo Funds Added!</span>
              </>
            ) : (
              <>
                <Plus size={16} />
                <span>{mode === 'add' ? `Add $${parseFloat(customAmount || '0').toLocaleString()} to Demo` : `Set Demo Balance to $${parseFloat(customAmount || '0').toLocaleString()}`}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
