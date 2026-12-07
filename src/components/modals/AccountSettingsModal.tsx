import React, { useState, useEffect } from 'react';
import { useTrading } from '../../context/TradingContext';
import {
  X,
  Settings,
  ShieldCheck,
  RefreshCw,
  Plus,
} from 'lucide-react';

export const AccountSettingsModal: React.FC = () => {
  const {
    isAccountSettingsOpen,
    setIsAccountSettingsOpen,
    setIsDepositOpen,
    activeAccount,
    updateLeverage,
    isDemoMode,
    toggleAccountMode,
    setIsAddDemoBalanceOpen,
    demoBalance,
  } = useTrading();

  const [leverage, setLeverage] = useState(activeAccount?.leverage || '1:2000');

  useEffect(() => {
    if (activeAccount?.leverage) {
      setLeverage(activeAccount.leverage);
    }
  }, [activeAccount?.leverage, isAccountSettingsOpen]);

  if (!isAccountSettingsOpen) return null;

  // Determine if account is funded/active (balance > 0)
  const isFunded = (activeAccount?.balance ?? 0) > 0;

  const handleLeverageChange = (newLeverage: string) => {
    setLeverage(newLeverage);
    if (activeAccount?.id && updateLeverage) {
      updateLeverage(activeAccount.id, newLeverage);
    }
  };

  const handleActivateAccount = () => {
    // Automatically close settings modal and open deposit modal
    setIsAccountSettingsOpen(false);
    setIsDepositOpen(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn">
      <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-[#E0E0E0] space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-[#E0E0E0]">
          <div className="flex items-center gap-2">
            <Settings size={18} className="text-[#A81932]" />
            <h3 className="text-base font-bold text-[#222222]">Account Settings</h3>
          </div>
          <button
            onClick={() => setIsAccountSettingsOpen(false)}
            className="p-1 rounded-full hover:bg-slate-100 text-slate-400 hover:text-black cursor-pointer transition-colors"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Account Info Box */}
          <div className="bg-[#F8F9FA] p-3.5 rounded-2xl space-y-2.5 border border-[#E0E0E0]">
            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Account:</span>
              <span className="font-bold text-[#222222]">
                {isDemoMode ? 'Practice Demo' : (activeAccount?.type || 'Standard')} #{activeAccount?.accountNumber || '224984382'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Trading Mode:</span>
              <span className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                isDemoMode ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'
              }`}>
                {isDemoMode ? 'Demo Practice' : 'Institutional Live'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Trading Platform:</span>
              <span className="font-bold text-[#222222]">
                {isFunded || isDemoMode ? (activeAccount?.platform || 'MT5') : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Execution Server:</span>
              <span className="font-bold text-[#222222] font-mono text-[11px]">
                {isDemoMode ? 'CIBCMARKETS-Demo' : (isFunded ? (activeAccount?.server || 'CIBCMARKETS-Real5') : 'N/A')}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500 font-medium">Negative Balance Protection:</span>
              <span className="font-bold text-emerald-600 flex items-center gap-1">
                <ShieldCheck size={14} /> Enabled
              </span>
            </div>
          </div>

          {/* Dynamic Leverage Selector */}
          <div>
            <label className="font-bold text-[#222222] block mb-1.5">Max Dynamic Leverage</label>
            <select
              value={leverage}
              onChange={(e) => handleLeverageChange(e.target.value)}
              className="w-full px-3 py-2.5 bg-white border border-[#E0E0E0] rounded-xl font-medium text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932] cursor-pointer"
            >
              <option value="1:100">1:100 (Conservative)</option>
              <option value="1:500">1:500 (Moderate)</option>
              <option value="1:1000">1:1000 (Aggressive)</option>
              <option value="1:2000">1:2000 (Standard CIBCMARKETS High)</option>
              <option value="1:Unlimited">1:Unlimited (Pro Accounts Only)</option>
            </select>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 space-y-2">
            {/* Activate Account Button */}
            <button
              type="button"
              onClick={handleActivateAccount}
              className="w-full py-3.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold rounded-xl shadow-xs transition-colors cursor-pointer text-sm tracking-wide"
            >
              Activate Account
            </button>

            {/* Switch to Demo Account Button - located directly below the "Activate Account" button */}
            <button
              type="button"
              onClick={() => {
                toggleAccountMode();
                setIsAccountSettingsOpen(false);
              }}
              className={`w-full py-3 rounded-xl font-bold text-sm transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2 border ${
                isDemoMode
                  ? 'bg-[#222222] hover:bg-black text-white border-transparent'
                  : 'bg-white hover:bg-slate-50 text-[#222222] border-[#E0E0E0]'
              }`}
            >
              <RefreshCw size={15} />
              <span>{isDemoMode ? 'Switch to Real Account' : 'Switch to Demo'}</span>
            </button>

            {/* Add Demo Balance trigger when on Demo */}
            {isDemoMode && (
              <button
                type="button"
                onClick={() => {
                  setIsAccountSettingsOpen(false);
                  setIsAddDemoBalanceOpen(true);
                }}
                className="w-full py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 rounded-xl font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Plus size={14} />
                <span>Add Demo Balance (${demoBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })})</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
