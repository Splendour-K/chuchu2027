import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type MarketCode = 'NG' | 'GH'

export type MarketConfig = {
  code: MarketCode
  country: string
  currency: 'NGN' | 'GHS'
  symbol: string
  locale: string
  label: string
  pricePendingLabel: string
  deliverySummary: string
}

export const MARKETS: Record<MarketCode, MarketConfig> = {
  NG: {
    code: 'NG',
    country: 'Nigeria',
    currency: 'NGN',
    symbol: '₦',
    locale: 'en-NG',
    label: 'Nigeria · Naira (₦)',
    pricePendingLabel: 'Price on request',
    deliverySummary: 'Abuja & interstate Nigeria dispatch',
  },
  GH: {
    code: 'GH',
    country: 'Ghana',
    currency: 'GHS',
    symbol: 'GH₵',
    locale: 'en-GH',
    label: 'Ghana · Cedis (GH₵)',
    pricePendingLabel: 'Price on request (GH₵)',
    deliverySummary: 'Ghana dispatch & local availability',
  },
}

export type MarketPricing = {
  price: number | null
  compareAt?: number | null
}

export type RegionPricingMap = Record<MarketCode, MarketPricing>

const MARKET_KEY = 'chuchusofties.market.v1'

function detectInitialMarket(): MarketCode {
  if (typeof window === 'undefined') return 'NG'
  try {
    const saved = window.localStorage.getItem(MARKET_KEY)
    if (saved === 'NG' || saved === 'GH') return saved
  } catch {
    // ignore storage errors
  }
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (tz === 'Africa/Accra') return 'GH'
    if (tz === 'Africa/Lagos') return 'NG'
  } catch {
    // ignore timezone errors
  }
  return 'NG'
}

export function formatMarketMoney(amount: number, market: MarketCode): string {
  const cfg = MARKETS[market]
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })
  return cfg.symbol + formatted
}

export function getMarketPricing(
  pricing: RegionPricingMap,
  market: MarketCode,
): {
  price: number | null
  compareAt: number | null
  savings: number | null
  priceLabel: string
  compareAtLabel: string | null
  savingsLabel: string | null
} {
  const entry = pricing[market]
  const price = typeof entry?.price === 'number' && entry.price >= 0 ? entry.price : null
  const compareAt =
    typeof entry?.compareAt === 'number' && price !== null && entry.compareAt > price
      ? entry.compareAt
      : null
  const savings = compareAt !== null && price !== null ? compareAt - price : null
  return {
    price,
    compareAt,
    savings,
    priceLabel: price !== null ? formatMarketMoney(price, market) : MARKETS[market].pricePendingLabel,
    compareAtLabel: compareAt !== null ? formatMarketMoney(compareAt, market) : null,
    savingsLabel:
      savings !== null ? `Save ${formatMarketMoney(savings, market)} vs. buying separately` : null,
  }
}

type RegionContextValue = {
  market: MarketCode
  config: MarketConfig
  setMarket: (next: MarketCode) => void
  formatMoney: (amount: number) => string
}

const RegionContext = createContext<RegionContextValue | null>(null)

export function RegionProvider({ children }: { children: ReactNode }) {
  const [market, setMarketState] = useState<MarketCode>(detectInitialMarket)

  const setMarket = (next: MarketCode) => {
    setMarketState(next)
    try {
      window.localStorage.setItem(MARKET_KEY, next)
    } catch {
      // ignore storage errors
    }
  }

  useEffect(() => {
    let saved: string | null = null
    try {
      saved = window.localStorage.getItem(MARKET_KEY)
    } catch {
      // ignore
    }
    if (saved === 'NG' || saved === 'GH') return

    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 2500)

    fetch('https://ipapi.co/country/', { signal: controller.signal })
      .then((res) => (res.ok ? res.text() : ''))
      .then((code) => {
        const clean = code.trim().toUpperCase()
        if (clean === 'GH') setMarketState('GH')
        else if (clean === 'NG') setMarketState('NG')
      })
      .catch(() => {
        // Fallback silently to timezone/default NG when offline or blocked
      })
      .finally(() => window.clearTimeout(timer))

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [])

  const value: RegionContextValue = {
    market,
    config: MARKETS[market],
    setMarket,
    formatMoney: (amount: number) => formatMarketMoney(amount, market),
  }

  return <RegionContext.Provider value={value}>{children}</RegionContext.Provider>
}

export function useRegion(): RegionContextValue {
  const ctx = useContext(RegionContext)
  if (!ctx) {
    throw new Error('useRegion must be used within a RegionProvider')
  }
  return ctx
}
