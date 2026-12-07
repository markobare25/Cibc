import React from 'react';
import {
  Bitcoin,
  Droplets,
  Flame,
  Sparkles
} from 'lucide-react';

interface Props {
  symbol: string;
  className?: string;
  size?: number;
}

export const InstrumentIcon: React.FC<Props> = ({ symbol, className = 'w-9 h-9', size = 20 }) => {
  const s = symbol.toUpperCase();

  if (s === 'BTC' || s.startsWith('BTC')) {
    return (
      <div className={`${className} rounded-full bg-[#F7931A] text-white flex items-center justify-center font-bold shrink-0 shadow-xs`}>
        <Bitcoin size={size} />
      </div>
    );
  }

  if (s === 'ETH' || s.startsWith('ETH')) {
    return (
      <div className={`${className} rounded-full bg-[#627EEA] text-white flex items-center justify-center font-bold shrink-0 shadow-xs`}>
        <span className="text-xs font-mono font-bold">Ξ</span>
      </div>
    );
  }

  if (s === 'AAPL') {
    return (
      <div className={`${className} rounded-full bg-black text-white flex items-center justify-center font-bold shrink-0 shadow-xs`}>
        <svg viewBox="0 0 170 170" width={size} height={size} fill="currentColor">
          <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.69-3.08-7.74-7.89-12.14-14.42-6.53-9.7-11.66-20.73-15.38-33.09-3.73-12.36-5.59-24.28-5.59-35.76 0-14.53 3.63-26.79 10.89-36.78 7.26-10 16.5-15.11 27.71-15.34 5.35 0 11.16 1.45 17.43 4.35 6.27 2.91 10.05 4.39 11.34 4.45 1.51-.06 5.56-1.59 12.14-4.58 6.58-2.99 12.3-4.32 17.16-3.99 12.87.65 23.36 5.51 31.47 14.59-11.23 6.86-16.71 16.27-16.44 28.24.27 9.49 3.82 17.44 10.66 23.86 6.84 6.42 15.05 10.08 24.63 10.99-2.22 6.64-4.87 13.43-7.95 20.37zM119.22 31.84c0-7.39 2.65-14.4 7.95-21.03 5.3-6.63 11.95-10.81 19.95-12.54.54 1.41.81 2.88.81 4.41 0 7.39-2.8 14.37-8.4 20.94-5.6 6.57-12.37 10.66-20.31 12.28z" />
        </svg>
      </div>
    );
  }

  if (s === 'USOIL') {
    return (
      <div className={`${className} rounded-full bg-[#18181B] text-white flex items-center justify-center shrink-0 shadow-xs`}>
        <Droplets size={size - 2} className="text-amber-400" />
      </div>
    );
  }

  if (s === 'XAU/USD' || s.includes('XAU') || s.includes('GOLD')) {
    return (
      <div className={`${className} rounded-full bg-gradient-to-tr from-amber-600 via-yellow-400 to-amber-200 text-black flex items-center justify-center font-bold shrink-0 shadow-xs`}>
        <Flame size={size - 2} className="text-amber-900 fill-amber-900" />
      </div>
    );
  }

  if (s === 'XAG/USD' || s.includes('XAG') || s.includes('SILVER')) {
    return (
      <div className={`${className} rounded-full bg-gradient-to-tr from-slate-500 via-slate-300 to-slate-100 text-slate-900 flex items-center justify-center font-bold shrink-0 shadow-xs border border-slate-300`}>
        <Sparkles size={size - 3} className="text-slate-700" />
      </div>
    );
  }

  if (s.startsWith('EUR')) {
    return (
      <div className={`${className} rounded-full bg-[#003399] text-[#FFCC00] flex items-center justify-center font-black text-xs shrink-0 shadow-xs`}>
        <span>€</span>
      </div>
    );
  }

  if (s.startsWith('AUD')) {
    return (
      <div className={`${className} rounded-full bg-[#012169] text-white flex items-center justify-center font-extrabold text-[10px] shrink-0 shadow-xs`}>
        <span>A$</span>
      </div>
    );
  }

  if (s.startsWith('NZD')) {
    return (
      <div className={`${className} rounded-full bg-[#00247D] text-white flex items-center justify-center font-extrabold text-[10px] shrink-0 shadow-xs`}>
        <span>NZ$</span>
      </div>
    );
  }

  if (s === 'USD/CAD') {
    return (
      <div className={`${className} rounded-full bg-[#D80621] text-white flex items-center justify-center font-extrabold text-[10px] shrink-0 shadow-xs`}>
        <span>C$</span>
      </div>
    );
  }

  if (s === 'USD/CHF' || s.startsWith('CHF')) {
    return (
      <div className={`${className} rounded-full bg-[#D52B1E] text-white flex items-center justify-center font-black text-[10px] shrink-0 shadow-xs`}>
        <span>CHF</span>
      </div>
    );
  }

  if (s.includes('GBP')) {
    return (
      <div className={`${className} rounded-full bg-[#1A365D] text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden shadow-xs relative`}>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-full h-1 bg-red-600"></div>
          <div className="h-full w-1 bg-red-600 absolute"></div>
          <div className="text-[10px] font-black z-10 text-white drop-shadow">£</div>
        </div>
      </div>
    );
  }

  if (s.includes('JPY')) {
    return (
      <div className={`${className} rounded-full bg-white border border-gray-200 text-red-600 flex items-center justify-center shrink-0 shadow-xs`}>
        <div className="w-4 h-4 rounded-full bg-red-600"></div>
      </div>
    );
  }

  if (s.includes('USD') || s.includes('USTEC')) {
    return (
      <div className={`${className} rounded-full bg-[#1E3A8A] text-white flex items-center justify-center font-bold text-xs shrink-0 relative overflow-hidden shadow-xs`}>
        <div className="w-full h-full flex flex-col justify-between py-1 px-0.5">
          <div className="w-full h-1 bg-red-500 rounded-full"></div>
          <div className="w-full h-1 bg-white rounded-full"></div>
          <div className="w-full h-1 bg-red-500 rounded-full"></div>
        </div>
        <span className="absolute text-[9px] font-extrabold text-white">US</span>
      </div>
    );
  }

  if (s === 'NVDA') {
    return (
      <div className={`${className} rounded-full bg-[#76B900] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs`}>
        <span className="text-[10px] font-extrabold tracking-tighter">NV</span>
      </div>
    );
  }

  if (s === 'AMD') {
    return (
      <div className={`${className} rounded-full bg-black text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs`}>
        <span className="text-[10px] font-extrabold text-emerald-400">AMD</span>
      </div>
    );
  }

  if (s === 'BEKE' || s === 'LI') {
    return (
      <div className={`${className} rounded-full bg-[#2563EB] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs`}>
        <span className="text-[10px] font-bold">{s}</span>
      </div>
    );
  }

  // Default fallback
  return (
    <div className={`${className} rounded-full bg-slate-100 text-slate-800 flex items-center justify-center font-bold text-xs shrink-0 border border-slate-200 shadow-xs`}>
      <span>{symbol.slice(0, 3)}</span>
    </div>
  );
};
