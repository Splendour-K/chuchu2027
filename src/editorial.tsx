import { Link } from 'react-router-dom'
import { contactInfo, customerReviews, mediaVideos } from './collection'
import { AmbientVideo, BrandLogo, Grid, Heading, Icon, Photo, Wordmark } from './ui'
import { PartnersSection } from './partners'
import { useRegion } from './region'
import { useCatalog } from './catalog'

export function Home() {
  const { config } = useRegion()
  const { products } = useCatalog()
  return (
    <>
      <section className="cover">
        <h1>
          <Wordmark />
        </h1>
        <p className="cover-intro">
          <span>{contactInfo.mission}</span>
        </p>
        <div className="pair">
          <Link
            to="/shop/menstrual-pants"
            className="hero-product-card"
            aria-label="Shop menstrual pants"
          >
            <div className="hero-product-media">
              <Photo frame="menstrualPants" eager />
            </div>
            <div className="hero-product-label row">
              <span>Menstrual pants</span>
              <Icon name="upRight" stroke={2.4} />
            </div>
          </Link>
          <Link
            to="/shop/sanitary-pads"
            className="hero-product-card"
            aria-label="Shop sanitary pads"
          >
            <div className="hero-product-media">
              <Photo frame="pads300mm" eager />
            </div>
            <div className="hero-product-label row">
              <span>Sanitary pads</span>
              <Icon name="upRight" stroke={2.4} />
            </div>
          </Link>
        </div>
        <div className="caption row">
          <span>
            {config.country} store ({config.currency}) · Diapers and panty liners coming soon
          </span>
          <Link to="/shop" className="arrow">
            Shop all {products.length} products <Icon name="upRight" />
          </Link>
        </div>
      </section>

      <section className="selection">
        <Heading title="Our essentials" to="/shop">
          View all
        </Heading>
        <Grid items={products} />
      </section>

      <section className="tribe-lookbook" aria-labelledby="tribe-heading">
        <div className="pick-title row">
          <h2 id="tribe-heading">Life in the Softy Tribe</h2>
          <Link className="arrow" to="/shop">
            Shop all essentials <Icon name="upRight" />
          </Link>
        </div>
        <div className="tribe-grid">
          <Link className="tribe-tile" to="/about#story" aria-label="Read the ChuChu Softies story">
            <Photo frame="tribeOverhead" />
          </Link>
          <Link
            className="tribe-tile tribe-tile-video"
            to="/shop/sanitary-pads"
            aria-label="Shop ChuChu Softies sanitary pads"
          >
            <AmbientVideo
              src={mediaVideos.productShowcase.src}
              poster={mediaVideos.productShowcase.poster}
              label={mediaVideos.productShowcase.label}
            />
          </Link>
          <Link className="tribe-tile" to="/shop/bundles" aria-label="Shop Pants + Pads Bundle">
            <Photo frame="portraitWall1" />
          </Link>
        </div>
      </section>

      <section className="poster wide">
        <div className="poster-type">
          <span>Period Bank</span>
          <span>Canada</span>
          <p className="poster-copy">
            Funded by a portion of every purchase, bringing free sanitary products, menstrual
            health education, and healthcare access to underserved girls and women across Nigeria
            and Ghana.
          </p>
          <Link className="arrow" to="/impact">
            Explore Period Bank Canada <Icon name="upRight" />
          </Link>
        </div>
        <Link className="film" to="/impact" aria-label="Period Bank Canada">
          <AmbientVideo
            src={mediaVideos.picnicGathering.src}
            poster={mediaVideos.picnicGathering.poster}
            label={mediaVideos.picnicGathering.label}
            className="ambient-video-wide"
          />
        </Link>
      </section>

      <section className="reviews-home" aria-label="Customer reviews">
        <div className="pick-title row">
          <h2>Voices from real cycles</h2>
          <Link className="arrow" to="/about#testimonials">
            About ChuChu Softies <Icon name="upRight" />
          </Link>
        </div>
        <div className="review-grid">
          {customerReviews.map((r) => (
            <article key={r.name} className="review-card">
              <blockquote>“{r.quote}”</blockquote>
              <div className="review-meta">
                <strong>{r.name}</strong>
                <span aria-hidden="true">·</span>
                <span>{r.location}</span>
              </div>
              <Link className="arrow" to={'/product/' + r.productId}>
                View product <Icon name="upRight" />
              </Link>
            </article>
          ))}
        </div>
        <div className="reviews-cta-band">
          <a
            className="review-cta-btn row"
            href={contactInfo.googleReviewUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <BrandLogo id="google" size={15} framed />
            <span>Leave us a review</span>
            <Icon name="upRight" stroke={2.4} />
          </a>
          <span className="muted">Share your experience on our Google Business page</span>
        </div>
      </section>

      <section className="studio-intro wide">
        <div>
          <h2>
            Built by women,
            <br />
            for women.
          </h2>
          <p>
            Founded by Faith Chuby Labija after witnessing high school girls miss class due to a
            lack of hygienic period care, ChuChu Softies partners with NGOs, schools, and
            communities to end period poverty with comfort and dignity.
          </p>
          <Link className="arrow" to="/about">
            Read our story <Icon name="upRight" />
          </Link>
        </div>
        <Link className="film studio-bundle" to="/about" aria-label="Read the ChuChu Softies story">
          <Photo frame="tribePicnic" className="portrait-cover" />
        </Link>
      </section>
    </>
  )
}

const partnerBenefits = [
  [
    '01. Discounted bulk pricing',
    'Exclusive outreach pricing on disposable pads, menstrual pants, and antibacterial reusable cloth pads.',
  ],
  [
    '02. Custom-branded packaging',
    'Optional co-branded packs featuring your organization, NGO, school, or corporate CSR logo.',
  ],
  [
    '03. Menstrual health leaflets',
    'Printed educational leaflets accompanying community distribution to help break stigma and teach safe hygiene.',
  ],
  [
    '04. Media & social spotlight',
    'Collaborative features across ChuChu Softies Instagram, TikTok, Facebook, and LinkedIn channels to amplify your outreach.',
  ],
] as const

export function ImpactPage() {
  return (
    <div className="book">
      <div className="row impact-head">
        <h1>Period Bank Canada</h1>
        <p>
          Social impact initiative
          <br />
          Nigeria &amp; Ghana · Since 2022
        </p>
      </div>
      <div className="impact-hero-video">
        <AmbientVideo
          src={mediaVideos.picnicGathering.src}
          poster={mediaVideos.picnicGathering.poster}
          label={mediaVideos.picnicGathering.label}
          className="ambient-video-wide"
        />
      </div>

      <section className="impact-intro">
        <p className="pull">
          No girl should miss school, work, or daily life because of her period.
        </p>
        <div className="impact-facts">
          <div>
            <strong>950+</strong>
            <span>Girls and women supported through community outreach and workshops since 2022</span>
          </div>
          <div>
            <strong>18 months</strong>
            <span>
              Protection lifespan of our Period Bank Canada reusable antibacterial cloth pads
              (available for NGO &amp; outreach orders)
            </span>
          </div>
          <div>
            <strong>4+ states</strong>
            <span>Outreach footprint across Abuja, Benue, Kogi, Nasarawa, and communities in Ghana</span>
          </div>
        </div>
      </section>

      <section className="impact-partners">
        <div className="chapter-label">
          <h2>Partner with us</h2>
        </div>
        <div className="partner-grid">
          {partnerBenefits.map(([title, copy]) => (
            <article key={title}>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="impact-gallery" aria-label="Softy Tribe community moments">
        <Photo frame="tribeRaise" className="portrait-cover" />
        <Photo frame="tribeDuo" className="portrait-cover" />
        <Photo frame="tribeStairs" className="portrait-cover" />
      </section>

      <PartnersSection compact />

      <section className="impact-collab">
        <div>
          <h2>Creator &amp; NGO collaborations</h2>
          <p>
            We collaborate with NGOs, schools, corporate CSR teams, religious groups, and youth
            organizations for grassroots outreach drives. Micro-influencers with 500+ followers on
            Instagram, TikTok, or Facebook are also invited to request gift packs and product
            samples.
          </p>
          <div className="creator-platforms-row" aria-label="Creator platforms">
            <span>
              <BrandLogo id="instagram" size={16} /> Instagram
            </span>
            <span>
              <BrandLogo id="tiktok" size={16} /> TikTok
            </span>
            <span>
              <BrandLogo id="facebook" size={16} /> Facebook
            </span>
          </div>
        </div>
        <div className="collab-actions">
          <Link className="solid row" to="/contact?topic=partnership">
            Start a partnership inquiry <Icon name="upRight" />
          </Link>
          <a
            className="arrow underline"
            href={`mailto:${contactInfo.socialsEmail}?cc=${encodeURIComponent(contactInfo.socialsCcEmail)}&subject=${encodeURIComponent('Creator collaboration — Period Bank Canada')}`}
          >
            Creator collaborations: {contactInfo.socialsEmail} (CC: {contactInfo.socialsCcEmail}){' '}
            <Icon name="upRight" />
          </a>
          <Link className="arrow" to="/shop/bundles">
            Browse Pants + Pads Bundle <Icon name="upRight" />
          </Link>
        </div>
      </section>
    </div>
  )
}
