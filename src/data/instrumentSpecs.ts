/**
 * Institutional MT5-Style Instrument Specifications & P/L Calculation Engine
 * 
 * Provides discrete trading specifications for every instrument:
 * - contractSize
 * - tickSize & tickValue
 * - profitCurrency & marginCurrency
 * - minimumLot, maximumLot, lotStep
 * - priceDecimals (digits)
 * - leverage & marginRate
 * - calculationMode (Crypto, Forex, CFD, Commodity, Index, Stock)
 */

export type CalculationMode = 'Crypto' | 'Forex' | 'CFD' | 'Commodity' | 'Index' | 'Stock';

export interface InstrumentSpec {
  symbol: string;
  name: string;
  category: 'crypto' | 'forex' | 'indices' | 'commodities' | 'stocks';
  calculationMode: CalculationMode;
  contractSize: number;
  tickSize: number;
  tickValue: number; // Monetary value of 1 tick in profitCurrency for 1 standard lot
  profitCurrency: string;
  marginCurrency: string;
  minimumLot: number;
  maximumLot: number;
  lotStep: number;
  priceDecimals: number;
  leverage: number; // e.g. 2000 for 1:2000, 200 for 1:200, 20 for 1:20
  marginRate: number; // 1 / leverage
}

export interface RateMap {
  usdJpy?: number;
  eurUsd?: number;
  gbpUsd?: number;
  usdCad?: number;
  usdChf?: number;
  audUsd?: number;
  nzdUsd?: number;
}

