interface ExchangeRates {
  [key: string]: number;
}

const DEFAULT_RATES: ExchangeRates = {
  EUR: 1.0,
  USD: 1.08,
  CHF: 0.92,
  GBP: 0.86,
  PLN: 4.35,
  CZK: 24.5,
  HUF: 395.0,
};

let cachedRates: ExchangeRates = DEFAULT_RATES;
let lastFetch = 0;
const CACHE_DURATION = 3600000;

export async function getExchangeRates(): Promise<ExchangeRates> {
  const now = Date.now();
  
  if (now - lastFetch < CACHE_DURATION && cachedRates !== DEFAULT_RATES) {
    return cachedRates;
  }

  try {
    const response = await fetch(`https://api.exchangerate-api.com/v4/latest/EUR`);
    const data = await response.json();
    
    if (data.rates) {
      cachedRates = { EUR: 1.0, ...data.rates };
      lastFetch = now;
    }
  } catch (error) {
    console.warn('Failed to fetch exchange rates, using defaults:', error);
  }

  return cachedRates;
}

export async function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string
): Promise<number> {
  if (fromCurrency === toCurrency) {
    return amount;
  }

  const rates = await getExchangeRates();
  
  const fromRate = rates[fromCurrency];
  const toRate = rates[toCurrency];
  
  if (!fromRate || !toRate) {
    throw new Error(`Unsupported currency: ${fromCurrency} or ${toCurrency}`);
  }

  const eurAmount = amount / fromRate;
  return eurAmount * toRate;
}

export function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-EU', {
    style: 'currency',
    currency: currency,
  }).format(amount);
}

export function getCurrencyByCountry(countryCode: string): string {
  const currencyMap: { [key: string]: string } = {
    DE: 'EUR',
    AT: 'EUR',
    FR: 'EUR',
    IT: 'EUR',
    ES: 'EUR',
    NL: 'EUR',
    BE: 'EUR',
    LU: 'EUR',
    CH: 'CHF',
    GB: 'GBP',
    PL: 'PLN',
    CZ: 'CZK',
    HU: 'HUF',
    US: 'USD',
  };
  
  return currencyMap[countryCode] || 'EUR';
}