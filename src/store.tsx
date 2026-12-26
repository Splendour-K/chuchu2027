import { useState } from 'react'
import { Link, useLocation, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import {
  categories,
  categoryPath,
  contactInfo,
  customerReviews,
  mediaVideos,
  type Product,
} from './collection'
import {
  AmbientVideo,
  BrandLogo,
  Flat,
  Grid,
  Heading,
  Icon,
  MenstrualPantsSizeGuide,
  Photo,
  isPantsProduct,
} from './ui'
import { getMarketPricing, useRegion } from './region'
import { useCatalog } from './catalog'
import {
  generateOrderReference,
  getActivePaymentGateway,
  getMarketPaymentConfig,
  type CheckoutMethodId,
  type CheckoutSessionResult,
} from './payments'
import { supabase, type DbOrderInsert, type OrderItemJson } from './supabase'
import type { Store } from './main'

export function Missing() {
  return (
    <section className="empty">
      <h1>Page unavailable</h1>
      <Link to="/shop" className="arrow">
        Browse ChuChu Softies <Icon name="right" />
      </Link>
    </section>
  )
}

export function Shop() {
  const { market, config } = useRegion()
  const { products, loading } = useCatalog()
  const { category } = useParams()
  const [params, set] = useSearchParams()
  const path = category ? '/shop/' + category : '/shop'
  const title = categories.find((c) => categoryPath(c) === path)
  if (!title) return <Missing />
  const items = [...products.filter((p) => !category || p.line === title)]
  const sort = params.get('sort')
  if (sort === 'asc' || sort === 'desc') {
    items.sort((a, b) => {
      const pa = getMarketPricing(a.pricing, market).price
      const pb = getMarketPricing(b.pricing, market).price
      if (pa === null && pb === null) return 0
      if (pa === null) return 1
      if (pb === null) return -1
      return (sort === 'asc' ? 1 : -1) * (pa - pb)
    })
  }

  return (
    <section className="shop">
      <h1>{title}</h1>
      <div className="filters row">
        <nav aria-label="Collection">
          {categories.map((c) => (
            <Link key={c} to={categoryPath(c)} aria-current={title === c ? 'page' : undefined}>
              {c}
            </Link>
          ))}
        </nav>
        <label>
          {sort === 'asc' ? 'Lowest first' : sort === 'desc' ? 'Highest first' : 'Order by'}{' '}
          <Icon name="down" />
          <select
            aria-label="Sort by"
            value={sort || ''}
            onChange={(e) => set(e.target.value ? { sort: e.target.value } : {})}
          >
            <option value="">Featured</option>
            <option value="asc">Price: lowest first</option>
            <option value="desc">Price: highest first</option>
          </select>
        </label>
      </div>
      {loading && products.length === 0 ? (
        <p className="muted">Loading live products…</p>
      ) : (
        <Grid items={items} />
      )}
      <p className="catalog-note">
        Prices shown exclusively in {config.currency} ({config.symbol}) for {config.country} ·
        Guest checkout, no account needed. Diapers and panty liners are coming soon.
      </p>
    </section>
  )
}

export function ProductPage() {
  const { id } = useParams()
  const { findProduct } = useCatalog()
  const p = findProduct(id)
  return p ? <ProductView key={p.id} p={p} /> : <Missing />
}

function ProductView({ p }: { p: Product }) {
  const { market, config, formatMoney } = useRegion()
  const { open, add, quickBuy } = useOutletContext<Store>()
  const { selectProductsByIds } = useCatalog()
  const paymentConfig = getMarketPaymentConfig(market)
  const [size, choose] = useState(p.sizes[0])
  const [qty, setQty] = useState(1)
  const [error, warn] = useState(false)
  const outOfStock = p.inventoryStatus === 'out_of_stock'
  const many = p.sizes.length > 1
  const related = selectProductsByIds(p.relatedIds)
  const matchingReview = customerReviews.find((r) => r.productId === p.id)
  const mp = getMarketPricing(p.pricing, market)
  const lineTotal = mp.price !== null ? mp.price * qty : null
  const quickWaMsg = `Hello ChuChu Softies (${config.country})! I'd like to order:\n- ${p.name} (${size}) × ${qty} — ${lineTotal !== null ? formatMoney(lineTotal) : mp.priceLabel}`
  const quickWaHref = `${contactInfo.whatsappHref}?text=${encodeURIComponent(quickWaMsg)}`

  function handleAdd() {
    if (outOfStock) return
    if (!size) {
      warn(true)
      return
    }
    add(p, size, qty)
  }

  function handleBuyNow() {
    if (outOfStock) return
    if (!size) {
      warn(true)
      return
    }
    quickBuy(p, size, qty)
  }

  return (
    <>
      <div className="product product-has-sticky">
        <div className="product-media-frame">
          {outOfStock && <span className="stock-badge stock-badge-lg">Out of stock</span>}
          <Flat p={p} />
        </div>
        <section>
          <Link className="arrow breadcrumb" to={categoryPath(p.line)}>
            <Icon name="left" />
            {p.line}
          </Link>
          <h1>{p.name}</h1>
          <div className="row product-price-row">
            <span className="product-price">{mp.priceLabel}</span>
            {mp.compareAtLabel && <s className="price-compare">{mp.compareAtLabel}</s>}
            {mp.price !== null && <span className="muted">{p.priceUnit}</span>}
          </div>
          {outOfStock && (
            <p className="size-note">
              This product is currently out of stock. Message us on WhatsApp to ask when it will be
              restocked.
            </p>
          )}
          {!outOfStock && mp.savingsLabel && <p className="savings-note">{mp.savingsLabel}</p>}
          {!outOfStock && mp.price === null && (
            <p className="size-note">
              {config.country} pricing in {config.currency} ({config.symbol}) is being updated. Add
              items to your bag or message us on WhatsApp for a direct {config.symbol} quote.
            </p>
          )}
          <p>{p.description}</p>
          <dl className="spec-list">
            <div>
              <dt>{p.id === 'pants-pads-bundle' ? 'Bundle contains' : 'Pack contains'}</dt>
              <dd>{p.packContents}</dd>
            </div>
            <div>
              <dt>{p.optionLabel}</dt>
              <dd>{p.optionValue}</dd>
            </div>
            <div>
              <dt>Availability</dt>
              <dd>{outOfStock ? 'Out of stock' : 'In stock'}</dd>
            </div>
          </dl>
          {many && !outOfStock && (
            <>
              <div className="row">
                <span>{p.variantLabel}</span>
                <button className="underline" onClick={() => open('Size guide')}>
                  Size &amp; pack guide
                </button>
              </div>
              <div className="sizes" role="group" aria-label={p.variantLabel}>
                {p.sizes.map((s) => (
                  <button
                    key={s}
                    aria-pressed={size === s}
                    onClick={() => {
                      choose(s)
                      warn(false)
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {isPantsProduct(p) ? (
                <MenstrualPantsSizeGuide variant="inline" onOpenGuide={() => open('Size guide')} />
              ) : (
                p.sizeNote && <p className="size-note">{p.sizeNote}</p>
              )}
            </>
          )}
          {error && (
            <p className="error" role="alert">
              Pick a size before adding to bag.
            </p>
          )}
          <div className="buy-row">
            <div className="qty-picker" aria-label="Quantity">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={outOfStock || qty <= 1}
                onClick={() => setQty((n) => Math.max(1, n - 1))}
              >
                <Icon name="minus" />
              </button>
              <span aria-live="polite">{qty}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={outOfStock}
                onClick={() => setQty((n) => Math.min(50, n + 1))}
              >
                <Icon name="plus" />
              </button>
            </div>
            <button
              type="button"
              className="secondary-btn row buy-add-btn"
              disabled={outOfStock}
              onClick={handleAdd}
            >
              {outOfStock
                ? 'Out of stock'
                : lineTotal !== null
                  ? `Add to bag — ${formatMoney(lineTotal)}`
                  : 'Add for quote'}{' '}
              {!outOfStock && <Icon name="plus" />}
            </button>
          </div>
          <button
            type="button"
            className="solid buy-now-btn row"
            disabled={outOfStock}
            onClick={handleBuyNow}
          >
            {outOfStock ? 'Currently unavailable' : 'Buy now · Guest checkout'}{' '}
            {!outOfStock && <Icon name="right" />}
          </button>
          <p className="buy-reassurance">
            {paymentConfig.summary} · or{' '}
            <a
              className="whatsapp-inline"
              href={quickWaHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              order on WhatsApp
            </a>
            . No account needed.
          </p>
          <ul className="product-trust" aria-label="Quality and delivery highlights">
            <li>ISO Certified ({contactInfo.isoCertification})</li>
            <li>Odour-free &amp; infection-free care</li>
            <li>Super-absorbent, soft comfort</li>
            <li>Discreet Nigeria &amp; Ghana dispatch</li>
          </ul>
          <details open>
            <summary>
              Pack details
              <Icon name="plus" />
            </summary>
            <p>{p.detail}</p>
          </details>
          <div className="product-policy-links">
            <Link to="/delivery" className="service row">
              Shipping &amp; delivery
              <Icon name="upRight" />
            </Link>
            <Link to="/faq" className="service row">
              Frequently asked questions
              <Icon name="upRight" />
            </Link>
            <Link to="/returns" className="service row">
              Returns &amp; hygiene policy
              <Icon name="upRight" />
            </Link>
          </div>
          {matchingReview && (
            <figure className="product-review-callout">
              <blockquote>“{matchingReview.quote}”</blockquote>
              <figcaption>
                <strong>{matchingReview.name}</strong> · {matchingReview.location}
              </figcaption>
              <a
                className="review-cta-btn review-cta-btn-sm row"
                href={contactInfo.googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <BrandLogo id="google" size={14} framed />
                <span>Leave us a review</span>
                <Icon name="upRight" stroke={2.4} />
              </a>
            </figure>
          )}
        </section>
      </div>

      {/* Sticky mobile quick-buy bar */}
      <div className="sticky-buy-bar" aria-label="Quick purchase actions">
        <div className="sticky-buy-meta">
          <span className="sticky-buy-price">
            {lineTotal !== null ? formatMoney(lineTotal) : mp.priceLabel}
          </span>
          {outOfStock ? (
            <span className="muted">Out of stock</span>
          ) : (
            many && <span className="muted">Size {size} · Qty {qty}</span>
          )}
        </div>
        <div className="sticky-buy-actions">
          <button type="button" className="secondary-btn" disabled={outOfStock} onClick={handleAdd}>
            {outOfStock ? 'Unavailable' : 'Add'}
          </button>
          <button type="button" className="solid" disabled={outOfStock} onClick={handleBuyNow}>
            Buy now
          </button>
        </div>
      </div>

      <section className="product-lifestyle" aria-label="ChuChu Softies in real life">
        <div className="pick-title row">
          <h2>In real life</h2>
          <span className="muted">Odour-free · Super-absorbent · Made for real cycles</span>
        </div>
        <div className="product-lifestyle-grid">
          <div className="product-lifestyle-tile">
            <AmbientVideo
              src={mediaVideos.productShowcase.src}
              poster={mediaVideos.productShowcase.poster}
              label={mediaVideos.productShowcase.label}
            />
          </div>
          <div className="product-lifestyle-tile">
            <Photo
              frame={
                p.line === 'Tampons'
                  ? 'portraitPink'
                  : p.line === 'Bundles'
                    ? 'tribeOverhead'
                    : 'portraitWall1'
              }
              className="portrait-cover"
            />
          </div>
        </div>
      </section>
      <Heading title="More from ChuChu Softies" to="/shop">
        View all
      </Heading>
      <Grid items={related} />
    </>
  )
}

export function Checkout() {
  const { market, config, formatMoney } = useRegion()
  const { lines, total, hasUnpricedItems, open } = useOutletContext<Store>()
  const location = useLocation()
  const gateway = getActivePaymentGateway()
  const paymentConfig = getMarketPaymentConfig(market)
  const [customerName, setCustomerName] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [method, setMethod] = useState<CheckoutMethodId>('whatsapp')
  const [submitting, setSubmitting] = useState(false)
  const [savedOrderRef, setSavedOrderRef] = useState<string | null>(null)
  const [savedToDb, setSavedToDb] = useState(false)
  const [sessionResult, setSessionResult] = useState<Exclude<
    CheckoutSessionResult,
    { status: 'redirect' }
  > | null>(null)
  const [formError, setFormError] = useState('')

  if (!lines.length && !savedOrderRef)
    return (
      <section className="empty">
        <h1>Your bag is empty</h1>
        <Link to="/shop" className="underline">
          Browse all products
        </Link>
      </section>
    )

  const bundleSavings = hasUnpricedItems
    ? 0
    : lines.reduce((sum, l) => {
        const mp = getMarketPricing(l.p.pricing, market)
        return sum + (mp.savings ? mp.savings * l.qty : 0)
      }, 0)

  const activeRef = savedOrderRef || sessionResult?.reference || ''

  const summaryBody = [
    `Hello ChuChu Softies (${config.country}),`,
    '',
    'I would like to place an order for:',
    ...lines.map((l) => {
      const mp = getMarketPricing(l.p.pricing, market)
      const amt = mp.price !== null ? formatMoney(l.qty * mp.price) : mp.priceLabel
      return `- ${l.p.name} (${l.size}) × ${l.qty} — ${amt}`
    }),
    '',
    bundleSavings > 0 ? `Bundle savings: -${formatMoney(bundleSavings)}` : '',
    total !== null
      ? `Order subtotal (${config.currency}): ${formatMoney(total)}`
      : `Please share total quote in ${config.currency} (${config.symbol}).`,
    activeRef ? `Order ref: ${activeRef}` : '',
    '',
    customerName ? `Name: ${customerName}` : '',
    customerEmail ? `Email: ${customerEmail}` : '',
    customerPhone ? `Phone: ${customerPhone}` : '',
    notes ? `Notes / City: ${notes}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  const totalLabel = total !== null ? formatMoney(total) : `${config.symbol} quote`
  const whatsappOrderHref = `${contactInfo.whatsappHref}?text=${encodeURIComponent(summaryBody)}`
  const mailto = `mailto:${contactInfo.email}?subject=${encodeURIComponent(
    `ChuChu Softies Order (${config.country}) — ${totalLabel}`,
  )}&body=${encodeURIComponent(summaryBody)}`

  function validateCustomer(): boolean {
    if (!customerName.trim()) {
      setFormError('Please enter your full name.')
      return false
    }
    const email = customerEmail.trim()
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError('Please enter a valid email address.')
      return false
    }
    if (!customerPhone.trim() || customerPhone.trim().length < 7) {
      setFormError('Please enter a valid phone or WhatsApp number.')
      return false
    }
    return true
  }

  async function saveOrderToSupabase(reference: string): Promise<boolean> {
    if (!supabase) return false
    const itemsPayload: OrderItemJson[] = lines.map((l) => ({
      product_id: l.p.id,
      name: l.p.name,
      size: l.size,
      qty: l.qty,
      unit_price: getMarketPricing(l.p.pricing, market).price,
    }))

    const orderPayload: DbOrderInsert = {
      customer_name: customerName.trim(),
      customer_email: customerEmail.trim(),
      customer_phone: customerPhone.trim(),
      items: itemsPayload,
      total_amount: total !== null ? total : 0,
      payment_reference: reference,
      status: 'pending',
    }

    const { error } = await supabase.from('orders').insert(orderPayload)
    if (error) {
      throw new Error(error.message)
    }
    return true
  }

  async function handleSubmitOrder() {
    setFormError('')
    if (!validateCustomer()) return

    setSubmitting(true)
    const reference = savedOrderRef || generateOrderReference(market)

    try {
      const inserted = await saveOrderToSupabase(reference)
      setSavedOrderRef(reference)
      setSavedToDb(inserted)

      if (method === 'bachs') {
        const origin = window.location.origin
        const result = await gateway.createCheckoutSession({
          market,
          currency: config.currency,
          amount: total,
          reference,
          customer: {
            name: customerName.trim(),
            contact: `${customerEmail.trim()} / ${customerPhone.trim()}`,
            address: notes.trim() || config.country,
            notes: notes.trim() || undefined,
          },
          items: lines.map((l) => ({
            productId: l.p.id,
            name: l.p.name,
            size: l.size,
            qty: l.qty,
            unitPrice: getMarketPricing(l.p.pricing, market).price,
          })),
          successUrl: `${origin}/checkout?status=success&ref=${encodeURIComponent(reference)}`,
          cancelUrl: `${origin}/checkout?status=cancelled`,
        })
        if (result.status === 'redirect') {
          window.location.assign(result.checkoutUrl)
          return
        }
        setSessionResult(result)
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? `Could not save order: ${err.message}. You can still send it directly on WhatsApp below.`
          : 'Could not save order. Please try WhatsApp checkout below.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section key={location.key} className="checkout">
      <div className="checkout-head">
        <h1>Checkout</h1>
        <p className="muted">
          Guest checkout · No account needed · {config.country} ({config.currency})
        </p>
      </div>
      <div>
        <div>
          {lines.map(({ p, size, qty }) => {
            const mp = getMarketPricing(p.pricing, market)
            return (
              <div className="line" key={p.id + size}>
                <Flat p={p} />
                <div>
                  <Link to={'/product/' + p.id}>{p.name}</Link>
                  <p>
                    {size} · Qty {qty}
                  </p>
                </div>
                <span className="card-price">
                  {mp.price !== null ? formatMoney(qty * mp.price) : 'Quote'}
                </span>
              </div>
            )
          })}
          {bundleSavings > 0 && (
            <div className="row checkout-savings">
              <span>Bundle savings</span>
              <span className="tabular">−{formatMoney(bundleSavings)}</span>
            </div>
          )}
          <div className="checkout-delivery-line row">
            <span>Delivery ({config.deliverySummary})</span>
            <span className="muted">Confirmed by city</span>
          </div>
          <div className="row checkout-total-row">
            <button type="button" className="underline" onClick={() => open('Bag')}>
              Edit bag
            </button>
            <strong className="tabular">
              Subtotal {total !== null ? formatMoney(total) : config.pricePendingLabel}
            </strong>
          </div>
          {lines.some((l) => isPantsProduct(l.p)) && (
            <MenstrualPantsSizeGuide variant="checkout" onOpenGuide={() => open('Size guide')} />
          )}
        </div>
        <article>
          <h2>Customer &amp; payment details</h2>
          <div className="inquiry-fields">
            <label>
              Full name
              <input
                autoComplete="name"
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value)
                  if (formError) setFormError('')
                }}
                placeholder="Your full name"
              />
            </label>
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                value={customerEmail}
                onChange={(e) => {
                  setCustomerEmail(e.target.value)
                  if (formError) setFormError('')
                }}
                placeholder="you@example.com"
              />
            </label>
            <label>
              Phone number (WhatsApp)
              <input
                type="tel"
                autoComplete="tel"
                value={customerPhone}
                onChange={(e) => {
                  setCustomerPhone(e.target.value)
                  if (formError) setFormError('')
                }}
                placeholder={market === 'GH' ? '+233 ...' : '+234 ...'}
              />
            </label>
          </div>
          <details className="optional-note">
            <summary>Add delivery city or note (optional)</summary>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                market === 'GH'
                  ? 'e.g. East Legon, Accra or size note'
                  : 'e.g. Gwarinpa, Abuja or size note'
              }
              aria-label="Delivery city or notes"
            />
          </details>

          <fieldset className="payment-options">
            <legend>How would you like to complete this order?</legend>
            <label className={method === 'whatsapp' ? 'payment-option active' : 'payment-option'}>
              <input
                type="radio"
                name="paymentMethod"
                value="whatsapp"
                checked={method === 'whatsapp'}
                onChange={() => {
                  setMethod('whatsapp')
                  setSessionResult(null)
                  setFormError('')
                }}
              />
              <div>
                <strong>Order &amp; pay on WhatsApp</strong>
                <span>Saves your order as pending &amp; opens WhatsApp with your reference</span>
              </div>
            </label>
            <label className={method === 'bachs' ? 'payment-option active' : 'payment-option'}>
              <input
                type="radio"
                name="paymentMethod"
                value="bachs"
                checked={method === 'bachs'}
                onChange={() => {
                  setMethod('bachs')
                  setFormError('')
                }}
              />
              <div>
                <strong>Pay online with {paymentConfig.gatewayName}</strong>
                <span>{paymentConfig.summary}</span>
                <div className="payment-rails">
                  {paymentConfig.rails.map((rail) => (
                    <span key={rail.id}>{rail.label}</span>
                  ))}
                </div>
              </div>
            </label>
          </fieldset>

          {formError && (
            <p className="error" role="alert">
              {formError}
            </p>
          )}

          {savedOrderRef ? (
            <div className="gateway-status" role="status">
              <p>
                <strong>Order ref: {savedOrderRef}</strong> · Status: <strong>pending</strong>
                <br />
                {savedToDb
                  ? 'Your order has been saved to our database.'
                  : 'Ready to send directly to our team.'}{' '}
                {sessionResult ? sessionResult.message : 'Tap below to confirm delivery & payment.'}
              </p>
              <a
                className="solid whatsapp-cta row"
                href={whatsappOrderHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="btn-label-with-logo">
                  <BrandLogo id="whatsapp" size={16} framed />
                  <span>Send order on WhatsApp ({totalLabel})</span>
                </span>{' '}
                <Icon name="upRight" />
              </a>
            </div>
          ) : (
            <div className="checkout-actions">
              <button
                type="button"
                className={method === 'whatsapp' ? 'solid whatsapp-cta row' : 'solid row'}
                disabled={submitting}
                onClick={handleSubmitOrder}
              >
                {submitting
                  ? 'Saving order…'
                  : method === 'whatsapp'
                    ? `Place order (${totalLabel})`
                    : `Save order & pay via ${paymentConfig.gatewayName} (${totalLabel})`}{' '}
                <Icon name="right" />
              </button>
              <a className="secondary-btn row" href={mailto}>
                Send order by email <Icon name="upRight" />
              </a>
            </div>
          )}
          <div className="checkout-alt">
            <span>Discreet packaging · Call:</span>{' '}
            <a className="underline" href={contactInfo.phoneHref}>
              {contactInfo.phone}
            </a>
          </div>
        </article>
      </div>
    </section>
  )
}
