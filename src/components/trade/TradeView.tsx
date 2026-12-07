import React, { useState, useMemo } from 'react';
import { useTrading } from '../../context/TradingContext';
import { InstrumentIcon } from '../common/InstrumentIcon';
import { MiniSparkline } from '../common/MiniSparkline';
import {
  Search,
  Pencil,
  Star,
  X,
  AlertTriangle
} from 'lucide-react';
import { getMarketSessionInfo } from '../../utils/marketHours';

export const TradeView: React.FC = () => {
  const {
    instruments,
    setSelectedInstrument,
    toggleFavorite,
    feedStatus,
    feedDetails,
  } = useTrading();

  const [activeCategory, setActiveCategory] = useState<'favorites' | 'most_traded' | 'top_movers' | 'majors'>('favorites');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isEditingFavorites, setIsEditingFavorites] = useState(false);

  // Filter instruments based on tabs and search query
  const filteredInstruments = useMemo(() => {
    let list = [...instruments];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return list.filter(
        (i) => i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q)
      );
    }

    if (activeCategory === 'favorites') {
      list = list.filter((i) => i.isFavorite);
    } else if (activeCategory === 'most_traded') {
      const topSymbols = ['BTC', 'XAU/USD', 'XAG/USD', 'EUR/USD', 'AUD/USD', 'USTEC', 'USOIL', 'AAPL', 'NVDA'];
      list = list.filter((i) => topSymbols.includes(i.symbol));
    } else if (activeCategory === 'top_movers') {
      list = list.sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h));
    } else if (activeCategory === 'majors') {
      const majorSymbols = [
        'EUR/USD',
        'GBP/USD',
        'USD/JPY',
        'AUD/USD',
        'USD/CAD',
        'NZD/USD',
        'USD/CHF',
        'XAU/USD',
        'XAG/USD',
        'USTEC',
      ];
      list = list.filter((i) => majorSymbols.includes(i.symbol));
    }

    return list;
  }, [instruments, activeCategory, searchQuery]);

  return (
    <div className="space-y-4 pb-20 select-none">
      {/* Live Market Feed Status Warning Banner (only shown when delayed or unavailable) */}
      {(feedStatus === 'reconnecting' || feedStatus === 'unavailable') && (
        <div className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
          feedStatus === 'unavailable'
            ? 'bg-red-50 border-red-200 text-red-800'
            : 'bg-amber-50 border-amber-200 text-amber-800'
        }`}>
          <AlertTriangle size={15} className="shrink-0" />
          <span>
            {feedStatus === 'unavailable'
              ? 'Market quotes unavailable — live feed paused.'
              : feedDetails || 'Reconnecting to live market feed — quotes may be delayed.'}
          </span>
        </div>
      )}

      {/* Search Input Bar if searching */}
      {isSearching && (
        <div className="relative animate-fadeIn">
          <input
            type="text"
            placeholder="Search symbols or names (e.g. BTC, Gold, Silver, AUD, EUR)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
            className="w-full pl-9 pr-8 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-sm text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
          />
          <Search size={16} className="absolute left-3 top-3.5 text-slate-400" />
          <button
            onClick={() => {
              setIsSearching(false);
              setSearchQuery('');
            }}
            className="absolute right-3 top-3 text-slate-400 hover:text-black cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Tabs Row */}
      <div className="flex items-center justify-between border-b border-[#E0E0E0] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-6 text-sm font-bold whitespace-nowrap">
          <button
            onClick={() => {
              setActiveCategory('favorites');
              setIsSearching(false);
            }}
            className={`pb-2.5 relative transition-colors cursor-pointer ${
              activeCategory === 'favorites' && !isSearching ? 'text-[#A81932]' : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            Favorites
            {activeCategory === 'favorites' && !isSearching && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A81932] rounded-full" />
            )}
          </button>

          <button
            onClick={() => {
              setActiveCategory('most_traded');
              setIsSearching(false);
            }}
            className={`pb-2.5 relative transition-colors cursor-pointer ${
              activeCategory === 'most_traded' && !isSearching ? 'text-[#A81932]' : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            Most traded
            {activeCategory === 'most_traded' && !isSearching && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A81932] rounded-full" />
            )}
          </button>

          <button
            onClick={() => {
              setActiveCategory('top_movers');
              setIsSearching(false);
            }}
            className={`pb-2.5 relative transition-colors cursor-pointer ${
              activeCategory === 'top_movers' && !isSearching ? 'text-[#A81932]' : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            Top Movers
            {activeCategory === 'top_movers' && !isSearching && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A81932] rounded-full" />
            )}
          </button>

          <button
            onClick={() => {
              setActiveCategory('majors');
              setIsSearching(false);
            }}
            className={`pb-2.5 relative transition-colors cursor-pointer ${
              activeCategory === 'majors' && !isSearching ? 'text-[#A81932]' : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            Majors
            {activeCategory === 'majors' && !isSearching && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A81932] rounded-full" />
            )}
          </button>
        </div>

        {/* Search trigger icon */}
        <button
          onClick={() => setIsSearching(!isSearching)}
          className={`p-2 transition-colors cursor-pointer ${isSearching ? 'text-[#A81932]' : 'text-slate-600 hover:text-black'}`}
        >
          <Search size={20} />
        </button>
      </div>

      {/* Sub-bar: "Sorted manually" + "Edit [pencil]" */}
      <div className="flex items-center gap-2 pt-1">
        <span className="px-3 py-1 bg-[#F8F9FA] border border-[#E0E0E0] text-slate-700 text-xs font-semibold rounded-full">
          Sorted manually
        </span>
        <button
          onClick={() => setIsEditingFavorites(!isEditingFavorites)}
          className="flex items-center gap-1 px-3 py-1 bg-[#F8F9FA] border border-[#E0E0E0] hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-full transition-colors cursor-pointer"
        >
          <span>{isEditingFavorites ? 'Done' : 'Edit'}</span>
          <Pencil size={12} />
        </button>
      </div>

      {/* Instrument List */}
      <div className="bg-white rounded-2xl border border-[#E0E0E0] overflow-hidden shadow-2xs divide-y divide-[#E0E0E0]">
        {filteredInstruments.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            No instruments found for this category.
          </div>
        ) : (
          filteredInstruments.map((inst) => {
            const isUp = inst.change24h >= 0;
            const isUnavailable = inst.price <= 0 || Boolean(inst.isUnavailable);
            const isLive = inst.isMarketOpen !== undefined
              ? inst.isMarketOpen
              : getMarketSessionInfo(inst.symbol, inst.category).isOpen;
            const updatedStr = inst.lastUpdated
              ? new Date(inst.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
              : null;

            return (
              <div
                key={inst.symbol}
                onClick={() => {
                  if (!isEditingFavorites) {
                    setSelectedInstrument(inst);
                  }
                }}
                className="flex items-center justify-between px-4 py-3.5 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
              >
                {/* Left: Icon, Symbol, Classification III, Full Name */}
                <div className="flex items-center gap-3">
                  {isEditingFavorites && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(inst.symbol);
                      }}
                      className="text-[#A81932] hover:scale-110 transition-transform cursor-pointer"
                    >
                      <Star size={18} fill={inst.isFavorite ? '#A81932' : 'none'} color="#A81932" />
                    </button>
                  )}

                  <InstrumentIcon symbol={inst.symbol} size={22} className="w-10 h-10" />

                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm text-[#222222]">{inst.symbol}</span>
                      <span className="text-[10px] font-extrabold text-[#A81932] tracking-tighter">
                        III
                      </span>
                      {isUnavailable ? (
                        <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded-full">
                          {feedStatus === 'connecting' ? 'Loading' : 'Delayed'}
                        </span>
                      ) : isLive ? (
                        <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded-full inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Live
                        </span>
                      ) : (
                        <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded-full">
                          Closed
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 font-normal truncate max-w-[140px] sm:max-w-[200px]">
                      {inst.name}
                    </div>
                  </div>
                </div>

                {/* Middle: Mini live sparkline chart */}
                <div className="hidden sm:block">
                  <MiniSparkline data={inst.sparkline} isPositive={isUp} width={76} height={26} />
                </div>

                {/* Right: Current Price + Percentage change + Timestamp */}
                <div className="text-right">
                  <div className="text-sm font-bold text-[#222222] tabular-nums">
                    {isUnavailable ? '—' : inst.price.toFixed(inst.digits)}
                  </div>
                  <div
                    className={`text-xs font-semibold flex items-center justify-end gap-0.5 mt-0.5 ${
                      isUnavailable ? 'text-slate-400' : isUp ? 'text-[#2563EB]' : 'text-[#A81932]'
                    }`}
                  >
                    {!isUnavailable ? (
                      <>
                        <span>{isUp ? '↑' : '↓'}</span>
                        <span className="tabular-nums">{Math.abs(inst.change24h)}%</span>
                      </>
                    ) : (
                      <span>Unavailable</span>
                    )}
                  </div>
                  {updatedStr && !isUnavailable && (
                    <div className="text-[9px] text-slate-400 tabular-nums mt-0.5">
                      {updatedStr}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
