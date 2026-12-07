import React, { useState, useMemo } from 'react';
import { useTrading } from '../../context/TradingContext';
import { InstrumentIcon } from '../common/InstrumentIcon';
import { MarketInstrument } from '../../types';
import { getInstrumentSpec, calculateRequiredMargin } from '../../data/instrumentSpecs';
import { TradingViewChart } from '../charts/TradingViewChart';
import { getMarketSessionInfo } from '../../utils/marketHours';
import {
  ArrowLeft,
  Star,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';

interface Props {
  instrument: MarketInstrument;
  onBack: () => void;
}

export const IndividualTradingScreen: React.FC<Props> = ({ instrument: initialInstrument, onBack }) => {
  const {
    openPosition,
    createPendingOrder,
    toggleFavorite,
    activeAccount,
    positions,
    closePosition,
    currentUser,
    setIsKycModalOpen,
    instruments,
    isDemoMode,
    feedStatus,
  } = useTrading();

  // Dynamically resolve live quote from instruments state for real-time tick updates
  const instrument = instruments.find((i) => i.symbol === initialInstrument.symbol) || initialInstrument;
  const isQuoteUnavailable = instrument.price <= 0 || Boolean(instrument.isUnavailable) || feedStatus === 'unavailable';

  const [timeframe, setTimeframe] = useState<'1m' | '5m' | '15m' | '30m' | '1H' | '4H' | '1D' | '1W'>('15m');
  const [orderType, setOrderType] = useState<'market' | 'limit' | 'stop'>('market');
  const [tradeAction, setTradeAction] = useState<'BUY' | 'SELL'>('BUY');
  const [lotInput, setLotInput] = useState<string>('0.10');
  const lotSize = Math.max(0, parseFloat(lotInput) || 0);
  const [orderTargetPrice, setOrderTargetPrice] = useState<string>('');
  const [enableSL, setEnableSL] = useState<boolean>(false);
  const [stopLossPrice, setStopLossPrice] = useState<string>('');
  const [enableTP, setEnableTP] = useState<boolean>(false);
  const [takeProfitPrice, setTakeProfitPrice] = useState<string>('');
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Market operating hours & session info
  const sessionInfo = useMemo(() => {
    return getMarketSessionInfo(instrument.symbol, instrument.category);
  }, [instrument.symbol, instrument.category]);

  // Set default target price when switching order type
  React.useEffect(() => {
    if (orderType === 'limit' && instrument.bid > 0 && instrument.ask > 0) {
      const suggested = tradeAction === 'BUY'
        ? Number((instrument.bid * 0.998).toFixed(instrument.digits))
        : Number((instrument.ask * 1.002).toFixed(instrument.digits));
      setOrderTargetPrice(suggested.toString());
    } else if (orderType === 'stop' && instrument.bid > 0 && instrument.ask > 0) {
      const suggested = tradeAction === 'BUY'
        ? Number((instrument.ask * 1.002).toFixed(instrument.digits))
        : Number((instrument.bid * 0.998).toFixed(instrument.digits));
      setOrderTargetPrice(suggested.toString());
    } else {
      setOrderTargetPrice('');
    }
  }, [orderType, tradeAction, instrument.symbol, instrument.bid, instrument.ask, instrument.digits]);

  const liveRates = useMemo(() => {
    const getP = (sym: string) => {
      const i = instruments.find((x) => x.symbol === sym);
      return i && i.price > 0 ? i.price : undefined;
    };
    return {
      usdJpy: getP('USD/JPY'),
      eurUsd: getP('EUR/USD'),
      gbpUsd: getP('GBP/USD'),
      usdCad: getP('USD/CAD'),
      usdChf: getP('USD/CHF'),
      audUsd: getP('AUD/USD'),
      nzdUsd: getP('NZD/USD'),
    };
  }, [instruments]);

  // Derived instrument-specific margin requirement & pip value
  const spec = useMemo(() => getInstrumentSpec(instrument.symbol), [instrument.symbol]);
  const estimatedMargin = useMemo(
    () => (instrument.price > 0 ? calculateRequiredMargin(lotSize, instrument.price, spec, liveRates) : 0),
    [lotSize, instrument.price, spec, liveRates]
  );
  const pipValue = useMemo(
    () => Number((lotSize * spec.contractSize * (instrument.pipSize || spec.tickSize)).toFixed(2)),
    [lotSize, spec, instrument.pipSize]
  );

  const handleLotIncrement = (step: number) => {
    const current = parseFloat(lotInput) || 0;
    const next = Math.max(0.01, Number((current + step).toFixed(2)));
    setLotInput(next.toString());
  };

  const handleExecuteOrder = async () => {
    // 1. Check market hours session enforcement first
    if (!sessionInfo.isOpen) {
      setFeedbackMessage({
        type: 'error',
        text: `${instrument.symbol} market is currently closed. New order execution is disabled until market open${sessionInfo.nextOpenText ? ` (${sessionInfo.nextOpenText})` : ''}.`,
      });
      setShowConfirmModal(false);
      return;
    }

    const volume = parseFloat(lotInput);
    if (isNaN(volume) || volume <= 0) {
      setFeedbackMessage({ type: 'error', text: 'Please enter a valid lot size (e.g. 0.10)' });
      return;
    }

    const sl = enableSL && stopLossPrice ? parseFloat(stopLossPrice) : undefined;
    const tp = enableTP && takeProfitPrice ? parseFloat(takeProfitPrice) : undefined;

    if (orderType === 'market') {
      const res = await openPosition(instrument.symbol, tradeAction, volume, sl, tp);
      setShowConfirmModal(false);

      if (res.success) {
        setFeedbackMessage({ type: 'success', text: `Order Filled: ${tradeAction} ${volume} lots of ${instrument.symbol}` });
        setTimeout(() => setFeedbackMessage(null), 4000);
      } else {
        setFeedbackMessage({ type: 'error', text: res.message });
        setTimeout(() => setFeedbackMessage(null), 5000);
      }
    } else {
      // Pending Limit or Stop Order
      const targetPrice = parseFloat(orderTargetPrice);
      if (isNaN(targetPrice) || targetPrice <= 0) {
        setFeedbackMessage({ type: 'error', text: 'Please specify a valid trigger price for your pending order.' });
        return;
      }

      let pendingType: 'BUY_LIMIT' | 'SELL_LIMIT' | 'BUY_STOP' | 'SELL_STOP';
      if (orderType === 'limit') {
        pendingType = tradeAction === 'BUY' ? 'BUY_LIMIT' : 'SELL_LIMIT';
      } else {
        pendingType = tradeAction === 'BUY' ? 'BUY_STOP' : 'SELL_STOP';
      }

      const res = await createPendingOrder(instrument.symbol, pendingType, volume, targetPrice, sl, tp);
      setShowConfirmModal(false);

      if (res.success) {
        setFeedbackMessage({
          type: 'success',
          text: `Pending Order Placed: ${pendingType.replace('_', ' ')} ${volume} lots @ ${targetPrice}. Tracking in Pending tab.`,
        });
        setTimeout(() => setFeedbackMessage(null), 5000);
      } else {
        setFeedbackMessage({ type: 'error', text: res.message });
        setTimeout(() => setFeedbackMessage(null), 5000);
      }
    }
  };

  // Find active positions for this instrument
  const activeInstrumentPositions = positions.filter((p) => p.symbol === instrument.symbol);

  return (
    <div className="space-y-4 pb-24 animate-fadeIn select-none">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="p-2 -ml-2 text-slate-700 hover:text-black hover:bg-slate-100 rounded-full transition-colors flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={20} />
          <span className="text-xs font-bold text-[#222222]">Markets</span>
        </button>

        <div className="flex items-center gap-2">
          {isDemoMode && (
            <span className="bg-amber-100 text-amber-900 border border-amber-300 text-xs font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-2xs">
              Demo
            </span>
          )}
          <div
            className={`px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border ${
              sessionInfo.isOpen
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-900 border-amber-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                sessionInfo.isOpen ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span>{sessionInfo.isOpen ? 'Live Market' : 'Market Closed'}</span>
          </div>

          <button
            onClick={() => toggleFavorite(instrument.symbol)}
            className="p-2 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Star
              size={18}
              fill={instrument.isFavorite ? '#A81932' : 'none'}
              color={instrument.isFavorite ? '#A81932' : '#9CA3AF'}
            />
          </button>
        </div>
      </div>

      {/* Delayed / Unavailable Feed Alert */}
      {(feedStatus === 'reconnecting' || isQuoteUnavailable) && (
        <div className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
          isQuoteUnavailable ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-800'
        }`}>
          <AlertCircle size={15} className="shrink-0" />
          <span>
            {isQuoteUnavailable
              ? 'Quote unavailable or delayed — live trading is temporarily paused until market feed reconnects.'
              : 'Market feed reconnecting — quotes may be delayed.'}
          </span>
        </div>
      )}

      {/* Symbol & Price Banner */}
      <div className="bg-white rounded-2xl p-4 border border-[#E0E0E0] shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <InstrumentIcon symbol={instrument.symbol} size={24} className="w-11 h-11" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xl font-black text-[#222222]">{instrument.symbol}</span>
                <span className="text-[10px] font-extrabold text-[#A81932]">III</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[#F8F9FA] border border-[#E0E0E0] text-slate-700">
                  Spread {isQuoteUnavailable ? '—' : instrument.spread}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-normal">{instrument.name}</div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xl font-bold text-[#222222] tabular-nums">
              {isQuoteUnavailable ? '—' : instrument.price.toFixed(instrument.digits)}
            </div>
            <div
              className={`text-xs font-semibold flex items-center justify-end gap-0.5 ${
                isQuoteUnavailable ? 'text-slate-400' : instrument.change24h >= 0 ? 'text-[#2563EB]' : 'text-[#A81932]'
              }`}
            >
              {isQuoteUnavailable ? (
                <span>Unavailable</span>
              ) : (
                <>
                  <span>{instrument.change24h >= 0 ? '↑' : '↓'}</span>
                  <span>{Math.abs(instrument.change24h)}%</span>
                </>
              )}
            </div>
            {instrument.lastUpdated && !isQuoteUnavailable && (
              <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                Updated {new Date(instrument.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </div>
            )}
          </div>
        </div>

        {/* 24h High, Low & Stats */}
        <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-[#E0E0E0] text-[11px]">
          <div>
            <span className="text-slate-400 block text-[10px]">24h High</span>
            <span className="font-bold text-[#222222] tabular-nums">
              {isQuoteUnavailable || instrument.high24h <= 0 ? '—' : instrument.high24h.toFixed(instrument.digits)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px]">24h Low</span>
            <span className="font-bold text-[#222222] tabular-nums">
              {isQuoteUnavailable || instrument.low24h <= 0 ? '—' : instrument.low24h.toFixed(instrument.digits)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px]">Contract Size</span>
            <span className="font-bold text-[#222222] tabular-nums">{instrument.contractSize.toLocaleString()}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px]">Trading Hours</span>
            <span className="font-bold text-[#222222] truncate block" title={sessionInfo.sessionSchedule}>
              {sessionInfo.isOpen ? 'Active' : 'Closed'}
            </span>
          </div>
        </div>
      </div>

      {/* Embedded TradingView Interactive Advanced Real-Time Chart */}
      <TradingViewChart
        instrument={instrument}
        initialTimeframe={timeframe}
        onTimeframeChange={(tf) => setTimeframe(tf)}
        height={380}
      />

      {/* Two Live Rate Action Blocks (SELL / BUY) */}
      <div className="grid grid-cols-2 gap-3">
        {/* SELL Block */}
        <button
          onClick={() => setTradeAction('SELL')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
            tradeAction === 'SELL'
              ? 'bg-red-50 border-[#A81932] ring-2 ring-[#A81932]/20'
              : 'bg-white border-[#E0E0E0] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1">
            <span className="text-[#A81932] font-bold">SELL</span>
            <span>{sessionInfo.isOpen ? 'Bid' : 'Last Bid'}</span>
          </div>
          <div className="text-xl font-extrabold text-[#222222] tabular-nums font-mono">
            {isQuoteUnavailable ? '—' : instrument.bid.toFixed(instrument.digits)}
          </div>
        </button>

        {/* BUY Block */}
        <button
          onClick={() => setTradeAction('BUY')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
            tradeAction === 'BUY'
              ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-500/20'
              : 'bg-white border-[#E0E0E0] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1">
            <span className="text-blue-600 font-bold">BUY</span>
            <span>{sessionInfo.isOpen ? 'Ask' : 'Last Ask'}</span>
          </div>
          <div className="text-xl font-extrabold text-[#222222] tabular-nums font-mono">
            {isQuoteUnavailable ? '—' : instrument.ask.toFixed(instrument.digits)}
          </div>
        </button>
      </div>

      {/* Order Ticket Configuration */}
      <div className="bg-white rounded-2xl p-4 border border-[#E0E0E0] shadow-xs space-y-4">
        {/* Order Type Selector */}
        <div className="flex items-center justify-between bg-slate-100 p-1 rounded-xl">
          {(['market', 'limit', 'stop'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setOrderType(type)}
              className={`flex-1 py-1.5 text-xs font-bold capitalize rounded-lg transition-colors cursor-pointer ${
                orderType === type ? 'bg-white text-[#222222] shadow-2xs' : 'text-slate-600 hover:text-black'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {/* Target Trigger Price Input (For Limit and Stop orders) */}
        {orderType !== 'market' && (
          <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800">
                Target Trigger Price ({orderType === 'limit' ? (tradeAction === 'BUY' ? 'Buy Limit' : 'Sell Limit') : (tradeAction === 'BUY' ? 'Buy Stop' : 'Sell Stop')})
              </label>
              <span className="text-[10px] font-bold text-amber-700 font-mono">
                Current: {tradeAction === 'BUY' ? instrument.ask.toFixed(instrument.digits) : instrument.bid.toFixed(instrument.digits)}
              </span>
            </div>
            <div className="relative">
              <input
                type="number"
                step="any"
                placeholder={instrument.price.toFixed(instrument.digits)}
                value={orderTargetPrice}
                onChange={(e) => setOrderTargetPrice(e.target.value)}
                className="w-full py-2 px-3 text-sm font-bold font-mono text-[#222222] bg-white border border-[#E0E0E0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A81932]"
              />
            </div>
            <div className="text-[10px] text-slate-500">
              {orderType === 'limit' && tradeAction === 'BUY' && 'Triggers when market price drops to or below this level.'}
              {orderType === 'limit' && tradeAction === 'SELL' && 'Triggers when market price rises to or above this level.'}
              {orderType === 'stop' && tradeAction === 'BUY' && 'Triggers when market price breaks out above this level.'}
              {orderType === 'stop' && tradeAction === 'SELL' && 'Triggers when market price breaks down below this level.'}
            </div>
          </div>
        )}

        {/* Volume / Lot Size Controls */}
        <div>
          <label className="text-xs font-semibold text-[#222222] block mb-1.5">
            Volume / Lots (Standard: 1.00 = {instrument.contractSize.toLocaleString()} units)
          </label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleLotIncrement(-0.01)}
              className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 font-bold cursor-pointer"
            >
              <Minus size={16} />
            </button>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={lotInput}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '' || /^\d*\.?\d*$/.test(val)) {
                  setLotInput(val);
                }
              }}
              onBlur={() => {
                if (!lotInput || parseFloat(lotInput) <= 0) {
                  setLotInput('0.01');
                }
              }}
              className="flex-1 py-2 px-3 text-center text-base font-bold text-[#222222] bg-white border border-[#E0E0E0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A81932]"
            />
            <button
              onClick={() => handleLotIncrement(0.01)}
              className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 font-bold cursor-pointer"
            >
              <Plus size={16} />
            </button>
          </div>

          {/* Quick Lot Presets */}
          <div className="flex items-center gap-2 mt-2">
            {[0.01, 0.05, 0.10, 0.50, 1.00].map((preset) => (
              <button
                key={preset}
                onClick={() => setLotInput(preset.toFixed(2))}
                className={`flex-1 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                  parseFloat(lotInput) === preset
                    ? 'border-[#A81932] bg-[#A81932] text-white shadow-xs'
                    : 'border-[#E0E0E0] text-slate-600 hover:bg-slate-50'
                }`}
              >
                {preset.toFixed(2)}
              </button>
            ))}
          </div>
        </div>

        {/* SL & TP Controls */}
        <div className="space-y-3 pt-2 border-t border-[#E0E0E0]">
          {/* Stop Loss */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="sl-toggle"
                checked={enableSL}
                onChange={(e) => setEnableSL(e.target.checked)}
                className="w-4 h-4 rounded text-[#A81932] focus:ring-[#A81932] accent-[#A81932]"
              />
              <label htmlFor="sl-toggle" className="text-xs font-semibold text-slate-700">
                Stop Loss (SL)
              </label>
            </div>
            {enableSL && (
              <input
                type="number"
                placeholder={tradeAction === 'BUY' ? (instrument.price * 0.995).toFixed(instrument.digits) : (instrument.price * 1.005).toFixed(instrument.digits)}
                value={stopLossPrice}
                onChange={(e) => setStopLossPrice(e.target.value)}
                className="w-36 py-1 px-2.5 text-xs text-right font-mono font-medium border border-[#E0E0E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A81932]"
              />
            )}
          </div>

          {/* Take Profit */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="tp-toggle"
                checked={enableTP}
                onChange={(e) => setEnableTP(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 accent-emerald-600"
              />
              <label htmlFor="tp-toggle" className="text-xs font-semibold text-slate-700">
                Take Profit (TP)
              </label>
            </div>
            {enableTP && (
              <input
                type="number"
                placeholder={tradeAction === 'BUY' ? (instrument.price * 1.01).toFixed(instrument.digits) : (instrument.price * 0.99).toFixed(instrument.digits)}
                value={takeProfitPrice}
                onChange={(e) => setTakeProfitPrice(e.target.value)}
                className="w-36 py-1 px-2.5 text-xs text-right font-mono font-medium border border-[#E0E0E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A81932]"
              />
            )}
          </div>
        </div>

        {/* Order Economics Summary */}
        <div className="bg-[#F8F9FA] border border-[#E0E0E0] p-3 rounded-xl space-y-1 text-xs text-slate-600">
          <div className="flex justify-between">
            <span>Required Margin (1:{spec.leverage}):</span>
            <span className="font-bold text-[#222222] tabular-nums">${estimatedMargin} USD</span>
          </div>
          <div className="flex justify-between">
            <span>Pip Value:</span>
            <span className="font-medium text-[#222222] tabular-nums">${pipValue} USD</span>
          </div>
          <div className="flex justify-between">
            <span>Account Free Margin:</span>
            <span className="font-medium text-[#222222] tabular-nums">${activeAccount.freeMargin.toLocaleString()} USD</span>
          </div>
        </div>

        {/* Place Order CTA Button (Disabled when market is closed or quote unavailable) */}
        <button
          disabled={!sessionInfo.isOpen || isQuoteUnavailable}
          onClick={() => {
            if (isQuoteUnavailable) {
              setFeedbackMessage({
                type: 'error',
                text: `${instrument.symbol} live quote is currently unavailable. Please wait for feed reconnection.`,
              });
              return;
            }
            if (!sessionInfo.isOpen) {
              setFeedbackMessage({
                type: 'error',
                text: `${instrument.symbol} market is currently closed. New order execution is disabled until market open${sessionInfo.nextOpenText ? ` (${sessionInfo.nextOpenText})` : ''}.`,
              });
              return;
            }

            const vol = parseFloat(lotInput);
            if (isNaN(vol) || vol <= 0) {
              setFeedbackMessage({
                type: 'error',
                text: 'Please enter a valid lot size (e.g. 0.10) to execute trade.'
              });
              return;
            }
            if (orderType !== 'market') {
              const targetP = parseFloat(orderTargetPrice);
              if (isNaN(targetP) || targetP <= 0) {
                setFeedbackMessage({
                  type: 'error',
                  text: 'Please enter a valid trigger price for your pending order.'
                });
                return;
              }
            }
            if (!currentUser.isVerified) {
              setIsKycModalOpen(true);
              setFeedbackMessage({
                type: 'error',
                text: 'Identity Verification Required: Complete KYC before opening live trades.'
              });
              return;
            }
            setShowConfirmModal(true);
          }}
          className={`w-full py-3.5 rounded-xl font-bold text-sm text-white transition-all ${
            !sessionInfo.isOpen || isQuoteUnavailable
              ? 'bg-slate-400 cursor-not-allowed opacity-80'
              : 'bg-[#A81932] hover:bg-[#8F152A] shadow-xs transition-transform active:scale-[0.99] cursor-pointer'
          }`}
        >
          {!sessionInfo.isOpen
            ? 'Market Closed'
            : isQuoteUnavailable
            ? 'Quote Unavailable'
            : !currentUser.isVerified
            ? 'Complete Verification to Trade'
            : orderType === 'market'
            ? `Confirm ${tradeAction} ${lotSize > 0 ? lotSize : '—'} Lot(s) @ ${tradeAction === 'BUY' ? instrument.ask.toFixed(instrument.digits) : instrument.bid.toFixed(instrument.digits)}`
            : `Place ${tradeAction} ${orderType.toUpperCase()} ${lotSize > 0 ? lotSize : '—'} Lot(s) @ ${orderTargetPrice || '—'}`}
        </button>
      </div>

      {/* Feedback Toast */}
      {feedbackMessage && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            feedbackMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {feedbackMessage.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{feedbackMessage.text}</span>
        </div>
      )}

      {/* Active Positions for this instrument */}
      {activeInstrumentPositions.length > 0 && (
        <div className="bg-white rounded-2xl p-4 border border-[#E0E0E0] shadow-xs space-y-3">
          <div className="text-xs font-bold text-[#222222] uppercase tracking-wide">
            Open Positions for {instrument.symbol} ({activeInstrumentPositions.length})
          </div>
          {activeInstrumentPositions.map((pos) => {
            const isProfit = pos.pnl >= 0;
            return (
              <div key={pos.id} className="flex items-center justify-between p-3 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${pos.type === 'BUY' ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-800'}`}>
                      {pos.type} {pos.volume.toFixed(2)}
                    </span>
                    <span className="text-xs font-bold text-[#222222]">@ {pos.openPrice}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Live: {pos.currentPrice} · Open: {pos.openTime}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className={`text-sm font-bold tabular-nums ${isProfit ? 'text-emerald-600' : 'text-[#A81932]'}`}>
                    {isProfit ? '+' : ''}${pos.pnl.toFixed(2)}
                  </div>
                  <button
                    onClick={() => closePosition(pos.id)}
                    className="px-2.5 py-1 bg-white border border-[#E0E0E0] hover:bg-slate-100 text-[#222222] text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Order Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-xl border border-[#E0E0E0]">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#222222]">
                {orderType === 'market' ? 'Confirm Market Execution' : `Confirm ${orderType.toUpperCase()} Order`}
              </h3>
              <button onClick={() => setShowConfirmModal(false)} className="text-slate-400 hover:text-black cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="bg-[#F8F9FA] border border-[#E0E0E0] p-4 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Instrument:</span>
                <span className="font-bold text-[#222222]">{instrument.symbol} ({instrument.name})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Market Status:</span>
                <span className={`font-bold ${sessionInfo.isOpen ? 'text-emerald-600' : 'text-amber-700'}`}>
                  {sessionInfo.isOpen ? 'Session Open' : 'Session Closed'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Order Type:</span>
                <span className="font-bold text-[#222222] uppercase">
                  {orderType === 'market'
                    ? 'Market Execution'
                    : `${tradeAction} ${orderType.toUpperCase()}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Direction:</span>
                <span className={`font-bold ${tradeAction === 'BUY' ? 'text-blue-600' : 'text-[#A81932]'}`}>{tradeAction}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Volume:</span>
                <span className="font-bold text-[#222222]">{lotSize} lot(s)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{orderType === 'market' ? 'Execution Rate:' : 'Target Trigger Rate:'}</span>
                <span className="font-bold text-[#222222] tabular-nums">
                  {orderType === 'market'
                    ? (tradeAction === 'BUY' ? instrument.ask.toFixed(instrument.digits) : instrument.bid.toFixed(instrument.digits))
                    : orderTargetPrice}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Estimated Margin:</span>
                <span className="font-bold text-[#222222] tabular-nums">${estimatedMargin} USD</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl cursor-pointer"
              >
                Back
              </button>
              <button
                disabled={!sessionInfo.isOpen}
                onClick={handleExecuteOrder}
                className="flex-1 py-2.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
              >
                {orderType === 'market' ? 'Execute Trade' : 'Place Order'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
