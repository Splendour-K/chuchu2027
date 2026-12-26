import { StrictMode, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter,
  Link,
  Outlet,
  RouterProvider,
  ScrollRestoration,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { Home, ImpactPage } from './editorial'
import { Checkout, Missing, ProductPage, Shop } from './store'
import {
  categories,
  categoryPath,
  contactInfo,
  socialLinks,
  type Product,
} from './collection'
import { BrandLogo, Flat, Icon, MenstrualPantsSizeGuide, Wordmark, isPantsProduct } from './ui'
import './styles.css'
import './editorial.css'
import { useStorefrontMotion, useDrawerMotion } from './motion'
import { About } from './about'
import { ContactPage } from './contact'
import { FooterPartners } from './partners'
import { DeliveryPage, FaqPage, ReturnsPage } from './trust'
import {
  formatMarketMoney,
  getMarketPricing,
  MARKETS,
  RegionProvider,
  useRegion,
  type MarketCode,
} from './region'
import { CatalogProvider, useCatalog } from './catalog'
import { AdminPage } from './admin'
import { Snowfall } from './snowfall'

type Panel = 'Search' | 'Bag' | 'Menu' | 'Shop' | 'Size guide' | 'Orders & support' | 'Privacy'
type Item = { id: string; size: string; qty: number }
type Line = Item & { p: Product }
export type AddOptions = { openBag?: boolean }
export type Store = {
  open: (name: Panel) => void
  add: (p: Product, size: string, qty?: number, options?: AddOptions) => void
  quickBuy: (p: Product, size: string, qty?: number) => void
  lines: Line[]
  total: number | null
  hasUnpricedItems: boolean
}

const bagKey = 'chuchusofties.bag.v2'
function getBag(): Item[] {
  try {
    const raw = JSON.parse(localStorage.getItem(bagKey) || '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter(
      (i: Item) =>
        typeof i?.id === 'string' &&
        i.id.length > 0 &&
        typeof i?.size === 'string' &&
        i.size.length > 0 &&
        Number.isSafeInteger(i.qty) &&
        i.qty > 0,
    )
  } catch {
    return []
  }
}

function App() {
  const { market, config, setMarket, formatMoney } = useRegion()
  const { products, findProduct } = useCatalog()
  const navigate = useNavigate()
  const [panel, open] = useState<Panel | null>(null)
  const [bag, setBag] = useState(getBag)
  const [storageError, setError] = useState(false)
  const [toast, setToast] = useState<{ label: string } | null>(null)
  const toastTimer = useRef<number | null>(null)
  const lines = bag
    .map((i) => {
      const p = findProduct(i.id)
      return p ? { ...i, p } : null
    })
    .filter((entry): entry is Line => Boolean(entry))
  const hasUnpricedItems = lines.some((i) => getMarketPricing(i.p.pricing, market).price === null)
  const total = hasUnpricedItems
    ? null
    : lines.reduce((n, i) => n + i.qty * (getMarketPricing(i.p.pricing, market).price || 0), 0)
  const count = lines.reduce((n, i) => n + i.qty, 0)
  const location = useLocation()
  useStorefrontMotion(location.pathname)
  const main = useRef<HTMLElement>(null)
  const key = useRef(location.key)
  const headerRef = useRef<HTMLDivElement>(null)
  const [headerHidden, setHeaderHidden] = useState(false)
  const [headerScrolled, setHeaderScrolled] = useState(false)

  useEffect(() => {
    setHeaderHidden(false)
  }, [location.pathname])

  useEffect(() => {
    let lastY = Math.max(0, window.scrollY || window.pageYOffset || 0)
    let deltaAccum = 0
    let rafId = 0

    const update = () => {
      rafId = 0
      const currentY = Math.max(0, window.scrollY || window.pageYOffset || 0)
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      setHeaderScrolled(currentY > 12)

      if (
        panel !== null ||
        document.getElementById('intro') ||
        headerRef.current?.contains(document.activeElement)
      ) {
        setHeaderHidden(false)
        deltaAccum = 0
        lastY = currentY
        return
      }

      if (currentY <= 72) {
        setHeaderHidden(false)
        deltaAccum = 0
        lastY = currentY
        return
      }

      const diff = currentY - lastY
      lastY = currentY

      // Ignore bottom rubber-band bounce on mobile/trackpads
      if (maxScroll > 0 && currentY >= maxScroll - 6 && diff < 0) {
        return
      }

      if (diff === 0) return

      if ((diff > 0 && deltaAccum < 0) || (diff < 0 && deltaAccum > 0)) {
        deltaAccum = 0
      }
      deltaAccum += diff

      if (deltaAccum >= 14) {
        setHeaderHidden(true)
        deltaAccum = 0
      } else if (deltaAccum <= -10) {
        setHeaderHidden(false)
        deltaAccum = 0
      }
    }

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [panel])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  useLayoutEffect(() => {
    const path = location.pathname
    const id = path.split('/').at(-1)
    const item = path.startsWith('/product/') ? findProduct(id) : undefined
    const label =
      item?.name ||
      categories.find((c) => categoryPath(c) === path) ||
      (
        {
          '/': 'Comfy & Leak-Free Period Care',
          '/about': 'About',
          '/impact': 'Period Bank Canada',
          '/lookbook': 'Period Bank Canada',
          '/contact': 'Contact us',
          '/delivery': 'Shipping & delivery',
          '/faq': 'FAQ',
          '/returns': 'Returns, hygiene & privacy',
          '/checkout': 'Checkout',
          '/admin': 'Admin Dashboard',
        } as Record<string, string>
      )[path] ||
      'Page missing'
    document.title = label + ' — ChuChu Softies'
    const description =
      item?.description ||
      (path === '/about'
        ? 'Learn about ChuChu Softies, founded by Faith Chuby Labija to make comfy, leak-free period care accessible across Nigeria and Ghana.'
        : path === '/impact' || path === '/lookbook'
          ? 'Explore ChuChu Softies Period Bank Canada bringing free pads and menstrual health education to 950+ girls and women since 2022.'
          : path === '/contact'
            ? 'Contact ChuChu Softies for orders, delivery in Nigeria and Ghana, NGO/CSR partnerships, or creator collaborations.'
            : path === '/delivery'
              ? 'Shipping and delivery details for ChuChu Softies orders across Abuja, interstate Nigeria, and Ghana, including discreet packaging.'
              : path === '/faq'
                ? 'Answers to common questions about ChuChu Softies ISO certification, absorbency, Menstrual Pants sizing, delivery, and bulk partnerships.'
                : path === '/returns'
                  ? 'ChuChu Softies returns, intimate care hygiene policy, damaged order replacement, and privacy information.'
                  : contactInfo.mission)
    const canonicalUrl = `${contactInfo.siteUrl}${path === '/' ? '/' : path}`
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonicalUrl)
    document.querySelector('meta[property="og:url"]')?.setAttribute('content', canonicalUrl)
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title)
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description)
    document.querySelector('meta[name="twitter:title"]')?.setAttribute('content', document.title)
    document.querySelector('meta[name="twitter:description"]')?.setAttribute('content', description)
    if (key.current !== location.key) {
      open(null)
      main.current?.focus({ preventScroll: true })
      key.current = location.key
    }
  }, [location, findProduct])

  useEffect(() => {
    try {
      localStorage.setItem(bagKey, JSON.stringify(bag))
    } catch {
      setError(true)
    }
  }, [bag])

  function showToast(label: string) {
    setToast({ label })
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 4200)
  }

  function addItem(p: Product, size: string, qty = 1) {
    const safeQty = Math.max(1, Math.floor(qty))
    setBag((prev) => {
      const index = prev.findIndex((i) => i.id === p.id && i.size === size)
      if (index < 0) return [...prev, { id: p.id, size, qty: safeQty }]
      return prev.map((item, i) => (i === index ? { ...item, qty: item.qty + safeQty } : item))
    })
  }

  function add(p: Product, size: string, qty = 1, options?: AddOptions) {
    addItem(p, size, qty)
    if (options?.openBag === false) {
      showToast(`Added ${p.name}${p.sizes.length > 1 ? ` (${size})` : ''}`)
    } else {
      setToast(null)
      open('Bag')
    }
  }

  function quickBuy(p: Product, size: string, qty = 1) {
    addItem(p, size, qty)
    setToast(null)
    open(null)
    navigate('/checkout')
  }

  function change(index: number, qty: number) {
    setBag((prev) =>
      prev.map((item, i) => (i === index ? { ...item, qty } : item)).filter((i) => i.qty > 0),
    )
  }

  const tickerItems = (
    <>
      <Link to="/shop/sanitary-pads" className="holiday-ticker-item holiday-ticker-link">
        🎁 NEW ARRIVAL! The Pad is now available. Check out our latest product!
      </Link>
      <span className="holiday-ticker-sep" aria-hidden="true">
        ✦
      </span>
      <span className="holiday-ticker-item">
        🎄 Merry Christmas! Wishing all our customers a joyful and wonderful Christmas.
      </span>
      <span className="holiday-ticker-sep" aria-hidden="true">
        ✦
      </span>
      <span className="holiday-ticker-item">
        🎉 Happy New Year! Wishing you happiness, success, and an amazing year ahead.
      </span>
      <span className="holiday-ticker-sep" aria-hidden="true">
        ✦
      </span>
    </>
  )

  return (
    <>
      <Snowfall />
      <a className="skip" href="#main">
        Jump to main content
      </a>
      <div
        ref={headerRef}
        className={[
          'site-chrome',
          headerScrolled ? 'is-scrolled' : '',
          headerHidden ? 'is-hidden' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onFocusCapture={() => setHeaderHidden(false)}
      >
        <div className="holiday-ticker" role="region" aria-label="Seasonal announcements">
          <div className="holiday-ticker-track">
            <div className="holiday-ticker-group">{tickerItems}</div>
            <div className="holiday-ticker-group holiday-ticker-clone" aria-hidden="true">
              {tickerItems}
            </div>
          </div>
        </div>
        <header className="site-header">
          <Link to="/" className="mark" aria-label="ChuChu Softies home">
            <img
              className="brand-logo"
              src="/assets/aistudio/chuchu_softies_logo_backgroundless_2c2254bc.png"
              alt="ChuChu Softies"
              width="429"
              height="582"
            />
          </Link>
          <button className="mobile" onClick={() => open('Menu')}>
            <Icon name="menu" />
            Menu
          </button>
          <nav aria-label="Primary">
            <button aria-expanded={panel === 'Shop'} onClick={() => open('Shop')}>
              Shop <Icon name="plus" />
            </button>
            <Link to="/impact">Period Bank Canada</Link>
            <Link to="/about">About</Link>
            <Link to="/contact">Contact</Link>
          </nav>
          <button className="search" onClick={() => open('Search')} aria-label="Search">
            <Icon name="search" />
            <span>Search</span>
          </button>
          <button className="bag" onClick={() => open('Bag')}>
            Bag ({count})
          </button>
        </header>
      </div>
      <main id="main" tabIndex={-1} ref={main}>
        <div key={location.pathname} className="page">
          <Outlet context={{ open, add, quickBuy, lines, total, hasUnpricedItems } satisfies Store} />
        </div>
      </main>
      <footer>
        <div className="foot-top">
          <Link to="/" aria-label="Home">
            <img
              className="brand-logo brand-logo-foot"
              src="/assets/aistudio/chuchu_softies_logo_backgroundless_2c2254bc.png"
              alt="ChuChu Softies"
              width="429"
              height="582"
            />
          </Link>
          <div>
            {categories.map((c) => (
              <Link key={c} to={categoryPath(c)}>
                {c}
              </Link>
            ))}
          </div>
          <div>
            <Link to="/impact">Period Bank Canada</Link>
            <Link to="/about">About</Link>
            <Link to="/about#partners">Our partners</Link>
            <Link to="/contact">Contact us</Link>
          </div>
          <div>
            <Link to="/delivery">Shipping &amp; delivery</Link>
            <Link to="/faq">FAQ</Link>
            <Link to="/returns">Returns &amp; privacy</Link>
            <button onClick={() => open('Size guide')}>Size &amp; pack guide</button>
            <Link to="/admin">Admin</Link>
          </div>
          <button
            className="arrow"
            onClick={() => {
              window.scrollTo({
                top: 0,
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                  ? 'instant'
                  : 'smooth',
              })
              document.querySelector<HTMLAnchorElement>('.mark')?.focus({ preventScroll: true })
            }}
          >
            Return to top <Icon name="up" />
          </button>
        </div>
        <FooterPartners />
        <Link to="/" aria-label="ChuChu Softies home">
          <Wordmark />
        </Link>
        <div className="row foot-bottom">
          <span>
            ChuChu Softies ·{' '}
            <a className="underline" href={`mailto:${contactInfo.email}`}>
              {contactInfo.email}
            </a>{' '}
            · {contactInfo.phone}
          </span>
          <div className="footer-socials" aria-label="Social media">
            {socialLinks.map((social) => (
              <a
                key={social.name}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                <BrandLogo id={social.id} size={17} />
                <span>{social.name}</span>
              </a>
            ))}
          </div>
          <label className="market-switcher" aria-label="Select country and currency">
            <select
              value={market}
              onChange={(e) => setMarket(e.target.value as MarketCode)}
              aria-label="Country and currency"
            >
              <option value="NG">{MARKETS.NG.label}</option>
              <option value="GH">{MARKETS.GH.label}</option>
            </select>
          </label>
        </div>
      </footer>
      {panel && (
        <Drawer
          key={panel}
          title={panel}
          placement={panel === 'Shop' ? 'top' : 'right'}
          close={() => open(null)}
        >
          {panel === 'Search' ? (
            <Search />
          ) : panel === 'Bag' ? (
            <>
              {storageError && (
                <p role="alert">Browser storage is blocked. Your bag will clear on page reload.</p>
              )}
              {lines.length === 0 ? (
                <div className="bag-empty">
                  <p>Your bag has no items.</p>
                  <Link to="/shop" className="solid row">
                    Browse ChuChu Softies <Icon name="right" />
                  </Link>
                </div>
              ) : (
                <>
                  <div className="bag-lines">
                    {lines.map(({ p, qty, size }, i) => (
                      <div className="line" key={p.id + size}>
                        <Link to={'/product/' + p.id}>
                          <Flat p={p} />
                        </Link>
                        <div>
                          <Link to={'/product/' + p.id}>{p.name}</Link>
                          <p>
                            {size} · {p.packContents}
                          </p>
                          <div className="stepper">
                            <button
                              aria-label={'Decrease ' + p.name + ' quantity'}
                              disabled={qty === 1}
                              onClick={() => change(i, qty - 1)}
                            >
                              <Icon name="minus" />
                            </button>
                            <span aria-live="polite">{qty}</span>
                            <button
                              aria-label={'Increase ' + p.name + ' quantity'}
                              onClick={() => change(i, qty + 1)}
                            >
                              <Icon name="plus" />
                            </button>
                          </div>
                        </div>
                        <div>
                          <span className="tabular">
                            {(() => {
                              const mp = getMarketPricing(p.pricing, market)
                              return mp.price !== null ? formatMoney(qty * mp.price) : mp.priceLabel
                            })()}
                          </span>
                          <button className="underline" onClick={() => change(i, 0)}>
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  {lines.some((l) => isPantsProduct(l.p)) && (
                    <MenstrualPantsSizeGuide
                      variant="checkout"
                      onOpenGuide={() => open('Size guide')}
                    />
                  )}
                  <div className="subtotal">
                    <div className="row" aria-live="polite">
                      Subtotal{' '}
                      <span className="tabular">
                        {total !== null ? formatMoney(total) : config.pricePendingLabel}
                      </span>
                    </div>
                    <p className="bag-note">Guest checkout · No account needed</p>
                    <Link className="solid row" to="/checkout">
                      Proceed to checkout <Icon name="right" />
                    </Link>
                    <a
                      className="secondary-btn bag-wa-btn row"
                      href={`${contactInfo.whatsappHref}?text=${encodeURIComponent(
                        [
                          `Hello ChuChu Softies (${config.country}),`,
                          'I would like to order:',
                          ...lines.map((l) => {
                            const mp = getMarketPricing(l.p.pricing, market)
                            const amt =
                              mp.price !== null ? formatMoney(l.qty * mp.price) : mp.priceLabel
                            return `- ${l.p.name} (${l.size}) × ${l.qty} — ${amt}`
                          }),
                          total !== null
                            ? `Subtotal (${config.currency}): ${formatMoney(total)}`
                            : `Please share total quote in ${config.currency}.`,
                        ].join('\n'),
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="btn-label-with-logo">
                        <BrandLogo id="whatsapp" size={16} framed />
                        <span>Fast order on WhatsApp</span>
                      </span>{' '}
                      <Icon name="upRight" />
                    </a>
                    <button className="underline" onClick={() => open(null)}>
                      Keep shopping
                    </button>
                  </div>
                </>
              )}
            </>
          ) : panel === 'Shop' || panel === 'Menu' ? (
            <nav className="menu" aria-label="Browse">
              {categories.map((c) => (
                <Link key={c} className="row" to={categoryPath(c)}>
                  {c}
                  <Icon name="upRight" />
                </Link>
              ))}
              {panel === 'Menu' && (
                <>
                  <Link to="/impact">Period Bank Canada</Link>
                  <Link to="/about">About</Link>
                  <Link to="/contact">Contact us</Link>
                </>
              )}
            </nav>
          ) : panel === 'Size guide' ? (
            <div className="information">
              <p>
                Showing prices exclusively in {config.currency} ({config.symbol}) for{' '}
                {config.country}. Compare pack details below.
              </p>
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Option / Size</th>
                    <th>Price ({config.symbol})</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((item) => {
                    const mp = getMarketPricing(item.pricing, market)
                    return (
                      <tr key={item.id}>
                        <th>{item.name}</th>
                        <td>{item.packContents}</td>
                        <td>{mp.price !== null ? formatMarketMoney(mp.price, market) : 'On request'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p>
                <strong>Menstrual pants sizing note:</strong> Our online listing uses S, L, and XL
                (same price for all sizes), while some Menstrual Pantier boxes are printed with S
                (95), M (100), and L (105). Message us on{' '}
                <a
                  className="underline"
                  href={contactInfo.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp
                </a>{' '}
                if you want us to confirm the best fit before dispatch.
              </p>
              <p>
                {(() => {
                  const bundle = products.find((item) => item.line === 'Bundles')
                  const mp = bundle ? getMarketPricing(bundle.pricing, market) : null
                  if (mp && mp.savings !== null && mp.price !== null && mp.compareAt !== null) {
                    return `Save ${formatMoney(mp.savings)} with the Pants + Pads Bundle (${formatMoney(mp.price)} vs. ${formatMoney(mp.compareAt)} separately). `
                  }
                  return ''
                })()}
                Diapers and panty liners will be added later.
              </p>
            </div>
          ) : panel === 'Privacy' ? (
            <div className="information">
              <p>
                Your shopping bag stays saved locally in your browser. Remove items anytime or clear
                site data to reset.
              </p>
              <p>
                Online payments are processed externally through Bachs.io once live merchant keys
                are connected. This storefront never stores your card or bank details and never
                requires creating an account to order.
              </p>
            </div>
          ) : (
            <div className="information">
              <p>
                Reach ChuChu Softies customer support directly for delivery coverage, NGO bulk
                discounts, or order questions.
              </p>
              <p>
                <strong>Email:</strong>{' '}
                <a className="underline" href={`mailto:${contactInfo.email}`}>
                  {contactInfo.email}
                </a>
                <br />
                <strong>Phone:</strong>{' '}
                <a className="underline" href={contactInfo.phoneHref}>
                  {contactInfo.phone}
                </a>
                <br />
                <strong>Creators:</strong>{' '}
                <a
                  className="underline"
                  href={`mailto:${contactInfo.socialsEmail}?cc=${encodeURIComponent(contactInfo.socialsCcEmail)}`}
                >
                  {contactInfo.socialsEmail}
                </a>{' '}
                <span className="muted">(CC: {contactInfo.socialsCcEmail})</span>
              </p>
              <p>
                <strong>Office:</strong> {contactInfo.address}
                <br />
                <strong>Hours:</strong> {contactInfo.hours} ({contactInfo.responseWindow})
              </p>
            </div>
          )}
        </Drawer>
      )}
      {toast && (
        <div className="toast-bar" role="status" aria-live="polite">
          <span>{toast.label}</span>
          <div className="toast-actions">
            <button
              type="button"
              className="underline"
              onClick={() => {
                setToast(null)
                open('Bag')
              }}
            >
              View bag ({count})
            </button>
            <Link
              to="/checkout"
              className="toast-cta"
              onClick={() => setToast(null)}
            >
              Checkout
            </Link>
          </div>
        </div>
      )}
      <ScrollRestoration />
    </>
  )
}

function Drawer({
  title,
  placement = 'right',
  close,
  children,
}: {
  title: string
  placement?: 'right' | 'top'
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector('input')?.focus()
    return () => dialog.close()
  }, [])
  useDrawerMotion(ref, placement)
  return (
    <dialog
      ref={ref}
      className={placement === 'top' ? 'drawer-top' : undefined}
      aria-labelledby="drawer-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="drawer">
        <div className="row drawer-title">
          <h2 id="drawer-title">{title}</h2>
          <button aria-label="Close" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

function Search() {
  const { market } = useRegion()
  const { products, searchProducts } = useCatalog()
  const [query, set] = useState('')
  const matches = searchProducts(query)
  return (
    <>
      <input
        type="search"
        placeholder="Search tampons, pants, 300mm, 360mm, or bundle"
        aria-label="Search ChuChu Softies products"
        value={query}
        onChange={(e) => set(e.target.value)}
      />
      <p role="status">
        {!query
          ? `All ${products.length} products`
          : matches.length
            ? matches.length + (matches.length === 1 ? ' match' : ' matches')
            : 'Nothing found. Try “tampons”, “pants”, “300mm”, “360mm”, or “bundle”.'}
      </p>
      {matches.map((p) => {
        const mp = getMarketPricing(p.pricing, market)
        return (
          <Link className="line result" key={p.id} to={'/product/' + p.id}>
            <Flat p={p} />
            <div>
              {p.name}
              <p>{p.inventoryStatus === 'out_of_stock' ? 'Out of stock' : p.packContents}</p>
            </div>
            <span className="tabular">{mp.price !== null ? mp.priceLabel : 'On request'}</span>
          </Link>
        )
      })}
    </>
  )
}

const router = createBrowserRouter([
  {
    path: '/admin',
    element: <AdminPage />,
  },
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <Home /> },
      { path: 'shop/:category?', element: <Shop /> },
      { path: 'product/:id', element: <ProductPage /> },
      { path: 'impact', element: <ImpactPage /> },
      { path: 'lookbook', element: <ImpactPage /> },
      { path: 'about', element: <About /> },
      { path: 'contact', element: <ContactPage /> },
      { path: 'delivery', element: <DeliveryPage /> },
      { path: 'faq', element: <FaqPage /> },
      { path: 'returns', element: <ReturnsPage /> },
      { path: 'checkout', element: <Checkout /> },
      { path: '*', element: <Missing /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RegionProvider>
      <CatalogProvider>
        <RouterProvider router={router} />
      </CatalogProvider>
    </RegionProvider>
  </StrictMode>,
)
