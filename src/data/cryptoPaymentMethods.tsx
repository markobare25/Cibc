import React from 'react';

export interface CryptoPaymentMethod {
  id: 'btc' | 'usdt' | 'eth' | 'sol' | 'bnb';
  symbol: 'BTC' | 'USDT' | 'ETH' | 'SOL' | 'BNB';
  name: string;
  title: string;
  network: string;
  networkFullName: string;
  networkSubtitle: string;
  address: string;
  placeholder: string;
  renderLogo: (className?: string) => React.ReactNode;
}

export const CRYPTO_PAYMENT_METHODS: CryptoPaymentMethod[] = [
  {
    id: 'btc',
    symbol: 'BTC',
    name: 'Bitcoin',
    title: 'Bitcoin (BTC)',
    network: 'BTC',
    networkFullName: 'Bitcoin Network',
    networkSubtitle: 'Bitcoin Network · Instant transfer',
    address: 'bc1qucnw8wt7fmd8xqsjmlvzcjdh9lep0h0nh7qwkl',
    placeholder: 'Enter your Bitcoin (BTC) wallet address',
    renderLogo: (className = 'w-8 h-8') => (
      <svg viewBox="0 0 32 32" className={`${className} shrink-0 drop-shadow-xs`}>
        <circle cx="16" cy="16" r="16" fill="#F7931A" />
        <path
          d="M22.5 13.8c.3-2.1-1.3-3.2-3.5-3.9l.7-2.9-1.8-.4-.7 2.8c-.5-.1-1-.2-1.5-.3l.7-2.9-1.8-.4-.7 2.9c-.4-.1-.8-.2-1.2-.3l-2.4-.6-.5 1.9s1.3.3 1.3.3c.7.2.8.7.8 1.1l-.8 3.3c.1 0 .2 0 .3.1l-.3-.1-1.1 4.6c-.1.2-.3.6-.8.4 0 0-1.3-.3-1.3-.3l-.9 2 2.3.6c.4.1.9.2 1.3.3l-.7 3 1.8.4.7-2.9c.5.1 1 .2 1.5.3l-.7 2.9 1.8.4.7-2.9c3 .6 5.3.3 6.3-2.4.8-2.2 0-3.4-1.6-4.2 1.1-.3 2-1 2.2-2.4zm-4 5.3c-.6 2.2-4.3 1-5.5.7l1-3.9c1.2.3 5.1.9 4.5 3.2zm.5-5.4c-.5 2-3.6.9-4.6.7l.9-3.6c1 .3 4.2.8 3.7 2.9z"
          fill="#FFFFFF"
        />
      </svg>
    ),
  },
  {
    id: 'usdt',
    symbol: 'USDT',
    name: 'USDT',
    title: 'USDT (TRC-20)',
    network: 'TRC-20',
    networkFullName: 'Tron (TRC-20)',
    networkSubtitle: 'TRC-20 Network · Zero Fee',
    address: 'TRcAScpqDC3t4ZnCo5NTgLv7DstYrrVkwG',
    placeholder: 'Enter your Tron (TRC-20) wallet address',
    renderLogo: (className = 'w-8 h-8') => (
      <svg viewBox="0 0 32 32" className={`${className} shrink-0 drop-shadow-xs`}>
        <circle cx="16" cy="16" r="16" fill="#26A17B" />
        <path
          d="M17.9 14.8v-2.3h5.7V8.5H8.4v4h5.7v2.3c-4.4.2-7.8 1.1-7.8 2.2s3.4 2 7.8 2.2v6.3h3.8v-6.3c4.4-.2 7.8-1.1 7.8-2.2s-3.4-2-7.8-2.2zm0 3.5c-3.5.2-6.2-.4-6.2-1.3s2.7-1.5 6.2-1.3c3.5.2 6.2.4 6.2 1.3s-2.7 1.5-6.2 1.3z"
          fill="#FFFFFF"
        />
      </svg>
    ),
  },
  {
    id: 'eth',
    symbol: 'ETH',
    name: 'Ethereum',
    title: 'Ethereum (ERC-20)',
    network: 'ERC-20',
    networkFullName: 'Ethereum (ERC-20)',
    networkSubtitle: 'ERC-20 Network · Instant transfer',
    address: '0x56046EAd678F7f400BF8Cf9535E5C06Ba617561d',
    placeholder: 'Enter your Ethereum (ERC-20) wallet address',
    renderLogo: (className = 'w-8 h-8') => (
      <svg viewBox="0 0 32 32" className={`${className} shrink-0 drop-shadow-xs`}>
        <circle cx="16" cy="16" r="16" fill="#627EEA" />
        <g fill="#FFFFFF">
          <path d="M16 4l-.3.9v14.4l.3.3 6.7-3.9L16 4z" fillOpacity="0.6" />
          <path d="M16 4L9.3 15.7l6.7 3.9V4z" />
          <path d="M16 20.9l-.2.2v6.6l.2.6 6.7-9.4L16 20.9z" fillOpacity="0.6" />
          <path d="M16 28.3v-7.4L9.3 18.9l6.7 9.4z" />
          <path d="M16 19.6l6.7-3.9-6.7-3.1v7z" fillOpacity="0.2" />
          <path d="M9.3 15.7l6.7 3.9v-7l-6.7 3.1z" fillOpacity="0.6" />
        </g>
      </svg>
    ),
  },
  {
    id: 'sol',
    symbol: 'SOL',
    name: 'Solana',
    title: 'Solana (SOL)',
    network: 'SOL',
    networkFullName: 'Solana Network',
    networkSubtitle: 'Solana Network · Ultra Fast',
    address: 'A6dyHgvSZBywiWnZNiokAAeSXE6jRMFjP3aaFPxGidEj',
    placeholder: 'Enter your Solana (SOL) wallet address',
    renderLogo: (className = 'w-8 h-8') => (
      <svg viewBox="0 0 32 32" className={`${className} shrink-0 drop-shadow-xs`}>
        <circle cx="16" cy="16" r="16" fill="#141416" />
        <defs>
          <linearGradient id="solGradCommon" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#9945FF" />
            <stop offset="50%" stopColor="#14F195" />
            <stop offset="100%" stopColor="#00C2FF" />
          </linearGradient>
        </defs>
        <path
          d="M9.2 21.6c.1-.1.3-.2.5-.2h12.6c.3 0 .5.3.3.6l-1.9 2.4c-.1.1-.3.2-.5.2H7.6c-.3 0-.5-.3-.3-.6l1.9-2.4zm0-9.2c.1-.1.3-.2.5-.2h12.6c.3 0 .5.3.3.6l-1.9 2.4c-.1.1-.3.2-.5.2H7.6c-.3 0-.5-.3-.3-.6l1.9-2.4zm13.6 4.6c-.1.1-.3.2-.5.2H9.7c-.3 0-.5-.3-.3-.6l1.9-2.4c.1-.1.3-.2.5-.2h12.6c.3 0 .5.3.3.6l-1.8 2.4z"
          fill="url(#solGradCommon)"
        />
      </svg>
    ),
  },
  {
    id: 'bnb',
    symbol: 'BNB',
    name: 'BNB Smart Chain',
    title: 'BNB Smart Chain (BEP-20)',
    network: 'BEP-20',
    networkFullName: 'BNB Smart Chain (BEP-20)',
    networkSubtitle: 'BNB Smart Chain · Low Gas',
    address: '0x56046EAd678F7f400BF8Cf9535E5C06Ba617561d',
    placeholder: 'Enter your BNB Smart Chain (BEP-20) wallet address',
    renderLogo: (className = 'w-8 h-8') => (
      <svg viewBox="0 0 32 32" className={`${className} shrink-0 drop-shadow-xs`}>
        <circle cx="16" cy="16" r="16" fill="#F3BA2F" />
        <path
          d="M16 7.5l3.2 3.2-3.2 3.2-3.2-3.2L16 7.5zm-5.7 5.7l3.2 3.2-3.2 3.2-3.2-3.2 3.2-3.2zm11.4 0l3.2 3.2-3.2 3.2-3.2-3.2 3.2-3.2zm-5.7 5.7l3.2 3.2-3.2 3.2-3.2-3.2 3.2-3.2zm-1.8-4l1.8-1.8 1.8 1.8-1.8 1.8-1.8-1.8z"
          fill="#FFFFFF"
        />
      </svg>
    ),
  },
];