export const INSTRUMENT_SPECS: Record<string, InstrumentSpec> = {
  // 1. BTC (1 lot = 1 BTC)
  'BTC': {
    symbol: 'BTC',
    name: 'Bitcoin vs US Dollar',
    category: 'crypto',
    calculationMode: 'Crypto',
    contractSize: 1, // 1 lot = 1 BTC
    tickSize: 0.01,
    tickValue: 0.01, // 0.01 * 1 = $0.01 USD per tick for 1 lot ($1 move = $1 / lot)
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 2,
    leverage: 200, // 1:200 institutional crypto leverage
    marginRate: 0.005,
  },
  // 2. ETH/USD (1 lot = 1 ETH)
  'ETH/USD': {
    symbol: 'ETH/USD',
    name: 'Ethereum vs US Dollar',
    category: 'crypto',
    calculationMode: 'Crypto',
    contractSize: 1, // 1 lot = 1 ETH
    tickSize: 0.01,
    tickValue: 0.01, // 0.01 * 1 = $0.01 USD per tick for 1 lot
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 2,
    leverage: 200, // 1:200 crypto leverage
    marginRate: 0.005,
  },
  // 3. XAU/USD (Gold - 1 lot = 100 troy ounces)
  'XAU/USD': {
    symbol: 'XAU/USD',
    name: 'Gold vs US Dollar',
    category: 'commodities',
    calculationMode: 'CFD',
    contractSize: 100, // 1 lot = 100 troy oz
    tickSize: 0.01,
    tickValue: 1.00, // 0.01 * 100 = $1.00 USD per tick for 1 lot ($1 move = $100 / lot)
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 2,
    leverage: 2000, // 1:2000 leverage
    marginRate: 0.0005,
  },
  // 4. EUR/USD (1 lot = 100,000 EUR)
  'EUR/USD': {
    symbol: 'EUR/USD',
    name: 'Euro vs US Dollar',
    category: 'forex',
    calculationMode: 'Forex',
    contractSize: 100000, // 100,000 units
    tickSize: 0.00001,
    tickValue: 1.00, // 0.00001 * 100,000 = $1.00 USD per tick for 1 lot (1 pip = $10)
    profitCurrency: 'USD',
    marginCurrency: 'EUR',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 5,
    leverage: 2000, // 1:2000 leverage
    marginRate: 0.0005,
  },
  // 5. GBP/USD (1 lot = 100,000 GBP)
  'GBP/USD': {
    symbol: 'GBP/USD',
    name: 'Great Britain Pound vs US Dollar',
    category: 'forex',
    calculationMode: 'Forex',
    contractSize: 100000,
    tickSize: 0.00001,
    tickValue: 1.00, // 0.00001 * 100,000 = $1.00 USD per tick for 1 lot
    profitCurrency: 'USD',
    marginCurrency: 'GBP',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 5,
    leverage: 2000,
    marginRate: 0.0005,
  },
  // 6. USD/JPY (1 lot = 100,000 USD)
  'USD/JPY': {
    symbol: 'USD/JPY',
    name: 'US Dollar vs Japanese Yen',
    category: 'forex',
    calculationMode: 'Forex',
    contractSize: 100000,
    tickSize: 0.001,
    tickValue: 100.0, // 0.001 * 100,000 = 100 JPY per tick (1 pip = 1,000 JPY)
    profitCurrency: 'JPY',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 3,
    leverage: 2000,
    marginRate: 0.0005,
  },
  // 7. CHF/JPY (1 lot = 100,000 CHF)
  'CHF/JPY': {
    symbol: 'CHF/JPY',
    name: 'Swiss Franc vs Japanese Yen',
    category: 'forex',
    calculationMode: 'Forex',
    contractSize: 100000,
    tickSize: 0.001,
    tickValue: 100.0, // 100 JPY per tick
    profitCurrency: 'JPY',
    marginCurrency: 'CHF',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 3,
    leverage: 2000,
    marginRate: 0.0005,
  },
  // 8. USOIL (Crude Oil - 1 lot = 1,000 barrels)
  'USOIL': {
    symbol: 'USOIL',
    name: 'Crude Oil',
    category: 'commodities',
    calculationMode: 'Commodity',
    contractSize: 1000, // 1,000 barrels
    tickSize: 0.01,
    tickValue: 10.00, // 0.01 * 1,000 = $10.00 USD per tick ($1 move = $1,000 / lot)
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 3,
    leverage: 200,
    marginRate: 0.005,
  },
  // 9. USTEC (US Tech 100 Index - 1 lot = 10 contracts)
  'USTEC': {
    symbol: 'USTEC',
    name: 'US Tech 100 Index',
    category: 'indices',
    calculationMode: 'Index',
    contractSize: 10,
    tickSize: 0.10,
    tickValue: 1.00, // 0.10 * 10 = $1.00 USD per tick (1 point move = $10 / lot)
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 2,
    leverage: 200,
    marginRate: 0.005,
  },
  // 10. AAPL (Apple - 1 lot = 100 shares)
  'AAPL': {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    category: 'stocks',
    calculationMode: 'Stock',
    contractSize: 100, // 100 shares
    tickSize: 0.01,
    tickValue: 1.00, // $1 move = $100 / lot
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 2,
    leverage: 20, // 1:20 equity leverage
    marginRate: 0.05,
  },
  // 11. NVDA (NVIDIA - 1 lot = 100 shares)
  'NVDA': {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    category: 'stocks',
    calculationMode: 'Stock',
    contractSize: 100,
    tickSize: 0.01,
    tickValue: 1.00,
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 2,
    leverage: 20,
    marginRate: 0.05,
  },
  // 12. AMD (AMD - 1 lot = 100 shares)
  'AMD': {
    symbol: 'AMD',
    name: 'Advanced Micro Devices',
    category: 'stocks',
    calculationMode: 'Stock',
    contractSize: 100,
    tickSize: 0.01,
    tickValue: 1.00,
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 2,
    leverage: 20,
    marginRate: 0.05,
  },
  // 13. BEKE (KE Holdings - 1 lot = 100 shares)
  'BEKE': {
    symbol: 'BEKE',
    name: 'KE Holdings Inc.',
    category: 'stocks',
    calculationMode: 'Stock',
    contractSize: 100,
    tickSize: 0.01,
    tickValue: 1.00,
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 2,
    leverage: 20,
    marginRate: 0.05,
  },
  // 14. LI (Li Auto - 1 lot = 100 shares)
  'LI': {
    symbol: 'LI',
    name: 'Li Auto Inc.',
    category: 'stocks',
    calculationMode: 'Stock',
    contractSize: 100,
    tickSize: 0.01,
    tickValue: 1.00,
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 2,
    leverage: 20,
    marginRate: 0.05,
  },
  // 15. AUD/USD (1 lot = 100,000 AUD)
  'AUD/USD': {
    symbol: 'AUD/USD',
    name: 'Australian Dollar vs US Dollar',
    category: 'forex',
    calculationMode: 'Forex',
    contractSize: 100000,
    tickSize: 0.00001,
    tickValue: 1.00,
    profitCurrency: 'USD',
    marginCurrency: 'AUD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 5,
    leverage: 2000,
    marginRate: 0.0005,
  },
  // 16. XAG/USD (Silver - 1 lot = 5,000 troy oz)
  'XAG/USD': {
    symbol: 'XAG/USD',
    name: 'Silver vs US Dollar',
    category: 'commodities',
    calculationMode: 'CFD',
    contractSize: 5000,
    tickSize: 0.001,
    tickValue: 5.00,
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 3,
    leverage: 2000,
    marginRate: 0.0005,
  },
  // 17. USD/CAD (1 lot = 100,000 USD)
  'USD/CAD': {
    symbol: 'USD/CAD',
    name: 'US Dollar vs Canadian Dollar',
    category: 'forex',
    calculationMode: 'Forex',
    contractSize: 100000,
    tickSize: 0.00001,
    tickValue: 1.00,
    profitCurrency: 'CAD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 5,
    leverage: 2000,
    marginRate: 0.0005,
  },
  // 18. NZD/USD (1 lot = 100,000 NZD)
  'NZD/USD': {
    symbol: 'NZD/USD',
    name: 'New Zealand Dollar vs US Dollar',
    category: 'forex',
    calculationMode: 'Forex',
    contractSize: 100000,
    tickSize: 0.00001,
    tickValue: 1.00,
    profitCurrency: 'USD',
    marginCurrency: 'NZD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 5,
    leverage: 2000,
    marginRate: 0.0005,
  },
  // 19. USD/CHF (1 lot = 100,000 USD)
  'USD/CHF': {
    symbol: 'USD/CHF',
    name: 'US Dollar vs Swiss Franc',
    category: 'forex',
    calculationMode: 'Forex',
    contractSize: 100000,
    tickSize: 0.00001,
    tickValue: 1.00,
    profitCurrency: 'CHF',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 5,
    leverage: 2000,
    marginRate: 0.0005,
  },
};

