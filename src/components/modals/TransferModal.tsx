import React, { useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import {
  X,
  ArrowRight,
  ArrowLeftRight,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export const TransferModal: React.FC = () => {
  const {
    isTransferOpen,
    setIsTransferOpen,
    activeAccount,
    fundingWalletBalance,
    investmentWalletBalance,
    transferFunds,
    isDemoMode,
    toggleAccountMode,
  } = useTrading();

  const [fromSource, setFromSource] = useState<'trading' | 'funding' | 'investment'>('trading');
  const [toSource, setToSource] = useState<'trading' | 'funding' | 'investment'>('funding');
  const [amount, setAmount] = useState<number>(200);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isTransferOpen) return null;

  const getSourceBalance = (source: 'trading' | 'funding' | 'investment') => {
    if (source === 'trading') return activeAccount.freeMargin;
    if (source === 'funding') return fundingWalletBalance;
    return investmentWalletBalance;
  };

  const getSourceName = (source: 'trading' | 'funding' | 'investment') => {
    if (source === 'trading') return `Trading Account #${activeAccount.accountNumber}`;
    if (source === 'funding') return 'Funding Wallet';
    return 'Investment Wallet (Copy Trading)';
  };

  const handleSwap = () => {
    const temp = fromSource;
    setFromSource(toSource);
    setToSource(temp);
  };

  const handleTransfer = () => {
    if (amount <= 0) {
      setErrorMsg('Please enter a valid amount');
      return;
    }
    const max = getSourceBalance(fromSource);
    if (amount > max) {
      setErrorMsg(`Amount exceeds available balance ($${max.toLocaleString()} USD)`);
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      const res = transferFunds(fromSource, toSource, amount);
      setIsProcessing(false);
      if (res.success) {
        setIsSuccess(true);
      } else {
        setErrorMsg(res.message);
      }
    }, 800);
  };

  const handleClose = () => {
    setIsTransferOpen(false);
    setIsSuccess(false);
    setErrorMsg('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn">
      <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-[#E0E0E0] space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-[#E0E0E0]">
          <div>
            <h3 className="text-lg font-bold text-[#222222]">Internal Transfer</h3>
            <p className="text-xs text-slate-500">Instant transfer between your CIBCMARKETS wallets</p>
          </div>
          <button onClick={handleClose} className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-black cursor-pointer">
            <X size={18} />
          </button>
        </div>

        {isDemoMode ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 mx-auto">
              <AlertCircle size={32} />
            </div>
            <div>
              <h4 className="text-base font-bold text-[#222222]">Transfers Disabled on Demo</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Internal wallet transfers and currency swaps are disabled on practice demo accounts. Switch to your live account to manage live wallet balances.
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  toggleAccountMode();
                  setIsTransferOpen(false);
                }}
                className="w-full py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Switch to Real Account
              </button>
            </div>
          </div>
        ) : isSuccess ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 size={36} />
            </div>
            <div>
              <h4 className="text-base font-bold text-[#222222]">Transfer Completed</h4>
              <p className="text-xs text-slate-500 mt-1">
                Successfully transferred ${amount.toLocaleString()} USD from {getSourceName(fromSource)} to {getSourceName(toSource)}.
              </p>
            </div>
            <button
              onClick={handleClose}
              className="w-full py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {errorMsg && (
              <div className="p-3 bg-red-50 text-[#A81932] text-xs rounded-xl flex items-center gap-2 border border-red-200">
                <AlertCircle size={16} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* From Source */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-[#222222]">From</label>
                <span className="text-[11px] text-slate-400">
                  Available: ${getSourceBalance(fromSource).toLocaleString()} USD
                </span>
              </div>
              <select
                value={fromSource}
                onChange={(e) => setFromSource(e.target.value as any)}
                className="w-full px-3 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-xs font-semibold text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
              >
                <option value="trading">Trading Account #{activeAccount.accountNumber}</option>
                <option value="funding">Funding Wallet</option>
                <option value="investment">Investment Wallet</option>
              </select>
            </div>

            {/* Swap Button */}
            <div className="flex justify-center -my-2">
              <button
                type="button"
                onClick={handleSwap}
                className="w-8 h-8 rounded-full bg-[#F8F9FA] hover:bg-slate-100 flex items-center justify-center text-slate-600 shadow-2xs border border-[#E0E0E0] cursor-pointer"
              >
                <ArrowLeftRight size={14} className="rotate-90 text-[#A81932]" />
              </button>
            </div>

            {/* To Source */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-[#222222]">To</label>
                <span className="text-[11px] text-slate-400">
                  Available: ${getSourceBalance(toSource).toLocaleString()} USD
                </span>
              </div>
              <select
                value={toSource}
                onChange={(e) => setToSource(e.target.value as any)}
                className="w-full px-3 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-xs font-semibold text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
              >
                <option value="funding">Funding Wallet</option>
                <option value="trading">Trading Account #{activeAccount.accountNumber}</option>
                <option value="investment">Investment Wallet</option>
              </select>
            </div>

            {/* Amount */}
            <div>
              <label className="text-xs font-semibold text-[#222222] block mb-1">Transfer Amount (USD)</label>
              <div className="relative">
                <span className="absolute left-3.5 top-3 text-sm font-bold text-slate-400">$</span>
                <input
                  type="number"
                  min="1"
                  max={getSourceBalance(fromSource)}
                  value={amount}
                  onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                  className="w-full pl-8 pr-4 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-sm font-bold text-[#222222] focus:ring-2 focus:ring-[#A81932] focus:outline-none"
                />
              </div>
            </div>

            <button
              onClick={handleTransfer}
              disabled={isProcessing || amount <= 0}
              className="w-full py-3.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-transform active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isProcessing ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Confirm Transfer of ${amount.toLocaleString()} USD</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
