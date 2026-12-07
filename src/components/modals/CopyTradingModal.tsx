import React, { useState, useEffect, useMemo } from 'react';
import { useTrading } from '../../context/TradingContext';
import { StrategyProvider } from '../../types';
import { clientApi } from '../../services/api';
import {
  X,
  TrendingUp,
  Shield,
  Users,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  StopCircle,
  KeyRound,
  Send,
  Lock,
  Search,
  Check,
  Wallet,
} from 'lucide-react';

export const CopyTradingModal: React.FC = () => {
  const {
    isCopyModalOpen,
    setIsCopyModalOpen,
    strategies,
    investmentWalletBalance,
    copyStrategy,
    stopCopyStrategy,
    setIsTransferOpen,
    setIsDepositOpen,
  } = useTrading();

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');

  // Zero balance notification modal state
  const [showZeroBalanceModal, setShowZeroBalanceModal] = useState(false);

  // Step 1: Code Entry Screen
  const [codeModalStrategy, setCodeModalStrategy] = useState<StrategyProvider | null>(null);
  const [enteredCode, setEnteredCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // Step 2: Apply for Copy Code modal/subscreen
  const [isApplying, setIsApplying] = useState(false);
  const [applicationSubmitted, setApplicationSubmitted] = useState(false);
  const [applicationCode, setApplicationCode] = useState<string | null>(null);
  const [applyNote, setApplyNote] = useState('');

  // Step 3: Allocation modal (only unlocked after code verification)
  const [allocationStrategy, setAllocationStrategy] = useState<StrategyProvider | null>(null);
  const [verifiedCode, setVerifiedCode] = useState<string>('');
  const [copyAmount, setCopyAmount] = useState<number>(300);

  // Global feedback notification
  const [feedback, setFeedback] = useState<string | null>(null);

  // Persistent copy code authorizations from backend
  const [approvedCodesMap, setApprovedCodesMap] = useState<Record<string, string>>({});

  // Sync approved copy applications from backend on modal open
  useEffect(() => {
    if (!isCopyModalOpen) return;
    clientApi.getCopyTradingStatus().then((status) => {
      if (status && status.applications) {
        const map: Record<string, string> = {};
        status.applications.forEach((app: any) => {
          if (app.status === 'approved' && app.copyCode) {
            map[app.strategyId] = app.copyCode;
          }
        });
        setApprovedCodesMap(map);
      }
    }).catch(() => null);
  }, [isCopyModalOpen]);

  // Filtered managers
  const filteredStrategies = useMemo(() => {
    return strategies.filter((strat) => {
      const matchesSearch =
        searchQuery === '' ||
        strat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (strat.tradingStyle && strat.tradingStyle.toLowerCase().includes(searchQuery.toLowerCase())) ||
        strat.badge.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSearch;
    });
  }, [strategies, searchQuery]);

  if (!isCopyModalOpen) return null;

  const handleInitiateCopy = (strat: StrategyProvider) => {
    setCodeError(null);
    setIsApplying(false);
    setApplicationSubmitted(false);
    setApplicationCode(null);
    setApplyNote('');

    const existingCode = approvedCodesMap[strat.id];
    if (existingCode) {
      setVerifiedCode(existingCode);
      setAllocationStrategy(strat);
      setCopyAmount(Math.min(300, investmentWalletBalance > 0 ? investmentWalletBalance : 300));
      return;
    }

    setEnteredCode('');
    setCodeModalStrategy(strat);
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeModalStrategy) return;

    const trimmedCode = enteredCode.trim();
    if (!trimmedCode) {
      setCodeError('Please enter the manager copy code.');
      return;
    }

    setIsVerifying(true);
    setCodeError(null);

    try {
      const managerOfficialCode = codeModalStrategy.copyCode || `MGR-${codeModalStrategy.id.replace('strat-', '')}`;
      const res = await clientApi.verifyCopyCode(
        codeModalStrategy.id,
        codeModalStrategy.name,
        trimmedCode,
        managerOfficialCode
      );

      if (res.success && res.authorized) {
        setApprovedCodesMap((prev) => ({ ...prev, [codeModalStrategy.id]: trimmedCode.toUpperCase() }));
        setVerifiedCode(trimmedCode.toUpperCase());
        setAllocationStrategy(codeModalStrategy);
        setCodeModalStrategy(null);
        setCopyAmount(Math.min(300, investmentWalletBalance > 0 ? investmentWalletBalance : 300));
      } else {
        setCodeError(
          res.error || 'Invalid copy code. The manager must provide you with a valid copy code.'
        );
      }
    } catch {
      setCodeError('Verification failed. The manager must provide you with a valid copy code.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleInitiateApply = () => {
    if (investmentWalletBalance <= 0) {
      setShowZeroBalanceModal(true);
      return;
    }
    setIsApplying(true);
    setCodeError(null);
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeModalStrategy) return;

    if (investmentWalletBalance <= 0) {
      setShowZeroBalanceModal(true);
      return;
    }

    setIsVerifying(true);
    setCodeError(null);

    try {
      const managerOfficialCode = codeModalStrategy.copyCode || `MGR-${codeModalStrategy.id.replace('strat-', '')}`;
      const res = await clientApi.applyForCopyCode(
        codeModalStrategy.id,
        codeModalStrategy.name,
        managerOfficialCode,
        applyNote.trim() || undefined
      );

      if (res.success && res.copyCode) {
        setApplicationCode(res.copyCode);
        setApplicationSubmitted(true);
        setApprovedCodesMap((prev) => ({ ...prev, [codeModalStrategy.id]: res.copyCode }));
        setEnteredCode(res.copyCode);
      }
    } catch (err: any) {
      if (err?.response?.data?.noBalance || err?.message?.includes('no balance')) {
        setShowZeroBalanceModal(true);
      } else {
        setCodeError('Failed to submit application. Please try again.');
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleConfirmAllocation = () => {
    if (!allocationStrategy) return;

    if (copyAmount > investmentWalletBalance) {
      setFeedback('Insufficient balance in Investment Wallet. Please top up.');
      setTimeout(() => setFeedback(null), 3500);
      return;
    }

    const res = copyStrategy(allocationStrategy.id, copyAmount, verifiedCode);
    if (res.success) {
      setFeedback(`Successfully copied ${allocationStrategy.name} with $${copyAmount.toLocaleString()} USD!`);
      setAllocationStrategy(null);
      setTimeout(() => setFeedback(null), 3500);
    } else {
      setFeedback(res.message);
      setTimeout(() => setFeedback(null), 3500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn">
      <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-[#E0E0E0]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0] shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-[#222222]">Copy Trading Hub</h3>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] text-slate-700">
                123 Managers
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Available Investment Wallet: <span className="font-bold text-[#222222]">${investmentWalletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD</span>
            </p>
          </div>
          <button
            onClick={() => setIsCopyModalOpen(false)}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-black transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {feedback && (
          <div className="my-2 p-3 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-xl text-xs font-semibold flex items-center gap-2 animate-fadeIn shrink-0">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Investment Wallet Balance Banner */}
        <div className="bg-[#F8F9FA] p-3 rounded-2xl flex items-center justify-between border border-[#E0E0E0] my-2 shrink-0">
          <div>
            <span className="text-[11px] text-slate-500 block font-medium">Available for Copying</span>
            <span className="text-base font-extrabold text-[#222222] tabular-nums">
              ${investmentWalletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
            </span>
          </div>
          <button
            onClick={() => {
              setIsCopyModalOpen(false);
              setIsTransferOpen(true);
            }}
            className="px-3 py-1.5 bg-white border border-[#E0E0E0] hover:bg-slate-50 text-[#222222] text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer"
          >
            Top up Wallet
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="pb-2 shrink-0">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search 123 managers, trading styles..."
              className="w-full pl-9 pr-4 py-2 bg-white border border-[#E0E0E0] rounded-xl text-xs text-[#222222] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#A81932]"
            />
          </div>
        </div>

        {/* Strategy Providers List */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-3 pt-1">
          <div className="flex items-center justify-between text-xs font-bold text-[#222222] uppercase tracking-wide">
            <span>Verified Strategy Managers ({filteredStrategies.length})</span>
            <span className="text-[10px] text-slate-400 font-normal normal-case">
              Arranged by 3M Performance
            </span>
          </div>

          {filteredStrategies.map((strat) => (
            <div
              key={strat.id}
              className="bg-white rounded-2xl p-4 border border-[#E0E0E0] hover:border-[#A81932] transition-all shadow-2xs space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-[#222222]">{strat.name}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 text-[#A81932] border border-rose-200">
                      {strat.badge}
                    </span>
                  </div>
                  {strat.tradingStyle && (
                    <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
                      {strat.tradingStyle}
                    </div>
                  )}
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{strat.description}</p>
                </div>
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[#E0E0E0] text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">3M Return</span>
                  <span className="font-extrabold text-emerald-600 tabular-nums">+{strat.returnRate3m}%</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Risk Score</span>
                  <span className="font-extrabold text-[#222222]">{strat.riskScore}/10</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Max Drawdown</span>
                  <span className="font-extrabold text-[#222222] tabular-nums">{strat.drawdown}%</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Followers</span>
                  <span className="font-extrabold text-[#222222] tabular-nums">{strat.followers.toLocaleString()}</span>
                </div>
              </div>

              {/* Action row */}
              <div className="flex items-center justify-between pt-1">
                {strat.isCopied ? (
                  <div className="flex items-center justify-between w-full bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
                    <div className="text-xs text-emerald-800 font-semibold">
                      Copying: ${strat.copiedAmount?.toFixed(2)} USD allocated
                    </div>
                    <button
                      onClick={() => stopCopyStrategy(strat.id)}
                      className="px-2.5 py-1 bg-red-100 hover:bg-red-200 text-[#A81932] font-bold text-xs rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <StopCircle size={14} /> Stop Copying
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 w-full">
                    <button
                      onClick={() => handleInitiateCopy(strat)}
                      className="w-full py-2 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99]"
                    >
                      <KeyRound size={13} />
                      <span>Copy Strategy</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* REQUIREMENT 3: COPY STRATEGY CODE REQUIREMENT SCREEN */}
      {codeModalStrategy && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-[#E0E0E0] space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-[#E0E0E0]">
              <div className="flex items-center gap-2 text-[#222222] font-bold text-base">
                <Lock size={18} className="text-[#A81932]" />
                <span>Enter Copy Code</span>
              </div>
              <button
                onClick={() => setCodeModalStrategy(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-black hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Instruction Notice */}
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl space-y-1 text-xs">
              <p className="font-bold text-[#A81932]">
                The manager must provide you with a copy code before you can copy this strategy.
              </p>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Strategy copying is restricted to authorized clients. Enter the code issued by the manager or submit an application below.
              </p>
            </div>

            {/* Selected Strategy summary badge */}
            <div className="p-3 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-[#222222] block">{codeModalStrategy.name}</span>
                <span className="text-[11px] text-slate-500">
                  {codeModalStrategy.tradingStyle || codeModalStrategy.badge}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">3M Return</span>
                <span className="font-extrabold text-emerald-600 tabular-nums">
                  +{codeModalStrategy.returnRate3m}%
                </span>
              </div>
            </div>

            {codeError && (
              <div className="p-3 bg-rose-50 text-[#A81932] border border-rose-200 rounded-xl text-xs font-semibold flex items-start gap-2">
                <AlertTriangle size={15} className="shrink-0 mt-0.5 text-[#A81932]" />
                <span>{codeError}</span>
              </div>
            )}

            {/* Application Success / Received Code Screen */}
            {applicationSubmitted && applicationCode ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-3 text-xs">
                <div className="flex items-center gap-2 text-emerald-900 font-bold">
                  <CheckCircle2 size={18} className="text-emerald-600" />
                  <span>Application Approved!</span>
                </div>
                <p className="text-emerald-800 text-[11px] leading-relaxed">
                  The strategy manager has issued your authorized copy code:
                </p>
                <div className="p-2.5 bg-white border border-emerald-300 rounded-xl text-center font-mono font-bold text-sm tracking-widest text-emerald-950 select-all">
                  {applicationCode}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setVerifiedCode(applicationCode);
                    setApprovedCodesMap((prev) => ({ ...prev, [codeModalStrategy.id]: applicationCode }));
                    setAllocationStrategy(codeModalStrategy);
                    setCodeModalStrategy(null);
                  }}
                  className="w-full py-2.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  Proceed to Copy Allocation
                </button>
              </div>
            ) : isApplying ? (
              /* "Apply for Copy Code" Form */
              <form onSubmit={handleSubmitApplication} className="space-y-3 pt-1">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#222222] block">
                    Apply for Copy Code from {codeModalStrategy.name}
                  </label>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Submit your client application to request strategy access and receive an authorized copy code.
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                    Application Note / Intended Allocation (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={applyNote}
                    onChange={(e) => setApplyNote(e.target.value)}
                    placeholder="e.g. Requesting access to copy your strategy with $500 USD..."
                    className="w-full px-3 py-2 bg-white border border-[#E0E0E0] rounded-xl text-xs text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsApplying(false)}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isVerifying}
                    className="flex-1 py-2.5 bg-[#A81932] hover:bg-[#8F152A] text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Send size={13} />
                    <span>{isVerifying ? 'Submitting...' : 'Submit Request'}</span>
                  </button>
                </div>
              </form>
            ) : (
              /* Code Entry Form */
              <form onSubmit={handleVerifyCode} className="space-y-3 pt-1">
                <div>
                  <label className="text-xs font-semibold text-[#222222] block mb-1">
                    Manager Copy Code
                  </label>
                  <input
                    type="text"
                    required
                    value={enteredCode}
                    onChange={(e) => {
                      setEnteredCode(e.target.value);
                      setCodeError(null);
                    }}
                    placeholder={`e.g. ${codeModalStrategy.copyCode || 'MGR-101'}`}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-xs font-mono font-bold uppercase tracking-wider text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isVerifying}
                  className="w-full py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer active:scale-[0.99] flex items-center justify-center gap-1.5"
                >
                  <KeyRound size={14} />
                  <span>{isVerifying ? 'Verifying Code...' : 'Verify Code & Proceed'}</span>
                </button>

                <div className="pt-2 border-t border-[#E0E0E0] text-center space-y-1">
                  <span className="text-[11px] text-slate-400 block">
                    Don't have a copy code from this manager?
                  </span>
                  <button
                    type="button"
                    onClick={handleInitiateApply}
                    className="text-xs font-bold text-[#A81932] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Apply for Copy Code</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ALLOCATION MODAL */}
      {allocationStrategy && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-[#E0E0E0] space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E0E0E0]">
              <span className="font-bold text-sm text-[#222222]">
                Allocate Funds for {allocationStrategy.name}
              </span>
              <button
                onClick={() => setAllocationStrategy(null)}
                className="text-slate-400 hover:text-black p-1 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Verified Code Confirmation Badge */}
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                <Check size={14} className="text-emerald-600" />
                <span>Authorized Copy Code:</span>
              </div>
              <span className="font-mono font-bold text-emerald-900 px-2 py-0.5 bg-white border border-emerald-300 rounded">
                {verifiedCode}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-slate-600 block">Investment Amount (USD)</label>
                <span className="text-[11px] text-slate-400">
                  Available: ${investmentWalletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <input
                type="number"
                min="50"
                max={investmentWalletBalance}
                value={copyAmount}
                onChange={(e) => setCopyAmount(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-sm font-bold text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setAllocationStrategy(null)}
                className="flex-1 py-2.5 bg-white border border-[#E0E0E0] text-slate-700 text-xs font-semibold rounded-xl cursor-pointer hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmAllocation}
                className="flex-1 py-2.5 bg-[#A81932] hover:bg-[#8F152A] text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer active:scale-[0.99]"
              >
                Confirm Allocation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ZERO BALANCE VALIDATION MODAL FOR COPY CODE APPLICATION */}
      {showZeroBalanceModal && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-[#E0E0E0] text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-600">
              <Wallet size={28} />
            </div>

            <div className="space-y-1.5">
              <h4 className="text-base font-bold text-[#222222]">Account Unfunded</h4>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                You have no balance. Please proceed to fund your account to apply for a copy code.
              </p>
            </div>

            <div className="p-3 bg-[#F8F9FA] rounded-2xl border border-[#E0E0E0] text-xs flex items-center justify-between">
              <span className="text-slate-500 font-medium">Investment Wallet Balance</span>
              <span className="font-extrabold text-[#222222] tabular-nums">$0.00 USD</span>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowZeroBalanceModal(false);
                  setCodeModalStrategy(null);
                  setIsCopyModalOpen(false);
                  setIsDepositOpen(true);
                }}
                className="w-full py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-extrabold text-xs rounded-xl shadow-xs transition-transform active:scale-[0.99] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Proceed to Deposit Funds</span>
                <ArrowRight size={14} />
              </button>

              <button
                type="button"
                onClick={() => setShowZeroBalanceModal(false)}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
