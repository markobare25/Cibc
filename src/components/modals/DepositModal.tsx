import React, { useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import {
  X,
  Copy,
  Check,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import {
  CRYPTO_PAYMENT_METHODS,
  CryptoPaymentMethod,
} from '../../data/cryptoPaymentMethods';

export const DepositModal: React.FC = () => {
  const {
    isDepositOpen,
    setIsDepositOpen,
    isDemoMode,
    setIsAddDemoBalanceOpen,
    toggleAccountMode,
  } = useTrading();

  // State: selected cryptocurrency. null displays the stacked selection menu
  const [selectedCrypto, setSelectedCrypto] = useState<CryptoPaymentMethod | null>(null);
  const [hasCopied, setHasCopied] = useState(false);

  if (!isDepositOpen) return null;

  const handleSelectCrypto = (crypto: CryptoPaymentMethod) => {
    setSelectedCrypto(crypto);
    setHasCopied(false);
  };

  const handleCopyAddress = () => {
    if (!selectedCrypto) return;
    navigator.clipboard?.writeText(selectedCrypto.address);
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 2500);
  };

  const handleClose = () => {
    setIsDepositOpen(false);
    setSelectedCrypto(null);
    setHasCopied(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-[#E0E0E0] space-y-4 max-h-[92vh] overflow-y-auto no-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header - Adapts based on whether a crypto option is currently selected */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0]">
          {selectedCrypto ? (
            <button
              type="button"
              onClick={() => setSelectedCrypto(null)}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#A81932] transition-colors cursor-pointer group py-1"
            >
              <ChevronLeft size={18} className="group-hover:-translate-x-0.5 transition-transform" />
              <span>Back to Payment Methods</span>
            </button>
          ) : (
            <div>
              <h3 className="text-xl font-bold text-[#222222] tracking-tight">Crypto Deposit</h3>
              <p className="text-xs text-slate-500 mt-0.5">Choose payment method to deposit funds</p>
            </div>
          )}

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-black transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Practice Demo Banner if in Demo mode */}
        {isDemoMode && (
          <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
              <AlertTriangle size={16} className="text-amber-700 shrink-0" />
              <span>Practice Demo Mode Active</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              Real crypto deposits are restricted on practice demo accounts. You can customize and top up virtual demo balance directly.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsDepositOpen(false);
                  setIsAddDemoBalanceOpen(true);
                }}
                className="px-3 py-1.5 bg-amber-200 hover:bg-amber-300 text-amber-950 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Add Demo Balance
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleAccountMode();
                }}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-amber-300 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Switch to Real Account
              </button>
            </div>
          </div>
        )}

        {/* VIEW 1: STACKED LIST SELECTION MENU */}
        {!selectedCrypto ? (
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Select Cryptocurrency
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                {CRYPTO_PAYMENT_METHODS.length} options
              </span>
            </div>

            {/* Stacked Vertical List */}
            <div className="space-y-2.5">
              {CRYPTO_PAYMENT_METHODS.map((crypto) => (
                <button
                  key={crypto.id}
                  type="button"
                  onClick={() => handleSelectCrypto(crypto)}
                  className="w-full p-3.5 bg-white hover:bg-slate-50/90 active:bg-slate-100 border border-[#E0E0E0] hover:border-slate-300 rounded-2xl flex items-center justify-between gap-3.5 transition-all text-left shadow-2xs group cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                      {crypto.renderLogo('w-7 h-7')}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#222222] group-hover:text-[#A81932] transition-colors truncate">
                        {crypto.title}
                      </div>
                      <div className="text-xs text-slate-500 font-medium truncate mt-0.5">
                        {crypto.networkSubtitle}
                      </div>
                    </div>
                  </div>

                  <div className="p-1 rounded-full text-slate-400 group-hover:text-[#A81932] group-hover:translate-x-0.5 transition-all shrink-0">
                    <ChevronRight size={19} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* VIEW 2: INTERACTIVE DEPOSIT ADDRESS & WARNING SCREEN */
          <div className="space-y-4 pt-1 animate-fadeIn">
            {/* Selected Currency Banner */}
            <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 shadow-2xs">
                  {selectedCrypto.renderLogo('w-6 h-6')}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#222222] truncate">
                    {selectedCrypto.title}
                  </div>
                  <div className="text-xs text-slate-500 font-medium truncate">
                    Network: {selectedCrypto.networkFullName}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCrypto(null)}
                className="text-xs font-bold text-[#A81932] hover:text-[#8F152A] px-2.5 py-1 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
              >
                Change
              </button>
            </div>

            {/* Dynamic Deposit Address Container */}
            <div className="p-4 bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Your {selectedCrypto.name} ({selectedCrypto.network}) Address
                </span>
                <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Active
                </span>
              </div>

              {/* Address Display Box with Inline Copy Action */}
              <div className="flex items-center gap-2.5 bg-white p-3.5 rounded-2xl border border-[#E0E0E0] shadow-2xs">
                <span className="font-mono text-xs sm:text-[13px] text-[#222222] break-all select-all flex-1 font-semibold leading-relaxed">
                  {selectedCrypto.address}
                </span>
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className="p-2 hover:bg-slate-100 active:scale-95 rounded-xl text-slate-600 transition-all shrink-0 cursor-pointer flex items-center gap-1.5 border border-transparent hover:border-slate-200"
                  title="Copy address"
                  aria-label="Copy deposit address"
                >
                  {hasCopied ? (
                    <>
                      <span className="text-xs text-emerald-600 font-bold hidden sm:inline">Copied!</span>
                      <Check size={18} className="text-emerald-600" />
                    </>
                  ) : (
                    <Copy size={18} className="text-slate-600 hover:text-black" />
                  )}
                </button>
              </div>

              {/* Network Transfer Instruction Warning Note */}
              <div className="flex items-start gap-2 pt-1 text-[11px] text-amber-900 bg-amber-500/10 border border-amber-500/20 p-3 rounded-xl">
                <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                <span className="leading-snug">
                  Please ensure you send via the correct network (<strong>{selectedCrypto.name} via {selectedCrypto.network}</strong>) to avoid losing funds. Transactions on incorrect networks cannot be recovered.
                </span>
              </div>
            </div>

            {/* Back to list button */}
            <button
              type="button"
              onClick={() => setSelectedCrypto(null)}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer text-center"
            >
              Choose Another Payment Method
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
