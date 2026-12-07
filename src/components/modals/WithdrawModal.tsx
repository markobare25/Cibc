import React, { useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import {
  X,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import {
  CRYPTO_PAYMENT_METHODS,
  CryptoPaymentMethod,
} from '../../data/cryptoPaymentMethods';

export const WithdrawModal: React.FC = () => {
  const {
    isWithdrawOpen,
    setIsWithdrawOpen,
    activeAccount,
    withdraw,
    currentUser,
    setIsKycModalOpen,
    isDemoMode,
    toggleAccountMode,
  } = useTrading();

  // State: selected cryptocurrency. null displays the stacked selection menu
  const [selectedCrypto, setSelectedCrypto] = useState<CryptoPaymentMethod | null>(null);
  const [walletAddress, setWalletAddress] = useState('');
  const [amount, setAmount] = useState<number>(Math.min(500, activeAccount.freeMargin));
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isWithdrawOpen) return null;

  const handleSelectCrypto = (crypto: CryptoPaymentMethod) => {
    setSelectedCrypto(crypto);
    setErrorMsg('');
  };

  const handleWithdraw = () => {
    if (!selectedCrypto) {
      setErrorMsg('Please select a payout cryptocurrency');
      return;
    }
    if (amount <= 0) {
      setErrorMsg('Please specify a valid withdrawal amount');
      return;
    }
    if (!walletAddress.trim()) {
      setErrorMsg('Please provide a destination crypto wallet address');
      return;
    }
    if (amount > activeAccount.freeMargin) {
      setErrorMsg(`Withdrawal exceeds available free margin ($${activeAccount.freeMargin.toLocaleString()} USD)`);
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      const res = withdraw(amount, `Crypto ${selectedCrypto.title}`, walletAddress);
      setIsProcessing(false);
      if (res.success) {
        setIsSuccess(true);
      } else {
        setErrorMsg(res.message);
      }
    }, 1200);
  };

  const handleClose = () => {
    setIsWithdrawOpen(false);
    setSelectedCrypto(null);
    setIsSuccess(false);
    setErrorMsg('');
    setWalletAddress('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-3xl p-6 max-w-md w-full max-h-[92vh] overflow-y-auto no-scrollbar shadow-2xl border border-[#E0E0E0] space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header - Adapts based on current screen */}
        <div className="flex items-center justify-between pb-2 border-b border-[#E0E0E0]">
          {selectedCrypto && !isSuccess && !isDemoMode && currentUser.isVerified ? (
            <button
              type="button"
              onClick={() => setSelectedCrypto(null)}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#A81932] transition-colors cursor-pointer group py-1"
            >
              <ChevronLeft size={18} className="group-hover:-translate-x-0.5 transition-transform" />
              <span>Back to Currencies</span>
            </button>
          ) : (
            <div>
              <h3 className="text-lg font-bold text-[#222222]">Crypto Withdrawal</h3>
              <p className="text-xs text-slate-500">Available: ${activeAccount.freeMargin.toLocaleString()} USD</p>
            </div>
          )}

          <button
            onClick={handleClose}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-black transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* 1. DEMO MODE WARNING */}
        {isDemoMode ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 mx-auto">
              <ShieldAlert size={32} />
            </div>
            <div>
              <h4 className="text-base font-bold text-[#222222]">Demo Withdrawals Disabled</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Practice demo balances are virtual funds and cannot be withdrawn. To withdraw real funds, switch to your live trading account.
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  toggleAccountMode();
                  setIsWithdrawOpen(false);
                }}
                className="w-full py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Switch to Real Account
              </button>
            </div>
          </div>
        ) : !currentUser.isVerified ? (
          /* 2. KYC VERIFICATION SCREEN */
          <div className="py-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-[#A81932] mx-auto">
              <ShieldAlert size={32} />
            </div>
            <div>
              <h4 className="text-base font-bold text-[#222222]">Identity Verification Required</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Crypto payouts require verified proof of identity in accordance with regulatory AML and asset safety rules.
              </p>
            </div>
            <button
              onClick={() => {
                setIsWithdrawOpen(false);
                setIsKycModalOpen(true);
              }}
              className="w-full py-3.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-transform active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Verify Identity Now</span>
              <ArrowRight size={14} />
            </button>
          </div>
        ) : isSuccess ? (
          /* 3. SUCCESSFUL WITHDRAWAL SCREEN */
          <div className="py-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 size={36} />
            </div>
            <div>
              <h4 className="text-base font-bold text-[#222222]">Crypto Withdrawal Broadcasted</h4>
              <p className="text-xs text-slate-500 mt-1">
                Your withdrawal of ${amount.toLocaleString()} USD to {selectedCrypto?.title} address ({walletAddress.slice(0, 10)}...) is now processing on the blockchain.
              </p>
            </div>
            <button
              onClick={handleClose}
              className="w-full py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : !selectedCrypto ? (
          /* 4. VIEW 1: STACKED LIST SELECTION MENU */
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Select Payout Cryptocurrency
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
          /* 5. VIEW 2: INTERACTIVE WITHDRAWAL INPUT VIEW */
          <div className="space-y-4 pt-1 animate-fadeIn">
            {errorMsg && (
              <div className="p-3 bg-red-50 text-[#A81932] text-xs rounded-xl flex items-center gap-2 border border-red-200">
                <AlertCircle size={16} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Selected Payout Currency Header Card */}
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

            {/* Destination Crypto Address */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-[#222222]">
                  Destination {selectedCrypto.name} Address
                </label>
                <span className="text-[10px] text-slate-400 font-medium">
                  {selectedCrypto.networkFullName}
                </span>
              </div>
              <input
                type="text"
                placeholder={selectedCrypto.placeholder}
                value={walletAddress}
                onChange={(e) => setWalletAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-xs font-mono font-medium text-[#222222] placeholder:text-slate-400 placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#A81932]"
              />
            </div>

            {/* Amount input */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-[#222222]">Withdrawal Amount (USD)</label>
                <span className="text-[11px] text-slate-500">
                  Available: <strong className="text-slate-800">${activeAccount.freeMargin.toLocaleString()} USD</strong>
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-sm font-bold text-slate-400">$</span>
                <input
                  type="number"
                  min="1"
                  max={activeAccount.freeMargin}
                  value={amount}
                  onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                  className="w-full pl-8 pr-4 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-sm font-bold text-[#222222] focus:ring-2 focus:ring-[#A81932] focus:outline-none"
                />
              </div>

              {/* Quick % buttons */}
              <div className="flex items-center gap-1.5 mt-2">
                {[0.25, 0.50, 0.75, 1.0].map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAmount(Number((activeAccount.freeMargin * ratio).toFixed(2)))}
                    className="flex-1 py-1.5 text-[11px] font-semibold rounded-lg border border-[#E0E0E0] bg-white text-[#222222] hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer"
                  >
                    {ratio === 1.0 ? 'Max' : `${ratio * 100}%`}
                  </button>
                ))}
              </div>
            </div>

            {/* Warning Note */}
            <div className="flex items-start gap-2 p-2.5 bg-amber-50 border border-amber-200/70 rounded-xl text-[11px] text-amber-900 leading-tight">
              <ShieldCheck size={16} className="shrink-0 mt-0.5 text-amber-600" />
              <span>
                Please ensure the destination wallet address supports {selectedCrypto.networkFullName}. Blockchain transactions cannot be reversed.
              </span>
            </div>

            {/* Action Button */}
            <button
              onClick={handleWithdraw}
              disabled={isProcessing || amount <= 0}
              className="w-full py-3.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-transform active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isProcessing ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Withdraw ${amount.toLocaleString()} USD via {selectedCrypto.title}</span>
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