/**
 * Normalizes symbol lookup to match official spec
 */
export function getInstrumentSpec(symbol: string): InstrumentSpec {
  if (!symbol) return INSTRUMENT_SPECS['XAU/USD'];

  const clean = symbol.trim().toUpperCase();
  if (INSTRUMENT_SPECS[clean]) return INSTRUMENT_SPECS[clean];

  // Common aliases
  const aliasMap: Record<string, string> = {
    'BTC/USD': 'BTC',
    'BTCUSD': 'BTC',
    'XBTUSD': 'BTC',
    'GOLD': 'XAU/USD',
    'XAUUSD': 'XAU/USD',
    'SILVER': 'XAG/USD',
    'XAGUSD': 'XAG/USD',
    'ETH': 'ETH/USD',
    'ETHUSD': 'ETH/USD',
    'OIL': 'USOIL',
    'CL': 'USOIL',
    'WTI': 'USOIL',
    'NAS100': 'USTEC',
    'US100': 'USTEC',
    'NASDAQ': 'USTEC',
    'EURUSD': 'EUR/USD',
    'GBPUSD': 'GBP/USD',
    'USDJPY': 'USD/JPY',
    'CHFJPY': 'CHF/JPY',
    'AUDUSD': 'AUD/USD',
    'USDCAD': 'USD/CAD',
    'NZDUSD': 'NZD/USD',
    'USDCHF': 'USD/CHF',
  };

  if (aliasMap[clean] && INSTRUMENT_SPECS[aliasMap[clean]]) {
    return INSTRUMENT_SPECS[aliasMap[clean]];
  }

  // Without slashes comparison
  const withoutSlash = clean.replace('/', '');
  for (const [key, spec] of Object.entries(INSTRUMENT_SPECS)) {
    if (key.replace('/', '') === withoutSlash) {
      return spec;
    }
  }

  // Sensible default based on asset characteristics
  if (clean.includes('BTC') || clean.includes('ETH') || clean.includes('SOL')) {
    return {
      symbol: clean,
      name: clean,
      category: 'crypto',
      calculationMode: 'Crypto',
      contractSize: 1,
      tickSize: 0.01,
      tickValue: 0.01,
      profitCurrency: 'USD',
      marginCurrency: 'USD',
      minimumLot: 0.01,
      maximumLot: 100.0,
      lotStep: 0.01,
      priceDecimals: 2,
      leverage: 200,
      marginRate: 0.005,
    };
  }

  if (clean.includes('XAU') || clean.includes('GOLD')) {
    return INSTRUMENT_SPECS['XAU/USD'];
  }

  if (clean.includes('XAG') || clean.includes('SILVER')) {
    return INSTRUMENT_SPECS['XAG/USD'];
  }

  if (clean.includes('JPY')) {
    return INSTRUMENT_SPECS['USD/JPY'];
  }

  if (clean.includes('OIL')) {
    return INSTRUMENT_SPECS['USOIL'];
  }

  if (clean.includes('USD') || clean.includes('EUR') || clean.includes('GBP')) {
    return INSTRUMENT_SPECS['EUR/USD'];
  }

  // Default CFD stock contract
  return {
    symbol: clean,
    name: clean,
    category: 'stocks',
    calculationMode: 'Stock',
    contractSize: 100,
    tickSize: 0.01,
    tickValue: 1.00,
    profitCurrency: 'USD',
    marginCurrency: 'USD',
    minimumLot: 0.01,
    maximumLot: 100.0,
    lotStep: 0.01,
    priceDecimals: 2,
    leverage: 20,
    marginRate: 0.05,
  };
}

