import { useRef, useState, type ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { photos, type Frame, type Product } from './collection'
import { getMarketPricing, useRegion } from './region'
import type { Store } from './main'

const paths = {
  upRight: 'M3 21 21 3M4 3h17v17',
  right: 'M1 12h21m-9-9 9 9-9 9',
  left: 'M23 12H2m9 9-9-9 9-9',
  up: 'M12 23V2m-9 9 9-9 9 9',
  plus: 'M2 12h20M12 2v20',
  minus: 'M2 12h20',
  close: 'M3 3l18 18M21 3 3 21',
  search: 'M17 17l6 6M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0',
  menu: 'M1 8h22M1 16h22',
  down: 'm4 8 8 8 8-8',
}

export function Icon({ name, stroke = 1.8 }: { name: keyof typeof paths; stroke?: number }) {
  return (
    <svg
      className="icon"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      viewBox="0 0 24 24"
    >
      <path d={paths[name]} />
    </svg>
  )
}

export function Photo({
  frame,
  eager = false,
  className,
}: {
  frame: Frame
  sizes?: string
  eager?: boolean
  className?: string
}) {
  const [src, width, height, alt] = photos[frame]
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  if (failed)
    return (
      <span className="photo-error" role="img" aria-label={alt}>
        Image unavailable
      </span>
    )
  return (
    <img
      className={className}
      aria-busy={loading}
      onLoad={() => setLoading(false)}
      onError={() => setFailed(true)}
      src={src}
      width={width}
      height={height}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable="false"
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : 'auto'}
    />
  )
}

export function AmbientVideo({
  src,
  poster,
  label,
  className,
}: {
  src: string
  poster: string
  label: string
  className?: string
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  function toggle() {
    const el = ref.current
    if (!el) return
    if (el.paused) {
      el.play().catch(() => {})
      setPaused(false)
    } else {
      el.pause()
      setPaused(true)
    }
  }

  return (
    <div className={className ? `ambient-video ${className}` : 'ambient-video'}>
      <video
        ref={ref}
        src={src}
        poster={poster}
        aria-label={label}
        muted
        loop
        playsInline
        autoPlay={!paused}
        preload="metadata"
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
      />
      <button
        type="button"
        className="video-toggle"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          toggle()
        }}
        aria-label={paused ? `Play video: ${label}` : `Pause video: ${label}`}
      >
        {paused ? 'Play' : 'Pause'}
      </button>
    </div>
  )
}

export function Wordmark() {
  return (
    <img
      className="wordmark"
      src="/chuchusofties.svg"
      alt="ChuChu Softies"
      width="1366"
      height="200"
    />
  )
}

export function Flat({ p, lazy = false }: { p: Product; lazy?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (failed)
    return (
      <span className="photo-error" role="img" aria-label={p.name}>
        {p.name}
      </span>
    )
  return (
    <img
      className="flat"
      loading={lazy ? 'lazy' : 'eager'}
      onError={() => setFailed(true)}
      src={p.image}
      width="1080"
      height="1080"
      alt={p.alt}
      referrerPolicy="no-referrer"
      draggable="false"
    />
  )
}

export function Grid({ items }: { items: Product[] }) {
  const { market } = useRegion()
  const { add, quickBuy } = useOutletContext<Store>()
  const [picked, setPicked] = useState<Record<string, string>>({})

  return (
    <div className="grid trio">
      {items.map((p) => {
        const pricing = getMarketPricing(p.pricing, market)
        const many = p.sizes.length > 1
        const activeSize = picked[p.id] || p.sizes[0]
        const outOfStock = p.inventoryStatus === 'out_of_stock'
        return (
          <article key={p.id} className={outOfStock ? 'card card-out' : 'card'}>
            <Link to={'/product/' + p.id} className="card-link">
              <div className="swapper">
                {outOfStock && <span className="stock-badge">Out of stock</span>}
                <Flat p={p} lazy />
              </div>
              <div className="card-caption">
                <span>{p.name}</span>
                <span className="card-price">
                  {pricing.priceLabel}
                  {pricing.compareAtLabel && (
                    <>
                      {' '}
                      <s className="card-compare">{pricing.compareAtLabel}</s>
                    </>
                  )}
                </span>
                <span className="muted">
                  {outOfStock
                    ? 'Currently unavailable'
                    : pricing.savings !== null
                      ? `Save ${pricing.savingsLabel?.replace(' vs. buying separately', '').replace('Save ', '')} · ${p.packContents}`
                      : `${p.packContents} · ${p.priceUnit}`}
                </span>
              </div>
            </Link>
            <div className="card-buy">
              {many && !outOfStock && (
                <div className="card-sizes" role="group" aria-label={`Select size for ${p.name}`}>
                  {p.sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={activeSize === s}
                      onClick={() => setPicked((prev) => ({ ...prev, [p.id]: s }))}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <div className="card-actions">
                <button
                  type="button"
                  className="card-add"
                  disabled={outOfStock}
                  onClick={() => add(p, activeSize, 1, { openBag: false })}
                >
                  {outOfStock
                    ? 'Out of stock'
                    : pricing.price !== null
                      ? 'Add to bag'
                      : 'Add for quote'}
                </button>
                <button
                  type="button"
                  className="card-quick-buy"
                  disabled={outOfStock}
                  onClick={() => quickBuy(p, activeSize, 1)}
                >
                  Buy now
                </button>
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}

export function Heading({
  title,
  to,
  children,
}: {
  title: string
  to: string
  children: ReactNode
}) {
  return (
    <div className="section-heading row">
      <h2>{title}</h2>
      <Link className="arrow" to={to}>
        {children}
        <Icon name="upRight" />
      </Link>
    </div>
  )
}

export function Gallery({ slides, label }: { slides: ReactNode[]; label: string }) {
  const [index, set] = useState(0)
  const origin = useRef(0)
  const move = (n: number) => set((i) => (i + n + slides.length) % slides.length)
  return (
    <section
      className="gallery"
      aria-label={label}
      aria-roledescription="carousel"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') move(-1)
        if (e.key === 'ArrowRight') move(1)
      }}
      onTouchStart={(e) => (origin.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const delta = e.changedTouches[0].clientX - origin.current
        if (Math.abs(delta) > 50) move(delta < 0 ? 1 : -1)
      }}
    >
      <div className="stage" aria-live="polite">
        <div className="slide" key={index}>
          {slides[index]}
        </div>
      </div>
      {slides.length > 1 && (
        <div className="gallery-nav">
          <button aria-label="Previous image" onClick={() => move(-1)}>
            <Icon name="left" />
          </button>
          <span>
            0{index + 1} / 0{slides.length}
          </span>
          <button aria-label="Next image" onClick={() => move(1)}>
            <Icon name="right" />
          </button>
        </div>
      )}
    </section>
  )
}
