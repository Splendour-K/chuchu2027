import { useState } from 'react'
import { Link } from 'react-router-dom'
import { partners, type Partner } from './collection'
import { Icon } from './ui'

export function PartnerLogo({ partner, compact = false }: { partner: Partner; compact?: boolean }) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <span className={compact ? 'footer-partner-fallback' : 'partner-wordmark'}>
        {partner.shortLabel}
      </span>
    )
  }

  return (
    <img
      src={partner.logo}
      alt={partner.name}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={compact ? 'footer-partner-logo' : 'partner-logo'}
      onError={() => setFailed(true)}
    />
  )
}

export function PartnersSection({
  compact = false,
  showCta = false,
}: {
  compact?: boolean
  showCta?: boolean
}) {
  return (
    <section
      className={compact ? 'partners-band partners-compact' : 'partners-band'}
      id="partners"
      aria-labelledby="partners-title"
    >
      <div className="partners-head row">
        <div>
          <h2 id="partners-title">Our partners &amp; supporters</h2>
          <p className="muted">
            Backed by foundations, universities, accelerators, and health innovation ecosystems
            supporting ChuChu Softies across Africa and beyond.
          </p>
        </div>
        {showCta && (
          <Link className="arrow" to="/contact?topic=partnership">
            Partner with us <Icon name="upRight" />
          </Link>
        )}
      </div>
      <div className="partners-grid">
        {partners.map((partner) => (
          <article className="partner-tile" key={partner.name}>
            <div className="partner-logo-wrap">
              <PartnerLogo partner={partner} />
            </div>
            <div className="partner-meta">
              <span className="partner-name">{partner.name}</span>
              <span className="partner-role">{partner.role}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

export function FooterPartners() {
  const featured = partners.filter((p) => p.featured)
  return (
    <div className="footer-partners" aria-label="Backed by">
      <Link className="footer-partners-label" to="/about#partners">
        Backed by
      </Link>
      <div className="footer-partners-list">
        {featured.map((partner) => (
          <Link
            key={partner.name}
            to="/about#partners"
            className="footer-partner-link"
            aria-label={partner.name}
            title={partner.name}
          >
            <PartnerLogo partner={partner} compact />
          </Link>
        ))}
      </div>
    </div>
  )
}
