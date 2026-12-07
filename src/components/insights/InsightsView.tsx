import React, { useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import { InstrumentIcon } from '../common/InstrumentIcon';
import { MiniSparkline } from '../common/MiniSparkline';
import { TradingSignal } from '../../types';
import { X } from 'lucide-react';

export const InsightsView: React.FC = () => {
  const {
    instruments,
    signals,
    events,
    setSelectedInstrument,
    setActiveTab,
  } = useTrading();

  const [selectedSignal, setSelectedSignal] = useState<TradingSignal | null>(null);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [showAllMovers, setShowAllMovers] = useState(false);

  // Top movers sorted by absolute change
  const topMovers = [...instruments].sort(
    (a, b) => Math.abs(b.change24h) - Math.abs(a.change24h)
  );

  return (
    <div className="space-y-6 pb-20 select-none">
      {/* SECTION 1: TOP MOVERS */}
      <div>
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">TOP MOVERS</h2>
          <button
            onClick={() => setShowAllMovers(!showAllMovers)}
            className="text-xs font-bold text-[#A81932] hover:underline cursor-pointer"
          >
            {showAllMovers ? 'Show less' : 'Show more'}
          </button>
        </div>

        {/* Horizontally scrollable mover cards */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 overflow-x-auto no-scrollbar pb-1">
          {(showAllMovers ? topMovers : topMovers.slice(0, 6)).map((inst) => {
            const isUp = inst.change24h >= 0;
            return (
              <div
                key={inst.symbol}
                onClick={() => {
                  setSelectedInstrument(inst);
                  setActiveTab('trade');
                }}
                className="bg-white rounded-2xl p-3.5 border border-[#E0E0E0] flex flex-col justify-between min-w-[110px] cursor-pointer hover:border-[#A81932] hover:shadow-xs transition-all shadow-2xs"
              >
                <div className="flex items-center gap-2 mb-2">
                  <InstrumentIcon symbol={inst.symbol} size={18} className="w-7 h-7" />
                  <span className="font-extrabold text-xs text-[#222222]">{inst.symbol}</span>
                </div>

                <div className="my-1">
                  <MiniSparkline data={inst.sparkline} isPositive={isUp} width={64} height={20} />
                </div>

                <div className="mt-2">
                  <div className="text-xs font-bold text-[#222222] tabular-nums">
                    {inst.price.toFixed(inst.digits)}
                  </div>
                  <div
                    className={`text-[11px] font-semibold flex items-center gap-0.5 mt-0.5 ${
                      isUp ? 'text-[#2563EB]' : 'text-[#A81932]'
                    }`}
                  >
                    <span>{isUp ? '↑' : '↓'}</span>
                    <span className="tabular-nums">{Math.abs(inst.change24h)}%</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: TRADING SIGNALS */}
      <div>
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">TRADING SIGNALS</h2>
          <button
            onClick={() => setSelectedSignal(signals[0])}
            className="text-xs font-bold text-[#A81932] hover:underline cursor-pointer"
          >
            Show more
          </button>
        </div>

        {/* Signal cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {signals.map((sig) => {
            const isUp = sig.direction === 'Upside';
            return (
              <div
                key={sig.id}
                onClick={() => setSelectedSignal(sig)}
                className="bg-white rounded-2xl p-4 border border-[#E0E0E0] hover:border-[#A81932] hover:shadow-xs transition-all cursor-pointer shadow-2xs space-y-3"
              >
                {/* Signal Top Info */}
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-[#222222] text-sm">{sig.symbol}</span>
                    <span className="px-2 py-0.5 bg-[#F8F9FA] border border-[#E0E0E0] text-slate-600 rounded text-[11px] font-semibold">
                      {sig.timeframe}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400">{sig.timestamp.split('2026 ')[1] || '14:29'}</span>
                </div>

                <div className="text-[10px] text-slate-400">{sig.timestamp}</div>

                {/* Subtitle / Indicators legend */}
                <div className="flex items-center justify-between text-[9px] text-slate-400 pt-1 border-t border-[#E0E0E0]">
                  <div className="flex items-center gap-2">
                    <span className="text-[#A81932] font-bold">▪ MA 20 + BB</span>
                    <span className="text-blue-500 font-bold">▪ MA 50</span>
                  </div>
                  <span>Research © 2026 CIBCMARKETS Analytics</span>
                </div>

                {/* Interactive Chart Graphic */}
                <div className="h-28 w-full bg-[#FAFAFA] rounded-xl border border-[#E0E0E0] relative overflow-hidden p-2 flex items-center justify-center">
                  <svg className="w-full h-full" viewBox="0 0 280 90">
                    <line x1="10" y1="18" x2="270" y2="18" stroke="#16A34A" strokeWidth="1.5" />
                    <text x="210" y="14" fill="#16A34A" fontSize="9" fontWeight="bold">
                      {sig.targetLevel}
                    </text>

                    <line x1="10" y1="48" x2="270" y2="48" stroke="#2563EB" strokeWidth="1.5" />
                    <text x="210" y="44" fill="#2563EB" fontSize="9" fontWeight="bold">
                      {sig.pivotLevel}
                    </text>

                    <line x1="10" y1="78" x2="270" y2="78" stroke="#A81932" strokeWidth="1.5" />
                    <text x="210" y="74" fill="#A81932" fontSize="9" fontWeight="bold">
                      {sig.supportLevel}
                    </text>

                    {isUp ? (
                      <path
                        d="M 15 70 Q 60 75 90 60 T 150 55 T 190 40 T 225 22"
                        fill="none"
                        stroke="#1E293B"
                        strokeWidth="1.8"
                      />
                    ) : (
                      <path
                        d="M 15 25 Q 60 20 90 35 T 150 45 T 190 60 T 225 76"
                        fill="none"
                        stroke="#1E293B"
                        strokeWidth="1.8"
                      />
                    )}

                    {isUp ? (
                      <path
                        d="M 225 22 L 245 10 M 245 10 L 235 12 M 245 10 L 243 20"
                        fill="none"
                        stroke="#2563EB"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <path
                        d="M 225 76 L 245 85 M 245 85 L 235 83 M 245 85 L 243 75"
                        fill="none"
                        stroke="#A81932"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </svg>
                </div>

                {/* Headline summary */}
                <div className="text-xs font-semibold text-[#222222] line-clamp-1">
                  {sig.headline}
                </div>

                {/* Footer badge */}
                <div className="flex items-center justify-between pt-1">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded ${
                      isUp ? 'bg-[#2563EB] text-white' : 'bg-[#A81932] text-white'
                    }`}
                  >
                    <span>{isUp ? '↑' : '↓'}</span>
                    <span>{sig.bias}</span>
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">14:29</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: UPCOMING EVENTS */}
      <div>
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">UPCOMING EVENTS</h2>
          <button
            onClick={() => setShowAllEvents(!showAllEvents)}
            className="text-xs font-bold text-[#A81932] hover:underline cursor-pointer"
          >
            {showAllEvents ? 'Show less' : 'Show more'}
          </button>
        </div>

        {/* Economic Events List */}
        <div className="bg-white rounded-2xl border border-[#E0E0E0] overflow-hidden shadow-2xs divide-y divide-[#E0E0E0]">
          {(showAllEvents ? events : events.slice(0, 3)).map((ev) => (
            <div key={ev.id} className="p-4 hover:bg-[#F8F9FA] transition-colors">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-[#E0E0E0] flex items-center justify-center bg-slate-50 mt-0.5">
                  {ev.countryCode === 'US' ? (
                    <span className="text-xs font-extrabold text-blue-900">🇺🇸</span>
                  ) : (
                    <span className="text-xs font-extrabold text-blue-900">🇪🇺</span>
                  )}
                </div>

                <div className="flex-1">
                  <div className="text-sm font-bold text-[#222222] leading-snug">
                    {ev.title}
                  </div>

                  <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">{ev.countryCode}</span>

                    <div className="flex items-center gap-0.5">
                      <span className="w-1 h-3 rounded-full bg-[#A81932]" />
                      <span className="w-1 h-3 rounded-full bg-[#A81932]" />
                      <span
                        className={`w-1 h-3 rounded-full ${
                          ev.impact === 'high' ? 'bg-[#A81932]' : 'bg-slate-200'
                        }`}
                      />
                    </div>

                    <span className="text-slate-400">·</span>
                    <span className="font-medium text-slate-600">
                      {ev.time} — {ev.countdown}
                    </span>
                  </div>

                  {ev.forecast && (
                    <div className="flex items-center gap-4 mt-2 text-[11px] text-slate-500">
                      <span>Forecast: <strong className="text-[#222222]">{ev.forecast}</strong></span>
                      <span>Previous: <strong className="text-[#222222]">{ev.previous}</strong></span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Signal Detailed Modal */}
      {selectedSignal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl border border-[#E0E0E0]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-bold text-base text-[#222222]">{selectedSignal.symbol} Signal</span>
                <span className="px-2 py-0.5 bg-[#F8F9FA] border border-[#E0E0E0] text-xs font-semibold rounded">{selectedSignal.timeframe}</span>
              </div>
              <button onClick={() => setSelectedSignal(null)} className="text-slate-400 hover:text-black cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="bg-[#F8F9FA] border border-[#E0E0E0] p-4 rounded-xl space-y-2 text-xs">
              <div className="font-bold text-[#222222] text-sm">{selectedSignal.headline}</div>
              <p className="text-slate-600 leading-relaxed">{selectedSignal.summary}</p>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E0E0E0] mt-2">
                <div>
                  <span className="text-slate-400 block text-[10px]">Pivot</span>
                  <span className="font-bold text-blue-600 tabular-nums">{selectedSignal.pivotLevel}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Resistance / Target</span>
                  <span className="font-bold text-emerald-600 tabular-nums">{selectedSignal.targetLevel}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Support</span>
                  <span className="font-bold text-[#A81932] tabular-nums">{selectedSignal.supportLevel}</span>
                </div>
              </div>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900">
              Disclaimer: Market analysis provided for educational and analytical purposes. Past performance is not indicative of future outcomes.
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedSignal(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const inst = instruments.find((i) => i.symbol === selectedSignal.symbol);
                  if (inst) {
                    setSelectedInstrument(inst);
                    setActiveTab('trade');
                    setSelectedSignal(null);
                  }
                }}
                className="flex-1 py-2.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl cursor-pointer shadow-xs"
              >
                Trade {selectedSignal.symbol}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