/**
 * Calculates MT5-style P/L for a trade position:
 * 
 * BUY positions:
 * Floating P/L uses live BID price (closed by selling at Bid).
 * priceDifference = (currentBid - openPrice)
 * 
 * SELL positions:
 * Floating P/L uses live ASK price (closed by buying at Ask).
 * priceDifference = (openPrice - currentAsk)
 * 
 * Formula:
 * P/L (in profit currency) = priceDifference * contractSize * volume
 * P/L (in account currency) = converted to USD via relevant live conversion rates
 */
export function calculatePositionPnL(
  type: 'BUY' | 'SELL',
  openPrice: number,
  closePrice: number,
  volume: number,
  symbolOrSpec: string | InstrumentSpec,
  rates: RateMap = {}
): number {
  if (volume <= 0 || openPrice <= 0 || closePrice <= 0) return 0;

  const spec = typeof symbolOrSpec === 'string' ? getInstrumentSpec(symbolOrSpec) : symbolOrSpec;

  // Price difference based on direction:
  // BUY: closePrice (Bid) - openPrice (Ask)
  // SELL: openPrice (Bid) - closePrice (Ask)
  const priceDiff = type === 'BUY' ? (closePrice - openPrice) : (openPrice - closePrice);

  // Raw P/L in quote/profit currency = priceDiff * contractSize * volume
  let pnl = priceDiff * spec.contractSize * volume;

  // Convert to Account Currency (USD) if profit currency is non-USD
  if (spec.profitCurrency === 'JPY') {
    const usdJpy = rates.usdJpy && rates.usdJpy > 0 ? rates.usdJpy : (spec.symbol === 'USD/JPY' ? closePrice : 155);
    pnl = pnl / usdJpy;
  } else if (spec.profitCurrency === 'EUR') {
    const eurUsd = rates.eurUsd && rates.eurUsd > 0 ? rates.eurUsd : 1.1;
    pnl = pnl * eurUsd;
  } else if (spec.profitCurrency === 'GBP') {
    const gbpUsd = rates.gbpUsd && rates.gbpUsd > 0 ? rates.gbpUsd : 1.3;
    pnl = pnl * gbpUsd;
  } else if (spec.profitCurrency === 'CAD') {
    const usdCad = rates.usdCad && rates.usdCad > 0 ? rates.usdCad : (spec.symbol === 'USD/CAD' ? closePrice : 1.4);
    pnl = pnl / usdCad;
  } else if (spec.profitCurrency === 'CHF') {
    const usdChf = rates.usdChf && rates.usdChf > 0 ? rates.usdChf : (spec.symbol === 'USD/CHF' ? closePrice : 0.85);
    pnl = pnl / usdChf;
  }

  return Number(pnl.toFixed(2));
}

/**
 * Calculates Margin Requirement using the instrument's specific specification & leverage tier:
 * 
 * margin = (volume * contractSize * relevantPrice) / leverage
 */
export function calculateRequiredMargin(
  volume: number,
  openPrice: number,
  symbolOrSpec: string | InstrumentSpec,
  rates: RateMap = {}
): number {
  if (volume <= 0 || openPrice <= 0) return 0;

  const spec = typeof symbolOrSpec === 'string' ? getInstrumentSpec(symbolOrSpec) : symbolOrSpec;

  let contractValueInUsd = volume * spec.contractSize * openPrice;

  // For Forex pairs where margin is calculated on base currency
  if (spec.calculationMode === 'Forex') {
    if (spec.marginCurrency === 'USD') {
      contractValueInUsd = volume * spec.contractSize;
    } else if (spec.marginCurrency === 'EUR') {
      contractValueInUsd = volume * spec.contractSize * (openPrice || rates.eurUsd || 1.1);
    } else if (spec.marginCurrency === 'GBP') {
      contractValueInUsd = volume * spec.contractSize * (openPrice || rates.gbpUsd || 1.3);
    } else if (spec.marginCurrency === 'AUD') {
      contractValueInUsd = volume * spec.contractSize * (openPrice || rates.audUsd || 0.65);
    } else if (spec.marginCurrency === 'NZD') {
      contractValueInUsd = volume * spec.contractSize * (openPrice || rates.nzdUsd || 0.55);
    } else if (spec.marginCurrency === 'CHF') {
      const chfUsd = rates.usdChf && rates.usdChf > 0
        ? (1 / rates.usdChf)
        : (rates.usdJpy && rates.usdJpy > 0 ? openPrice / rates.usdJpy : 1.15);
      contractValueInUsd = volume * spec.contractSize * chfUsd;
    }
  }

  const margin = contractValueInUsd / spec.leverage;
  return Number(margin.toFixed(2));
}
