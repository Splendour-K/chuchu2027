import type { MarketCode } from './region'

/**
 * Payment gateway abstraction for ChuChu Softies.
 *
 * The storefront is configured around Bachs.io for online payments in
 * Nigeria (NGN) and Ghana (GHS), while keeping the adapter interface
 * provider-agnostic so another gateway can be registered later without
 * rewriting checkout components.
 */

export type OnlineGatewayId = 'bachs'
export type CheckoutMethodId = OnlineGatewayId | 'whatsapp' | 'email'

export type PaymentRail = {
  id: string
  label: string
  detail: string
}

export type MarketPaymentConfig = {
  gateway: OnlineGatewayId
  gatewayName: string
  summary: string
  rails: PaymentRail[]
}

export type CheckoutLineInput = {
  productId: string
  name: string
  size: string
  qty: number
  unitPrice: number | null
}

export type CheckoutCustomerInput = {
  name: string
  contact: string
  address: string
  notes?: string
}

export type CheckoutSessionRequest = {
  market: MarketCode
  currency: 'NGN' | 'GHS'
  amount: number | null
  items: CheckoutLineInput[]
  customer: CheckoutCustomerInput
  reference: string
  successUrl: string
  cancelUrl: string
}

export type CheckoutSessionResult =
  | {
      status: 'redirect'
      gateway: OnlineGatewayId
      gatewayName: string
      checkoutUrl: string
      reference: string
    }
  | {
      status: 'quote_required'
      gateway: OnlineGatewayId
      gatewayName: string
      reference: string
      message: string
    }
  | {
      status: 'pending_setup'
      gateway: OnlineGatewayId
      gatewayName: string
      reference: string
      endpoint: string
      message: string
    }

export interface PaymentGatewayAdapter {
  id: OnlineGatewayId
  name: string
  website: string
  supportedMarkets: MarketCode[]
  supportedCurrencies: Array<'NGN' | 'GHS'>
  checkoutEndpoint: string
  webhookEvents: string[]
  getMarketConfig: (market: MarketCode) => MarketPaymentConfig
  createCheckoutSession: (request: CheckoutSessionRequest) => Promise<CheckoutSessionResult>
}

export function generateOrderReference(market: MarketCode): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5)
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5)
  return `CCS-${market}-${stamp}${rand}`
}

const BACHS_MARKET_CONFIG: Record<MarketCode, MarketPaymentConfig> = {
  NG: {
    gateway: 'bachs',
    gatewayName: 'Bachs.io',
    summary: 'Bank transfer, local cards & OPay via Bachs.io',
    rails: [
      { id: 'bank_transfer', label: 'Bank transfer', detail: 'From any Nigerian bank' },
      { id: 'cards', label: 'Debit / credit cards', detail: 'Visa & Mastercard' },
      { id: 'opay', label: 'OPay', detail: 'Instant wallet checkout' },
    ],
  },
  GH: {
    gateway: 'bachs',
    gatewayName: 'Bachs.io',
    summary: 'MTN MoMo, Telecel & AirtelTigo via Bachs.io',
    rails: [
      { id: 'mtn_momo', label: 'MTN MoMo', detail: 'Mobile Money prompt' },
      { id: 'telecel', label: 'Telecel Cash', detail: 'Fast local wallet' },
      { id: 'airteltigo', label: 'AirtelTigo', detail: 'AT Money checkout' },
    ],
  },
}

/**
 * Bachs.io adapter.
 *
 * When the backend server is connected, POST /api/payments/bachs/checkout-sessions
 * will call Bachs.io server-side (https://api.bachs.io/v1/checkout-sessions) with
 * the merchant secret key kept strictly in process.env and return `{ checkout_url }`.
 * No secret keys ever touch the browser.
 */
export const bachsAdapter: PaymentGatewayAdapter = {
  id: 'bachs',
  name: 'Bachs.io',
  website: 'https://bachs.io',
  supportedMarkets: ['NG', 'GH'],
  supportedCurrencies: ['NGN', 'GHS'],
  checkoutEndpoint: '/api/payments/bachs/checkout-sessions',
  webhookEvents: ['collection.succeeded', 'collection.failed'],
  getMarketConfig: (market) => BACHS_MARKET_CONFIG[market],
  async createCheckoutSession(request) {
    if (request.amount === null || request.items.some((item) => item.unitPrice === null)) {
      return {
        status: 'quote_required',
        gateway: 'bachs',
        gatewayName: 'Bachs.io',
        reference: request.reference,
        message: `${request.currency} pricing is being finalized. Send this order on WhatsApp for an instant quote and payment link.`,
      }
    }

    try {
      const response = await fetch(this.checkoutEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pricing: {
            amount: request.amount.toFixed(2),
            currency: request.currency,
          },
          reference: request.reference,
          market: request.market,
          customer: request.customer,
          items: request.items,
          success_url: request.successUrl,
          cancel_url: request.cancelUrl,
        }),
      })

      if (response.ok) {
        const data = (await response.json()) as { checkout_url?: string }
        if (data.checkout_url) {
          return {
            status: 'redirect',
            gateway: 'bachs',
            gatewayName: 'Bachs.io',
            checkoutUrl: data.checkout_url,
            reference: request.reference,
          }
        }
      }
    } catch {
      // Backend payment route is not connected yet — fall through gracefully.
    }

    return {
      status: 'pending_setup',
      gateway: 'bachs',
      gatewayName: 'Bachs.io',
      reference: request.reference,
      endpoint: this.checkoutEndpoint,
      message:
        'Online payment via Bachs.io is ready to connect once live merchant keys are enabled. You can complete this order right now on WhatsApp with zero delay.',
    }
  },
}

/**
 * Registry of online payment adapters. Swap `DEFAULT_ONLINE_GATEWAY` or register
 * a new adapter here if payment requirements change in the future.
 */
export const PAYMENT_GATEWAYS: Record<OnlineGatewayId, PaymentGatewayAdapter> = {
  bachs: bachsAdapter,
}

export const DEFAULT_ONLINE_GATEWAY: OnlineGatewayId = 'bachs'

export function getActivePaymentGateway(
  gatewayId: OnlineGatewayId = DEFAULT_ONLINE_GATEWAY,
): PaymentGatewayAdapter {
  return PAYMENT_GATEWAYS[gatewayId]
}

export function getMarketPaymentConfig(
  market: MarketCode,
  gatewayId: OnlineGatewayId = DEFAULT_ONLINE_GATEWAY,
): MarketPaymentConfig {
  return getActivePaymentGateway(gatewayId).getMarketConfig(market)
}
