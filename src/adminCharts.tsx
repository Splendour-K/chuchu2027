import { useState } from 'react'
import { formatMarketMoney } from './region'
import type { DbOrder, OrderStatus } from './supabase'

export type ChartRange = '7d' | '30d' | 'all'

type Bucket = {
  key: string
  label: string
  revenue: number
  orders: number
}

function toDayKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function formatDayShort(key: string): string {
  const d = new Date(key + 'T00:00:00Z')
  if (Number.isNaN(d.getTime())) return key
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export function RevenueChart({ orders }: { orders: DbOrder[] }) {
  const [range, setRange] = useState<ChartRange>('30d')
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  const datedOrders = orders.filter((o) => Boolean(o.created_at))
  const hasTimestamps = datedOrders.length > 0

  let buckets: Bucket[] = []

  if (hasTimestamps) {
    const daysCount = range === '7d' ? 7 : range === '30d' ? 14 : 14
    const today = new Date()
    const map = new Map<string, Bucket>()

    if (range === 'all') {
      const sorted = [...datedOrders].sort((a, b) =>
        (a.created_at || '').localeCompare(b.created_at || ''),
      )
      for (const order of sorted) {
        const day = (order.created_at || '').slice(0, 10)
        const existing = map.get(day) || { key: day, label: formatDayShort(day), revenue: 0, orders: 0 }
        if (order.status !== 'cancelled' && order.status !== 'refunded') {
          existing.revenue += order.total_amount
        }
        existing.orders += 1
        map.set(day, existing)
      }
      buckets = Array.from(map.values()).slice(-14)
    } else {
      for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date(today)
        d.setUTCDate(today.getUTCDate() - i)
        const key = toDayKey(d)
        map.set(key, { key, label: formatDayShort(key), revenue: 0, orders: 0 })
      }
      for (const order of datedOrders) {
        const key = (order.created_at || '').slice(0, 10)
        const bucket = map.get(key)
        if (!bucket) continue
        if (order.status !== 'cancelled' && order.status !== 'refunded') {
          bucket.revenue += order.total_amount
        }
        bucket.orders += 1
      }
      buckets = Array.from(map.values())
    }
  } else {
    // Fallback when existing orders rows don't have created_at column yet:
    // show revenue grouped cleanly by order status so numbers remain 100% real.
    const groups: Array<{ status: OrderStatus; label: string }> = [
      { status: 'pending', label: 'Pending' },
      { status: 'processing', label: 'Processing' },
      { status: 'paid', label: 'Paid' },
      { status: 'completed', label: 'Completed' },
      { status: 'delivered', label: 'Delivered' },
    ]
    buckets = groups.map((g) => {
      const matching = orders.filter((o) => o.status === g.status)
      return {
        key: g.status,
        label: g.label,
        revenue: matching.reduce((s, o) => s + o.total_amount, 0),
        orders: matching.length,
      }
    })
  }

  const maxRev = Math.max(1, ...buckets.map((b) => b.revenue))
  const totalShownRev = buckets.reduce((s, b) => s + b.revenue, 0)
  const totalShownOrders = buckets.reduce((s, b) => s + b.orders, 0)

  const width = 680
  const height = 220
  const padX = 18
  const padTop = 18
  const padBottom = 34
  const plotW = width - padX * 2
  const plotH = height - padTop - padBottom
  const colW = buckets.length > 0 ? plotW / buckets.length : plotW
  const barW = Math.min(34, Math.max(12, colW * 0.54))

  const activeBucket = hoveredIdx !== null ? buckets[hoveredIdx] : null

  return (
    <div className="adm-chart-panel">
      <div className="adm-chart-head">
        <div>
          <h3>{hasTimestamps ? 'Revenue & order volume' : 'Revenue by order status'}</h3>
          <p className="adm-muted">
            {activeBucket ? (
              <>
                <strong>{activeBucket.label}</strong> ·{' '}
                <span className="adm-mono">{formatMarketMoney(activeBucket.revenue, 'NG')}</span> ·{' '}
                {activeBucket.orders} {activeBucket.orders === 1 ? 'order' : 'orders'}
              </>
            ) : (
              <>
                <span className="adm-mono">{formatMarketMoney(totalShownRev, 'NG')}</span> across{' '}
                <span className="adm-mono">{totalShownOrders}</span>{' '}
                {totalShownOrders === 1 ? 'order' : 'orders'}
                {!hasTimestamps && orders.length > 0 && ' · Run SQL upgrade for daily timelines'}
              </>
            )}
          </p>
        </div>
        {hasTimestamps && (
          <div className="adm-segmented" role="group" aria-label="Chart range">
            {(['7d', '30d', 'all'] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={range === r ? 'active' : undefined}
                onClick={() => setRange(r)}
              >
                {r === 'all' ? 'All' : r.toUpperCase()}
              </button>
            ))}
          </div>
        )}
      </div>

      {orders.length === 0 ? (
        <div className="adm-chart-empty">
          <p>No orders recorded yet. Revenue and order trends will populate automatically as orders arrive.</p>
        </div>
      ) : (
        <div className="adm-svg-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Revenue chart"
            className="adm-chart-svg"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
              const y = padTop + plotH * (1 - tick)
              return (
                <line
                  key={tick}
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                />
              )
            })}
            {buckets.map((bucket, idx) => {
              const cx = padX + colW * idx + colW / 2
              const x = cx - barW / 2
              const ratio = bucket.revenue / maxRev
              const barH = bucket.revenue > 0 ? Math.max(6, ratio * plotH) : 2
              const y = padTop + plotH - barH
              const isActive = hoveredIdx === idx
              const showLabel =
                buckets.length <= 8 || idx === 0 || idx === buckets.length - 1 || idx % 2 === 0
              return (
                <g
                  key={bucket.key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="adm-bar-group"
                >
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={3}
                    fill={
                      bucket.revenue === 0
                        ? '#E2E8F0'
                        : isActive
                          ? '#A61051'
                          : '#D61A69'
                    }
                  />
                  {showLabel && (
                    <text
                      x={cx}
                      y={height - 10}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#64748B"
                    >
                      {bucket.label}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        </div>
      )}
    </div>
  )
}

export function StatusBreakdown({ orders }: { orders: DbOrder[] }) {
  const counts: Array<{ label: string; count: number; color: string }> = [
    {
      label: 'Pending',
      count: orders.filter((o) => o.status === 'pending').length,
      color: '#D97706',
    },
    {
      label: 'Processing',
      count: orders.filter((o) => o.status === 'processing').length,
      color: '#0284C7',
    },
    {
      label: 'Paid / Completed',
      count: orders.filter((o) => o.status === 'paid' || o.status === 'completed').length,
      color: '#16A34A',
    },
    {
      label: 'Delivered',
      count: orders.filter((o) => o.status === 'delivered').length,
      color: '#D61A69',
    },
    {
      label: 'Cancelled / Refunded',
      count: orders.filter((o) => o.status === 'cancelled' || o.status === 'refunded').length,
      color: '#DC2626',
    },
  ]

  const total = Math.max(1, orders.length)

  return (
    <div className="adm-breakdown">
      <h3>Order pipeline</h3>
      <div className="adm-stacked-bar" aria-label="Order status proportions">
        {orders.length === 0 ? (
          <div className="adm-stacked-empty" />
        ) : (
          counts
            .filter((c) => c.count > 0)
            .map((c) => (
              <div
                key={c.label}
                style={{ width: `${(c.count / total) * 100}%`, background: c.color }}
                title={`${c.label}: ${c.count}`}
              />
            ))
        )}
      </div>
      <ul className="adm-breakdown-list">
        {counts.map((c) => (
          <li key={c.label}>
            <span className="adm-breakdown-key">
              <span className="adm-swatch" style={{ background: c.color }} aria-hidden="true" />
              {c.label}
            </span>
            <span className="adm-mono">{c.count}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
